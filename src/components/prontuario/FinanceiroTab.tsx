// Aba Financeiro do prontuário: recebimentos (parcelas) do paciente, com
// total pago / em aberto. Somente leitura para recepção; lançar e baixar
// parcela são ações de admin. Regra da clínica: NUNCA "receita" na UI.

import React, { forwardRef, useEffect, useImperativeHandle, useMemo, useState } from 'react'
import { useToast } from '@/hooks/use-toast'
import { NovaReceitaDialog } from '@/components/financeiro/NovaReceitaDialog'
import { DialogBaixa } from '@/components/financeiro/DialogBaixa'
import { areasReceitaService, parcelasService, receitasService } from '@/services/financeiro'
import { AreaReceita, ParcelaFinanceira, ReceitaFinanceira, ROTULO_MEIO_PAGAMENTO } from '@/types'
import { BadgeStatusParcela, BadgeMeioPagamento, corAreaClasse } from '@/lib/financeiroRotulos'
import { origemDoRecebimento, rotuloParcelaComOrigem } from '@/lib/financeiroOrigem'
import { formatCurrency, formatDateBr } from '@/lib/formatters'
import { hojeIso } from '@/lib/datas'
import { useNavigate } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { usePodeLancarFinanceiro } from '@/hooks/usePodeLancarFinanceiro'
import { AvisoSomenteConsulta } from '@/components/financeiro/AvisoSomenteConsulta'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Undo2, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Props {
  pacienteId: string
  pacienteNome: string
  isAdmin: boolean
  /** Recarrega o prontuário quando um recebimento é lançado aqui. */
  onLancou?: () => void
}

/** A ação "Novo Recebimento" mora na barra fixa, ao lado do label da aba —
    um único botão por seção (pedido da usuária); a aba expõe abrirNovo por ref. */
export interface FinanceiroTabHandle {
  abrirNovo: () => void
}

interface LinhaRecebimento {
  parcela: ParcelaFinanceira
  rec: ReceitaFinanceira | undefined
  descricao: string
  area: AreaReceita | undefined
}

/** Uma linha "rótulo: valor" dos detalhes do pagamento. */
const Detalhe: React.FC<{ rotulo: string; valor: string; forte?: boolean }> = ({
  rotulo,
  valor,
  forte,
}) => (
  <div className="min-w-0">
    <dt className="text-[10px] uppercase tracking-wide text-slate-400">{rotulo}</dt>
    <dd className={cn('text-xs truncate', forte ? 'font-medium text-slate-800' : 'text-slate-600')}>
      {valor}
    </dd>
  </div>
)

