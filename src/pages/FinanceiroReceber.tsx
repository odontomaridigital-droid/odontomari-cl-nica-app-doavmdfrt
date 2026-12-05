import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Plus, Wallet, HandCoins, CheckCircle2, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'
import { pacientesService } from '@/services/clinica'
import { NovaReceitaDialog } from '@/components/financeiro/NovaReceitaDialog'
import { usePodeLancarFinanceiro } from '@/hooks/usePodeLancarFinanceiro'
import { AvisoSomenteConsulta } from '@/components/financeiro/AvisoSomenteConsulta'
import {
  MEIOS_PAGAMENTO,
  areasReceitaService,
  parcelasService,
  receitasService,
  type StatusParcelaFiltro,
} from '@/services/financeiro'
import {
  AreaReceita,
  MeioPagamento,
  ParcelaFinanceira,
  ReceitaFinanceira,
  ROTULO_MEIO_PAGAMENTO,
} from '@/types'
import { formatCurrency, formatDateBr } from '@/lib/formatters'
import { hojeIso, somenteData } from '@/lib/datas'

type AbaFiltro = StatusParcelaFiltro

interface ParcelaLinha extends ParcelaFinanceira {
  descricao_receita?: string
  nome_paciente?: string
  nome_area?: string
  paciente_id?: string
  valor_total_receita?: number
}

const rotuloAba: Record<AbaFiltro, string> = {
  todas: 'Todas',
  abertas: 'Abertas',
  pagas: 'Pagas',
  atrasadas: 'Atrasadas',
}

