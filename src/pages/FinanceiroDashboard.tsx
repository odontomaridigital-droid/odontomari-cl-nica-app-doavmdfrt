import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatCurrency, formatDateBr, createWhatsAppUrl } from '@/lib/formatters'
import { somenteData, hojeIso } from '@/lib/datas'
import { BadgeStatusParcela, corAreaClasse, textoCobrancaAtraso } from '@/lib/financeiroRotulos'
import { areasReceitaService, despesasService, parcelasService } from '@/services/financeiro'
import { configuracoesService } from '@/services/clinica'
import { AreaReceita, Despesa, ParcelaFinanceira } from '@/types'
import { NOME_CLINICA_PADRAO } from '@/lib/mensagens'
import { useToast } from '@/hooks/use-toast'
import { usePodeLancarFinanceiro } from '@/hooks/usePodeLancarFinanceiro'
import { AvisoSomenteConsulta } from '@/components/financeiro/AvisoSomenteConsulta'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { CardMetaMes } from '@/components/financeiro/CardMetaMes'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  MessageCircle,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react'

/** Barra simples de "de onde vêm os ganhos" por área (sem lib de gráfico).
 *  Cada barra é clicável e abre os lançamentos daquela área. */
function BarrasPorArea({
  dados,
  total,
  onAbrirArea,
}: {
  dados: { nome: string; cor?: string; valor: number; areaId: string }[]
  total: number
  onAbrirArea: (areaId: string) => void
}) {
  if (dados.length === 0) {
    return (
      <p className="text-sm text-slate-500 py-4 text-center">Sem recebimentos pagos no período.</p>
    )
  }
  return (
    <div className="space-y-2.5">
      {dados.map((d) => {
        const pct = total > 0 ? Math.round((d.valor / total) * 100) : 0
        return (
          <button
            key={d.areaId + d.nome}
            type="button"
            onClick={() => onAbrirArea(d.areaId)}
            className="block w-full text-left rounded-lg px-2 -mx-2 py-1 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-vermelho transition-colors"
            aria-label={`Ver lançamentos da área ${d.nome}`}
          >
            <div className="flex justify-between text-sm mb-1">
              <span className="font-medium truncate">{d.nome}</span>
              <span className="text-slate-500 shrink-0 ml-2">
                {formatCurrency(d.valor)} · {pct}%
              </span>
            </div>
            <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${corAreaClasse(d.cor)}`}
                style={{ width: `${Math.max(pct, 2)}%` }}
              />
            </div>
          </button>
        )
      })}
    </div>
  )
}

/** Card clicável do topo (abre a origem: lista filtrada, fluxo etc.). */
function CardResumo({
  titulo,
  valor,
  icone,
  cor,
  onClick,
  subtitulo,
}: {
  titulo: string
  valor: number
  icone: React.ReactNode
  cor: string
  onClick?: () => void
  subtitulo?: string
}) {
  const body = (
    <>
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-slate-500">{titulo}</p>
        <span className={cor}>{icone}</span>
      </div>
      <p className={`text-2xl font-bold mt-1 ${cor.replace('text-', 'text-')}`}>
        {formatCurrency(valor)}
      </p>
      {subtitulo && <p className="text-[11px] text-slate-400 mt-0.5">{subtitulo}</p>}
    </>
  )
  if (!onClick) {
    return (
      <Card>
        <CardContent className="p-4">{body}</CardContent>
      </Card>
    )
  }
  return (
    <button type="button" onClick={onClick} className="text-left w-full focus-visible:outline-none">
      <Card className="h-full transition-shadow hover:shadow-md cursor-pointer focus-within:ring-2 focus-within:ring-marca-vermelho">
        <CardContent className="p-4">{body}</CardContent>
      </Card>
    </button>
  )
}

export const FinanceiroDashboardPage: React.FC = () => {
  const { toast } = useToast()
  const podeLancar = usePodeLancarFinanceiro()
  const [parcelas, setParcelas] = useState<ParcelaFinanceira[]>([])
  const [despesas, setDespesas] = useState<Despesa[]>([])
  const [areas, setAreas] = useState<AreaReceita[]>([])
  const [nomeClinica, setNomeClinica] = useState(NOME_CLINICA_PADRAO)
  const [metaMensal, setMetaMensal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [mes, setMes] = useState(hojeIso().slice(0, 7))
  /** Origem aberta: lista de lançamentos que o card pediu para ver. */
  const [origem, setOrigem] = useState<
    | null
    | { tipo: 'area'; areaId: string }
    | { tipo: 'atraso' }
    | { tipo: 'receber' }
    | { tipo: 'recebido' }
    | { tipo: 'despesas' }
  >(null)

  const carregar = useCallback(async () => {
    setLoading(true)
    try {
      const [ps, ds, as, cfg] = await Promise.all([
        parcelasService.getAll(),
        despesasService.getAll(),
        areasReceitaService.getAll(),
        configuracoesService.getConfigs().catch(() => null),
      ])
      setParcelas(ps)
      setDespesas(ds)
      setAreas(as)
      if (cfg?.nome_clinica) setNomeClinica(cfg.nome_clinica)
      if (cfg?.meta_faturamento_mensal) setMetaMensal(cfg.meta_faturamento_mensal)
    } catch (e: any) {
      toast({
        title: 'Erro ao carregar o financeiro',
        description: e?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }, [toast])

  useEffect(() => {
    carregar()
  }, [carregar])

  const { inicio, fim } = useMemo(() => {
    const [y, m] = mes.split('-').map(Number)
    const ultimoDia = new Date(Date.UTC(y, m, 0)).getUTCDate()
    return { inicio: `${mes}-01`, fim: `${mes}-${String(ultimoDia).padStart(2, '0')}` }
  }, [mes])

  const hoje = hojeIso()

  /** Parcelas atrasadas: vencimento < hoje e não pagas (regra da dona). */
  const atrasadas = useMemo(
    () => parcelas.filter((p) => p.status === 'aberta' && somenteData(p.vencimento) < hoje),
    [parcelas, hoje],
  )

  const resumo = useMemo(() => {
    const pagoNoMes = (dataPagamento?: string, fallback?: string) => {
      const d = somenteData(dataPagamento || fallback || '')
      return d >= inicio && d <= fim
    }
    // Recebido no mês: parcelas pagas cuja DATA DE PAGAMENTO cai no mês.
    const recebido = parcelas
      .filter((p) => p.status === 'paga' && pagoNoMes(p.data_pagamento, p.vencimento))
      .reduce((s, p) => s + (p.valor || 0), 0)
    // A receber: tudo que está aberto (inclui atrasadas).
    const aReceber = parcelas
      .filter((p) => p.status !== 'paga')
      .reduce((s, p) => s + (p.valor || 0), 0)
    // Despesas do mês: vencimento dentro do mês (pagas ou não).
    const despesasMes = despesas
      .filter((d) => {
        const v = somenteData(d.vencimento)
        return v >= inicio && v <= fim
      })
      .reduce((s, d) => s + (d.valor || 0), 0)
    return {
      recebido,
      aReceber,
      atrasado: atrasadas.reduce((s, p) => s + (p.valor || 0), 0),
      despesasMes,
    }
  }, [parcelas, despesas, atrasadas, inicio, fim])

  /** De onde vêm os ganhos: por área, das parcelas pagas no mês. */
  const ganhosPorArea = useMemo(() => {
    const porArea = new Map<string, number>()
    for (const p of parcelas) {
      if (p.status !== 'paga') continue
      const d = somenteData(p.data_pagamento || p.vencimento)
      if (d < inicio || d > fim) continue
      const areaId = p.expand?.receita?.area || ''
      porArea.set(areaId, (porArea.get(areaId) || 0) + (p.valor || 0))
    }
    return [...porArea.entries()]
      .map(([areaId, valor]) => ({
        areaId,
        nome: areas.find((a) => a.id === areaId)?.nome || 'Sem área',
        cor: areas.find((a) => a.id === areaId)?.cor,
        valor,
      }))
      .sort((a, b) => b.valor - a.valor)
  }, [parcelas, areas, inicio, fim])

  const totalGanhos = ganhosPorArea.reduce((s, g) => s + g.valor, 0)

  // ---------- Origem: listas abertas pelos cards ----------
  const areaNome = (id: string) => areas.find((a) => a.id === id)?.nome || 'Sem área'

  const linhasOrigem = useMemo(() => {
    if (!origem) return []
    if (origem.tipo === 'area') {
      return parcelas
        .filter((p) => {
          const d = somenteData(p.data_pagamento || p.vencimento)
          return p.expand?.receita?.area === origem.areaId && d >= inicio && d <= fim
        })
        .map((p) => ({
          key: p.id,
          data: somenteData(p.data_pagamento || p.vencimento),
          descricao: p.expand?.receita?.descricao || 'Recebimento',
          sub: p.expand?.receita?.expand?.paciente?.nome,
          valor: p.valor || 0,
          parcela: p,
        }))
    }
    if (origem.tipo === 'atraso') {
      return atrasadas.map((p) => ({
        key: p.id,
        data: somenteData(p.vencimento),
        descricao: p.expand?.receita?.descricao || 'Recebimento',
        sub: p.expand?.receita?.expand?.paciente?.nome,
        valor: p.valor || 0,
        parcela: p,
      }))
    }
    if (origem.tipo === 'recebido') {
      return parcelas
        .filter((p) => {
          if (p.status !== 'paga') return false
          const d = somenteData(p.data_pagamento || p.vencimento)
          return d >= inicio && d <= fim
        })
        .map((p) => ({
          key: p.id,
          data: somenteData(p.data_pagamento || p.vencimento),
          descricao: p.expand?.receita?.descricao || 'Recebimento',
          sub: p.expand?.receita?.expand?.paciente?.nome,
          valor: p.valor || 0,
          parcela: p,
        }))
    }
    if (origem.tipo === 'receber') {
      return parcelas
        .filter((p) => p.status !== 'paga')
        .map((p) => ({
          key: p.id,
          data: somenteData(p.vencimento),
          descricao: p.expand?.receita?.descricao || 'Recebimento',
          sub: p.expand?.receita?.expand?.paciente?.nome,
          valor: p.valor || 0,
          parcela: p,
        }))
    }
    // despesas do mês
    return despesas
      .filter((d) => {
        const v = somenteData(d.vencimento)
        return v >= inicio && v <= fim
      })
      .map((d) => ({
        key: d.id,
        data: somenteData(d.vencimento),
        descricao: d.descricao,
        sub: d.expand?.categoria?.nome || d.fornecedor,
        valor: d.valor || 0,
        parcela: null as ParcelaFinanceira | null,
      }))
  }, [origem, parcelas, atrasadas, despesas, inicio, fim])

  const tituloOrigem = useMemo(() => {
    if (!origem) return ''
    if (origem.tipo === 'area') return `Recebimentos da área: ${areaNome(origem.areaId)}`
    if (origem.tipo === 'atraso') return 'Parcelas em atraso'
    if (origem.tipo === 'receber') return 'A receber (parcelas em aberto)'
    if (origem.tipo === 'recebido') return `Recebido no mês (${nomeMesCurto(mes)})`
    return 'Despesas do mês'
  }, [origem, areas, mes])

  const nomePacienteOrigem = (p: ParcelaFinanceira | null): string =>
    p?.expand?.receita?.expand?.paciente?.nome || ''

  const telefonePaciente = (p: ParcelaFinanceira | null): string =>
    p?.expand?.receita?.expand?.paciente?.telefone || ''

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <Wallet className="w-6 h-6 text-marca-vermelho" />
            Financeiro
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Visão geral do mês: ganhos, despesas e atrasos.
          </p>
        </div>
        <div className="flex items-end gap-2">
          <div className="space-y-1.5">
            <Label htmlFor="dash-mes" className="sr-only">
              Mês
            </Label>
            <Input
              id="dash-mes"
              type="month"
              value={mes}
              onChange={(e) => e.target.value && setMes(e.target.value)}
              className="w-44"
            />
          </div>
          <Button asChild variant="outline">
            <Link to="/financeiro/fluxo">
              Fluxo de caixa <ArrowRight className="w-4 h-4 ml-1" />
            </Link>
          </Button>
        </div>
      </div>
      {!podeLancar && <AvisoSomenteConsulta />}

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-24 w-full" />
          ))}
          <Skeleton className="h-64 w-full col-span-2 lg:col-span-4" />
        </div>
      ) : (
        <>
          {/* Cards clicáveis */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <CardMetaMes meta={metaMensal} recebido={resumo.recebido} />
            <CardResumo
              titulo="Recebido no mês"
              valor={resumo.recebido}
              cor="text-green-600"
              icone={<TrendingUp className="w-5 h-5" />}
              onClick={() => setOrigem({ tipo: 'recebido' })}
              subtitulo="toque para ver os recebimentos do mês"
            />
            <CardResumo
              titulo="A receber"
              valor={resumo.aReceber}
              cor="text-blue-600"
              icone={<Clock className="w-5 h-5" />}
              onClick={() => setOrigem({ tipo: 'receber' })}
              subtitulo="parcelas em aberto"
            />
            <CardResumo
              titulo="Em atraso"
              valor={resumo.atrasado}
              cor="text-red-600"
              icone={<AlertTriangle className="w-5 h-5" />}
              onClick={() => setOrigem({ tipo: 'atraso' })}
              subtitulo={`${atrasadas.length} parcela(s) vencida(s)`}
            />
            <CardResumo
              titulo="Despesas do mês"
              valor={resumo.despesasMes}
              cor="text-orange-600"
              icone={<TrendingDown className="w-5 h-5" />}
              onClick={() => setOrigem({ tipo: 'despesas' })}
            />
          </div>

          {/* De onde vêm os ganhos */}
          <Card>
            <CardContent className="p-4 sm:p-5">
              <h2 className="font-semibold mb-3 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-green-600" />
                De onde vêm os ganhos — {nomeMesCurto(mes)}
              </h2>
              <BarrasPorArea
                dados={ganhosPorArea}
                total={totalGanhos}
                onAbrirArea={(areaId) => setOrigem({ tipo: 'area', areaId })}
              />
            </CardContent>
          </Card>

          {/* Atalhos */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Button asChild variant="outline" className="justify-start">
              <Link to="/financeiro/receber">
                <TrendingUp className="w-4 h-4 mr-2 text-green-600" /> Contas a Receber
              </Link>
            </Button>
            <Button asChild variant="outline" className="justify-start">
              <Link to="/financeiro/pagar">
                <TrendingDown className="w-4 h-4 mr-2 text-orange-600" /> Contas a Pagar
              </Link>
            </Button>
            <Button asChild variant="outline" className="justify-start">
              <Link to="/financeiro/fluxo">
                <ArrowRight className="w-4 h-4 mr-2 text-blue-600" /> Fluxo de Caixa
              </Link>
            </Button>
          </div>
        </>
      )}

      {/* Origem: diálogo com os lançamentos do card */}
      <Dialog open={!!origem} onOpenChange={(o) => !o && setOrigem(null)}>
        <DialogContent className="max-w-2xl max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{tituloOrigem}</DialogTitle>
          </DialogHeader>
          {linhasOrigem.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">Nada por aqui.</p>
          ) : (
            <div className="space-y-2">
              {linhasOrigem.map((l) => {
                const paciente = nomePacienteOrigem(l.parcela)
                const tel = telefonePaciente(l.parcela)
                const msg = paciente
                  ? textoCobrancaAtraso({
                      nomePaciente: paciente,
                      nomeClinica,
                      valor: formatCurrency(l.valor),
                      vencimentoBr: formatDateBr(l.data),
                      plano: l.descricao,
                    })
                  : ''
                return (
                  <div key={l.key} className="flex items-center gap-3 border rounded-lg p-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate">
                        {l.descricao}
                        {l.sub && <span className="text-slate-400 font-normal"> — {l.sub}</span>}
                      </p>
                      <p className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                        <span>{formatDateBr(l.data)}</span>
                        {l.parcela && <BadgeStatusParcela status={l.parcela.status} />}
                      </p>
                    </div>
                    <p className="font-bold text-sm shrink-0">{formatCurrency(l.valor)}</p>
                    {origem?.tipo === 'atraso' && tel && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-green-600 border-green-300 hover:bg-green-50 shrink-0"
                        asChild
                      >
                        <a
                          href={createWhatsAppUrl(tel, msg)}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Cobrar ${paciente} no WhatsApp`}
                        >
                          <MessageCircle className="w-4 h-4" />
                        </a>
                      </Button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function nomeMesCurto(mes: string): string {
  const [y, m] = mes.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('pt-BR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

export default FinanceiroDashboardPage