export const ProntuarioFinanceiroTab = forwardRef<FinanceiroTabHandle, Props>(
  ({ pacienteId, pacienteNome, isAdmin, onLancou }, ref) => {
    const { toast } = useToast()
    const navigate = useNavigate()
    // Flag da Fase 2: admin sempre pode; recepção depende de "Pode lançar no
    // financeiro" (o prontuário passa isAdmin, mas quem decide é a flag).
    const podeLancar = usePodeLancarFinanceiro()
    const { isLeitura } = useAuth()
    const podeMexer = isAdmin && podeLancar && !isLeitura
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
      return parcelas
        .map((p) => {
          const rec = p.expand?.receita
          return {
            parcela: p,
            rec,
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

    const abrirNovo = () => {
      if (!podeMexer) return
      setDialogNova(true)
    }
    useImperativeHandle(ref, () => ({ abrirNovo }), [abrirNovo])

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

        <p className="text-xs text-slate-500">
          {linhas.length === 0
            ? 'Nenhum recebimento lançado para este paciente.'
            : `${linhas.length} parcela(s) de recebimento.`}
        </p>

        {!podeMexer && <AvisoSomenteConsulta />}

        {/* Lista de parcelas */}
        <div className="space-y-2">
          {linhas.map((l) => {
            const atrasada =
              l.parcela.status === 'aberta' && (l.parcela.vencimento || '').slice(0, 10) < hoje
            const origem = origemDoRecebimento(l.rec, l.area?.nome)
            const rotuloTitulo = rotuloParcelaComOrigem(
              { numero: l.parcela.numero, total: l.parcela.total_parcelas },
              origem,
            )
            const abrePlanejamento = origem.doPlanejamento && !!l.rec?.orcamento
            const nomeLancou = l.rec?.expand?.lancado_por?.name || '—'
            const nomeBaixa = l.parcela.expand?.pago_por?.name || '—'
            return (
              <Card key={l.parcela.id} className="border-slate-200 bg-white shadow-sm">
                <CardContent className="p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {l.area && (
                        <span
                          className={cn(
                            'w-3 h-3 rounded-full shrink-0 mt-1',
                            corAreaClasse(l.area.cor),
                          )}
                          aria-hidden
                          title={l.area.nome}
                        />
                      )}
                      <div className="min-w-0">
                        {/* Título com a origem: procedimentos do planejamento ou "avulso — área".
                          Com planejamento, tocar abre o planejamento completo. */}
                        {abrePlanejamento ? (
                          <button
                            type="button"
                            className="group flex items-start gap-0.5 text-left min-w-0 focus-visible:outline-2 focus-visible:outline-marca-vermelho rounded"
                            onClick={() =>
                              navigate(
                                `/orcamentos?pacienteId=${pacienteId}&abrir=${l.rec?.orcamento}`,
                              )
                            }
                          >
                            <span className="text-sm font-medium text-slate-900 group-hover:text-marca-vermelho group-hover:underline break-words">
                              {rotuloTitulo}
                            </span>
                            <ChevronRight
                              className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400 group-hover:text-marca-vermelho"
                              aria-hidden
                            />
                            <span className="sr-only"> (abre o planejamento completo)</span>
                          </button>
                        ) : (
                          <p className="text-sm font-medium text-slate-900 break-words">
                            {rotuloTitulo}
                          </p>
                        )}
                        {/* "O quê": descrição lançada no recebimento */}
                        <p className="text-xs text-slate-500 mt-0.5">{l.descricao}</p>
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
                      {podeMexer && l.parcela.status === 'aberta' && (
                        <Button
                          size="sm"
                          className="bg-green-600 hover:bg-green-700 text-white text-xs h-8"
                          onClick={() => setBaixa(l)}
                        >
                          Dar baixa
                        </Button>
                      )}
                      {podeMexer && l.parcela.status === 'paga' && (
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
                  </div>

                  {/* Detalhes do pagamento: quando, meio e quem (auditoria) */}
                  <dl className="grid grid-cols-2 sm:grid-cols-5 gap-2 border-t border-slate-100 pt-2.5">
                    <Detalhe rotulo="Vencimento" valor={formatDateBr(l.parcela.vencimento)} forte />
                    <Detalhe
                      rotulo="Pagamento"
                      valor={
                        l.parcela.status === 'paga' && l.parcela.data_pagamento
                          ? formatDateBr(l.parcela.data_pagamento)
                          : '—'
                      }
                      forte={l.parcela.status === 'paga'}
                    />
                    <Detalhe
                      rotulo="Meio"
                      valor={
                        l.parcela.meio_pagamento
                          ? ROTULO_MEIO_PAGAMENTO[l.parcela.meio_pagamento]
                          : '—'
                      }
                    />
                    <Detalhe rotulo="Lançado por" valor={nomeLancou} />
                    <Detalhe
                      rotulo="Baixa por"
                      valor={l.parcela.status === 'paga' ? nomeBaixa : '—'}
                    />
                  </dl>
                </CardContent>
              </Card>
            )
          })}
        </div>

        {/* Lançar novo recebimento (quem tem a flag) */}
        {podeMexer && (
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

        {/* Baixa de parcela (quem tem a flag) */}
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
  },
)