/** Lista de recebimentos e parcelas (Contas a Receber) com filtros, lançamento e baixa. */
export function FinanceiroReceberPage() {
  const { toast } = useToast()
  const podeLancar = usePodeLancarFinanceiro()
  const [parcelas, setParcelas] = useState<ParcelaLinha[]>([])
  const [areas, setAreas] = useState<AreaReceita[]>([])
  const [pacientes, setPacientes] = useState<{ id: string; nome: string }[]>([])
  const [carregando, setCarregando] = useState(true)
  const [aba, setAba] = useState<AbaFiltro>('abertas')
  const [de, setDe] = useState('')
  const [ate, setAte] = useState('')
  const [busca, setBusca] = useState('')
  const [dialogAberto, setDialogAberto] = useState(false)
  const [parcelaBaixa, setParcelaBaixa] = useState<ParcelaLinha | null>(null)
  const [meioBaixa, setMeioBaixa] = useState<MeioPagamento>('pix')
  const [dataBaixa, setDataBaixa] = useState(hojeIso())
  const [salvandoBaixa, setSalvandoBaixa] = useState(false)

  const carregar = useCallback(async () => {
    setCarregando(true)
    try {
      const [listaParcelas, listaAreas, listaPacientes] = await Promise.all([
        parcelasService.getAll(),
        areasReceitaService.getAll(),
        pacientesService.getAll(),
      ])
      const linhas: ParcelaLinha[] = listaParcelas.map((p) => {
        const rec = p.expand?.receita
        return {
          ...p,
          descricao_receita: rec?.descricao,
          nome_paciente: rec?.expand?.paciente?.nome || 'Sem paciente',
          nome_area: rec?.expand?.area?.nome || '',
          paciente_id: rec?.paciente,
          valor_total_receita: rec?.valor_total,
        }
      })
      setParcelas(linhas)
      setAreas(listaAreas)
      setPacientes(listaPacientes.map((p) => ({ id: p.id, nome: p.nome || 'Sem nome' })))
    } catch (err) {
      toast({
        title: 'Erro ao carregar contas a receber',
        description: err instanceof Error ? err.message : 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setCarregando(false)
    }
  }, [toast])

  useEffect(() => {
    void carregar()
  }, [carregar])

  const hoje = hojeIso()

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return parcelas.filter((p) => {
      if (aba === 'abertas' && p.status !== 'aberta') return false
      if (aba === 'pagas' && p.status !== 'paga') return false
      if (aba === 'atrasadas' && !parcelasService.estaAtrasada(p, hoje)) return false
      if (de && somenteData(p.vencimento) < de) return false
      if (ate && somenteData(p.vencimento) > ate) return false
      if (q) {
        const alvo = `${p.nome_paciente} ${p.descricao_receita} ${p.nome_area}`.toLowerCase()
        if (!alvo.includes(q)) return false
      }
      return true
    })
  }, [parcelas, aba, de, ate, busca, hoje])

  const resumo = useMemo(() => {
    const abertas = parcelas.filter((p) => p.status === 'aberta')
    const atrasadas = abertas.filter((p) => somenteData(p.vencimento) < hoje)
    const pagas = parcelas.filter((p) => p.status === 'paga')
    return {
      totalAbertas: abertas.reduce((s, p) => s + (p.valor || 0), 0),
      totalAtrasadas: atrasadas.reduce((s, p) => s + (p.valor || 0), 0),
      totalPagas: pagas.reduce((s, p) => s + (p.valor || 0), 0),
    }
  }, [parcelas, hoje])

  async function confirmarBaixa() {
    if (!parcelaBaixa) return
    setSalvandoBaixa(true)
    try {
      await parcelasService.marcarPago(parcelaBaixa.id, meioBaixa, dataBaixa)
      toast({ title: 'Parcela marcada como paga' })
      setParcelaBaixa(null)
      await carregar()
    } catch (err) {
      toast({
        title: 'Erro ao marcar como paga',
        description: err instanceof Error ? err.message : 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSalvandoBaixa(false)
    }
  }

  return (
    <div className="p-4 md:p-6 space-y-4">
      {/* Cabeçalho */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Wallet className="w-5 h-5 text-marca-vermelho" />
            Contas a Receber
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Recebimentos lançados manualmente ou gerados de planejamentos aceitos.
          </p>
        </div>
        {podeLancar && (
          <Button
            onClick={() => setDialogAberto(true)}
            className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white w-full sm:w-auto"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Lançar recebimento
          </Button>
        )}
      </div>
      {!podeLancar && <AvisoSomenteConsulta />}

      {/* Cards de resumo */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="border-slate-200 shadow-sm bg-white">
          <CardContent className="p-4">
            <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
              <HandCoins className="w-3.5 h-3.5 text-slate-400" /> Total a receber (aberto)
            </p>
            <p className="text-lg font-bold text-slate-900 mt-0.5">
              {formatCurrency(resumo.totalAbertas)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-slate-200 shadow-sm bg-white">
          <CardContent className="p-4">
            <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> Em atraso
            </p>
            <p className="text-lg font-bold text-amber-600 mt-0.5">
              {formatCurrency(resumo.totalAtrasadas)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-slate-200 shadow-sm bg-white">
          <CardContent className="p-4">
            <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Recebido (todas as baixas)
            </p>
            <p className="text-lg font-bold text-emerald-600 mt-0.5">
              {formatCurrency(resumo.totalPagas)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filtros */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-end gap-3">
        <div className="min-w-[180px] flex-1">
          <Label htmlFor="filtro-busca" className="text-xs">
            Buscar (paciente, descrição, área)
          </Label>
          <Input
            id="filtro-busca"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Ex.: Maria, canal, Cirurgia"
            className="mt-1 h-8 text-xs bg-white"
          />
        </div>
        <div>
          <Label htmlFor="filtro-de" className="text-xs">
            Venc. de
          </Label>
          <Input
            id="filtro-de"
            type="date"
            value={de}
            onChange={(e) => setDe(e.target.value)}
            className="mt-1 h-8 text-xs bg-white"
          />
        </div>
        <div>
          <Label htmlFor="filtro-ate" className="text-xs">
            até
          </Label>
          <Input
            id="filtro-ate"
            type="date"
            value={ate}
            onChange={(e) => setAte(e.target.value)}
            className="mt-1 h-8 text-xs bg-white"
          />
        </div>
        <div className="flex gap-1.5 flex-wrap">
          {(['abertas', 'atrasadas', 'pagas', 'todas'] as AbaFiltro[]).map((f) => (
            <Button
              key={f}
              type="button"
              size="sm"
              variant={aba === f ? 'default' : 'outline'}
              onClick={() => setAba(f)}
              className={
                aba === f
                  ? 'bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white h-8'
                  : 'h-8 text-xs bg-white'
              }
            >
              {rotuloAba[f]}
            </Button>
          ))}
        </div>
      </div>

      {/* Lista de parcelas */}
      {carregando ? (
        <Card className="border-slate-200 bg-white">
          <CardContent className="p-8 text-center text-sm text-slate-500">
            Carregando...
          </CardContent>
        </Card>
      ) : filtradas.length === 0 ? (
        <Card className="border-slate-200 bg-white">
          <CardContent className="p-8 text-center">
            <Wallet className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-sm text-slate-500">
              Nenhuma parcela {aba === 'todas' ? '' : rotuloAba[aba].toLowerCase()} no período.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filtradas.map((p) => {
            const atrasada = parcelasService.estaAtrasada(p, hoje)
            return (
              <Card key={p.id} className="border-slate-200 shadow-sm bg-white">
                <CardContent className="p-3 sm:p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold text-sm text-slate-900 truncate">
                          {p.nome_paciente}
                        </p>
                        {p.nome_area && (
                          <Badge
                            variant="outline"
                            className="text-[10px] border-slate-300 text-slate-500"
                          >
                            {p.nome_area}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {p.descricao_receita} — parcela {p.numero}/{p.total_parcelas}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Vencimento: {formatDateBr(somenteData(p.vencimento))}
                        {p.status === 'paga' && p.data_pagamento && (
                          <>
                            {' '}
                            · pago em {formatDateBr(somenteData(p.data_pagamento))}
                            {p.meio_pagamento
                              ? ` · ${ROTULO_MEIO_PAGAMENTO[p.meio_pagamento]}`
                              : ''}
                          </>
                        )}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-bold text-sm text-slate-900">{formatCurrency(p.valor)}</p>
                      {p.status === 'paga' ? (
                        <Badge className="mt-1 bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-50">
                          Paga
                        </Badge>
                      ) : atrasada ? (
                        <Badge className="mt-1 bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-50">
                          Atrasada
                        </Badge>
                      ) : (
                        <Badge className="mt-1 bg-slate-50 text-slate-600 border border-slate-200 hover:bg-slate-50">
                          Aberta
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-2 pt-2 border-t border-slate-100">
                    {p.paciente_id ? (
                      <Link
                        to={`/prontuario/${p.paciente_id}`}
                        className="text-xs text-marca-vermelho hover:underline font-medium"
                      >
                        Ver prontuário
                      </Link>
                    ) : (
                      <span />
                    )}
                    {p.status === 'aberta'
                      ? podeLancar && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setParcelaBaixa(p)}
                            className="h-7 text-xs"
                          >
                            Marcar como paga
                          </Button>
                        )
                      : podeLancar && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={async () => {
                              try {
                                await parcelasService.desmarcarPago(p.id)
                                toast({ title: 'Parcela reaberta' })
                                await carregar()
                              } catch (err) {
                                toast({
                                  title: 'Erro ao reabrir parcela',
                                  description:
                                    err instanceof Error ? err.message : 'Tente novamente.',
                                  variant: 'destructive',
                                })
                              }
                            }}
                            className="h-7 text-xs text-slate-500"
                          >
                            Reabrir
                          </Button>
                        )}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* Diálogo de lançamento */}
      <NovaReceitaDialog
        open={dialogAberto}
        onOpenChange={setDialogAberto}
        areas={areas}
        pacientes={pacientes}
        onSalvo={carregar}
      />

      {/* Diálogo de baixa (marcar pago) */}
      <Dialog open={!!parcelaBaixa} onOpenChange={(o) => !o && setParcelaBaixa(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Marcar parcela como paga</DialogTitle>
            <DialogDescription>
              {parcelaBaixa && (
                <>
                  {parcelaBaixa.nome_paciente} — parcela {parcelaBaixa.numero}/
                  {parcelaBaixa.total_parcelas} de {formatCurrency(parcelaBaixa.valor)}
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="baixa-meio">Meio de pagamento</Label>
              <Select value={meioBaixa} onValueChange={(v) => setMeioBaixa(v as MeioPagamento)}>
                <SelectTrigger id="baixa-meio" className="mt-1 bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MEIOS_PAGAMENTO.map((m) => (
                    <SelectItem key={m} value={m}>
                      {ROTULO_MEIO_PAGAMENTO[m]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="baixa-data">Data do pagamento</Label>
              <Input
                id="baixa-data"
                type="date"
                value={dataBaixa}
                onChange={(e) => setDataBaixa(e.target.value)}
                className="mt-1"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => setParcelaBaixa(null)}
              disabled={salvandoBaixa}
            >
              Cancelar
            </Button>
            <Button
              onClick={confirmarBaixa}
              disabled={salvandoBaixa}
              className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
            >
              {salvandoBaixa ? 'Salvando...' : 'Confirmar pagamento'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
