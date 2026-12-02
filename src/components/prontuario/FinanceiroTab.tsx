// Aba Financeiro do prontuário: recebimentos (parcelas) do paciente, com
// total pago / em aberto. Somente leitura para recepção; lançar e baixar
// parcela são ações de admin. Regra da clínica: NUNCA "receita" na UI.

import React, { useEffect, useMemo, useState } from 'react'
import { useToast } from '@/hooks/use-toast'
import { NovaReceitaDialog } from '@/components/financeiro/NovaReceitaDialog'
import { DialogBaixa } from '@/components/financeiro/DialogBaixa'
import { areasReceitaService, parcelasService, receitasService } from '@/services/financeiro'
import { AreaReceita, ParcelaFinanceira } from '@/types'
import { BadgeStatusParcela, BadgeMeioPagamento, corAreaClasse } from '@/lib/financeiroRotulos'
import { formatCurrency, formatDateBr } from '@/lib/formatters'
import { hojeIso } from '@/lib/datas'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Wallet, Plus, Undo2, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Props {
  pacienteId: string
  pacienteNome: string
  isAdmin: boolean
  /** Recarrega o prontuário quando um recebimento é lançado aqui. */
  onLancou?: () => void
}

interface LinhaRecebimento {
  parcela: ParcelaFinanceira
  descricao: string
  area: AreaReceita | undefined
}

export const ProntuarioFinanceiroTab: React.FC<Props> = ({
  pacienteId,
  pacienteNome,
  isAdmin,
  onLancou,
}) => {
  const { toast } = useToast()
  const [parcelas, setParcelas] = useState<ParcelaFinanceira[]>([])
  const [areas, setAreas] = useState<AreaReceita[]>([])
  const [carregando, setCarregando] = useState(true)
  const [dialogNova, setDialogNova] = useState(false)
  const [baixa, setBaixa] = useState<LinhaRecebimento | null>(null)
  const [estornando, setEstornando] = useState<string | null>(null)

  const carregar = async () => {
    setCarregando(true)
    try {
      const [recs, areasResp] = await Promise.all([
        receitasService.getByPaciente(pacienteId),
        areasReceitaService.getAll(),
      ])
      setAreas(areasResp)
      const todas = await Promise.all(recs.map((r) => parcelasService.getByReceita(r.id)))
      setParcelas(todas.flat())
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar recebimentos do paciente',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    if (pacienteId) carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pacienteId])

  const linhas: LinhaRecebimento[] = useMemo(() => {
    const areaPorId = new Map(areas.map((a) => [a.id, a]))
    const recPorId = new Map<string, string>()
    void recPorId
    return parcelas
      .map((p) => {
        const rec = p.expand?.receita
        return {
          parcela: p,
          descricao: rec?.descricao || 'Recebimento',
          area: rec?.area ? areaPorId.get(rec.area) : undefined,
        }
      })
      .sort(
        (a, b) =>
          (a.parcela.vencimento || '').localeCompare(b.parcela.vencimento || '') ||
          (a.parcela.numero || 0) - (b.parcela.numero || 0),
      )
  }, [parcelas, areas])

  const totais = useMemo(() => {
    let pago = 0
    let aberto = 0
    let atrasado = 0
    for (const l of linhas) {
      if (l.parcela.status === 'paga') pago += l.parcela.valor || 0
      else {
        aberto += l.parcela.valor || 0
        if ((l.parcela.vencimento || '').slice(0, 10) < hoje) atrasado += l.parcela.valor || 0
      }
    }
    return { pago, aberto, atrasado }
  }, [linhas])

  /** Hoje (ISO) fora dos laços — usado nos totais e na marcação de atraso. */
  const hoje = hojeIso()

  const estornar = async (l: LinhaRecebimento) => {
    setEstornando(l.parcela.id)
    try {
      await parcelasService.desmarcarPago(l.parcela.id)
      toast({ title: 'Parcela reaberta.' })
      carregar()
    } catch (err: any) {
      toast({
        title: 'Erro ao reabrir parcela',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setEstornando(null)
    }
  }

  if (carregando) {
    return (
      <div className="flex items-center justify-center py-12 text-slate-400">
        <Loader2 className="w-5 h-5 mr-2 animate-spin" />
        <span className="text-sm">Carregando recebimentos...</span>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Totais do paciente */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Total pago</p>
            <p className="text-lg font-bold text-green-700">{formatCurrency(totais.pago)}</p>
          </CardContent>
        </Card>
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Em aberto</p>
            <p className="text-lg font-bold text-slate-900">{formatCurrency(totais.aberto)}</p>
          </CardContent>
        </Card>
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="p-4">
            <p className="text-xs text-slate-500">Em atraso</p>
            <p
              className={cn(
                'text-lg font-bold',
                totais.atrasado > 0 ? 'text-marca-vermelho' : 'text-slate-400',
              )}
            >
              {formatCurrency(totais.atrasado)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center justify-between">
        <p className="text-xs text-slate-500">
          {linhas.length === 0
            ? 'Nenhum recebimento lançado para este paciente.'
            : `${linhas.length} parcela(s) de recebimento.`}
        </p>
        {isAdmin && (
          <Button
            size="sm"
            className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white text-xs h-8"
            onClick={() => setDialogNova(true)}
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            Novo Recebimento
          </Button>
        )}
      </div>

      {!isAdmin && linhas.length > 0 && (
        <p className="text-[11px] text-slate-400">
          Perfil recepção: visualização somente leitura — lançamentos e baixas são do administrador.
        </p>
      )}

      {/* Lista de parcelas */}
      <div className="space-y-2">
        {linhas.map((l) => {
          const atrasada =
            l.parcela.status === 'aberta' && (l.parcela.vencimento || '').slice(0, 10) < hoje
          return (
            <Card key={l.parcela.id} className="border-slate-200 bg-white shadow-sm">
              <CardContent className="p-3.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {l.area && (
                    <span
                      className={cn('w-3 h-3 rounded-full shrink-0', corAreaClasse(l.area.cor))}
                      aria-hidden
                      title={l.area.nome}
                    />
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{l.descricao}</p>
                    <p className="text-xs text-slate-500">
                      Parcela {l.parcela.numero}/{l.parcela.total_parcelas} — venc.{' '}
                      {formatDateBr(l.parcela.vencimento)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    <p className="text-sm font-semibold text-slate-900">
                      {formatCurrency(l.parcela.valor || 0)}
                    </p>
                    <div className="flex items-center gap-1.5 justify-end mt-0.5">
                      {atrasada ? (
                        <BadgeStatusParcela status="atrasada" />
                      ) : (
                        <BadgeStatusParcela status={l.parcela.status} />
                      )}
                      {l.parcela.status === 'paga' && l.parcela.meio_pagamento && (
                        <BadgeMeioPagamento meio={l.parcela.meio_pagamento} />
                      )}
                    </div>
                  </div>
                  {isAdmin && l.parcela.status === 'aberta' && (
                    <Button
                      size="sm"
                      className="bg-green-600 hover:bg-green-700 text-white text-xs h-8"
                      onClick={() => setBaixa(l)}
                    >
                      Dar baixa
                    </Button>
                  )}
                  {isAdmin && l.parcela.status === 'paga' && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-slate-400 hover:text-slate-700"
                      aria-label={`Reabrir parcela ${l.parcela.numero} de ${pacienteNome}`}
                      disabled={estornando === l.parcela.id}
                      onClick={() => estornar(l)}
                    >
                      <Undo2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Lançar novo recebimento (admin) */}
      {isAdmin && (
        <NovaReceitaDialog
          open={dialogNova}
          onOpenChange={setDialogNova}
          areas={areas}
          pacientes={[{ id: pacienteId, nome: pacienteNome }]}
          onSalvo={() => {
            carregar()
            onLancou?.()
          }}
        />
      )}

      {/* Baixa de parcela (admin) */}
      <DialogBaixa
        open={!!baixa}
        onOpenChange={(o) => !o && setBaixa(null)}
        titulo="Dar baixa na parcela"
        descricao={
          baixa
            ? `${baixa.descricao} — parcela ${baixa.parcela.numero}/${baixa.parcela.total_parcelas} de ${formatCurrency(baixa.parcela.valor || 0)}`
            : undefined
        }
        meioInicial={baixa?.parcela.meio_pagamento || undefined}
        onConfirmar={async (meio, data) => {
          if (!baixa) return
          try {
            await parcelasService.marcarPago(baixa.parcela.id, meio, data)
            toast({ title: 'Parcela paga!' })
            setBaixa(null)
            carregar()
          } catch (err: any) {
            toast({
              title: 'Erro ao dar baixa',
              description: err?.message || 'Tente novamente.',
              variant: 'destructive',
            })
          }
        }}
      />
    </div>
  )
}
