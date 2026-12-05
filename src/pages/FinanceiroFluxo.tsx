import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { formatCurrency, formatDateBr } from '@/lib/formatters'
import { somenteData, hojeIso } from '@/lib/datas'
import { BadgeMeioPagamento, corAreaClasse } from '@/lib/financeiroRotulos'
import { origemDoRecebimento } from '@/lib/financeiroOrigem'
import {
  areasReceitaService,
  despesasService,
  parcelasDespesaService,
  parcelasService,
} from '@/services/financeiro'
import { AreaReceita, Despesa, ParcelaDespesa, ParcelaFinanceira } from '@/types'
import { useToast } from '@/hooks/use-toast'
import { usePodeLancarFinanceiro } from '@/hooks/usePodeLancarFinanceiro'
import { AvisoSomenteConsulta } from '@/components/financeiro/AvisoSomenteConsulta'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { RefreshCw, TrendingDown, TrendingUp, Wallet, ArrowLeftRight } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Entrada (recebimento pago) ou saída (despesa paga) do fluxo de caixa. */
interface LinhaFluxo {
  key: string
  tipo: 'entrada' | 'saida'
  data: string
  descricao: string
  detalhe?: string
  valor: number
  meio?: string
  pago: boolean
  /** Entradas: paciente + planejamento de origem (ou avulso + área) */
  pacienteId?: string
  pacienteNome?: string
  origem?: string
  doPlanejamento?: boolean
  orcamentoId?: string
  areaNome?: string
  areaCor?: string
}

const MES_ATUAL = () => hojeIso().slice(0, 7) // YYYY-MM

export const FinanceiroFluxoPage: React.FC = () => {
  const { toast } = useToast()
  const podeLancar = usePodeLancarFinanceiro()
  const [parcelas, setParcelas] = useState<ParcelaFinanceira[]>([])
  const [despesas, setDespesas] = useState<Despesa[]>([])
  const [parcelasDespesa, setParcelasDespesa] = useState<ParcelaDespesa[]>([])
  const [areas, setAreas] = useState<AreaReceita[]>([])
  const [loading, setLoading] = useState(true)
  const [mes, setMes] = useState(MES_ATUAL)

  const carregar = useCallback(async () => {
    setLoading(true)
    try {
      const [ps, ds, pds, as] = await Promise.all([
        parcelasService.getAll(),
        despesasService.getAll(),
        parcelasDespesaService.getAll(),
        areasReceitaService.getAll(),
      ])
      setParcelas(ps)
      setDespesas(ds)
      setParcelasDespesa(pds)
      setAreas(as)
    } catch (e: any) {
      toast({
        title: 'Erro ao carregar o fluxo de caixa',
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

  /** Janela do mês selecionado, independente de fuso (YYYY-MM-DD por string). */
  const { inicio, fim } = useMemo(() => {
    const [y, m] = mes.split('-').map(Number)
    const ultimoDia = new Date(Date.UTC(y, m, 0)).getUTCDate()
    return { inicio: `${mes}-01`, fim: `${mes}-${String(ultimoDia).padStart(2, '0')}` }
  }, [mes])

  const linhas = useMemo<LinhaFluxo[]>(() => {
    const entradas: LinhaFluxo[] = []
    const saidas: LinhaFluxo[] = []
    const noMes = (d: string) => {
      const v = somenteData(d)
      return v >= inicio && v <= fim
    }

    const areaPorId = new Map(areas.map((a) => [a.id, a]))

    // Entradas: TODAS as parcelas contam no fluxo — pagas entram pelo dia do
    // pagamento; abertas/vencidas entram pelo vencimento (regime de competência
    // simplificado: o mês mostra o que aconteceu e o que era esperado).
    // Cada linha identifica o PACIENTE + o PLANEJAMENTO DE ORIGEM (quando
    // houver) ou "Recebimento avulso — Área" — mesma linguagem da aba
    // Financeiro do prontuário.
    for (const p of parcelas) {
      const rec = p.expand?.receita ?? null
      const dataRef =
        p.status === 'paga'
          ? somenteData(p.data_pagamento || p.vencimento)
          : somenteData(p.vencimento)
      if (!noMes(dataRef)) continue
      const area = rec?.area ? areaPorId.get(rec.area) : undefined
      const origem = origemDoRecebimento(rec, area?.nome)
      entradas.push({
        key: p.id,
        tipo: 'entrada',
        data: dataRef,
        descricao: rec?.descricao || 'Recebimento',
        valor: p.valor || 0,
        meio: p.meio_pagamento || rec?.meio_pagamento,
        pago: p.status === 'paga',
        pacienteId: rec?.expand?.paciente?.id || rec?.paciente || undefined,
        pacienteNome: rec?.expand?.paciente?.nome,
        origem: origem.origem,
        doPlanejamento: origem.doPlanejamento,
        orcamentoId: origem.doPlanejamento ? rec?.orcamento : undefined,
        areaNome: area?.nome,
        areaCor: area?.cor,
      })
    }

    // Saídas: mesma lógica — pagas pela data do pagamento, abertas pelo vencimento.
    const despesaPorId = new Map(despesas.map((d) => [d.id, d]))
    for (const p of parcelasDespesa) {
      const pai = p.expand?.despesa ?? despesaPorId.get(p.despesa)
      const dataRef =
        p.status === 'paga'
          ? somenteData(p.data_pagamento || p.vencimento)
          : somenteData(p.vencimento)
      if (!noMes(dataRef)) continue
      saidas.push({
        key: p.id,
        tipo: 'saida',
        data: dataRef,
        descricao: pai?.descricao || 'Despesa',
        detalhe: pai?.fornecedor || pai?.expand?.categoria?.nome,
        valor: p.valor || 0,
        meio: p.meio_pagamento || pai?.meio_pagamento,
        pago: p.status === 'paga',
      })
    }
    for (const d of despesas) {
      if ((d.num_parcelas || 1) > 1) continue
      const dataRef =
        d.status === 'paga'
          ? somenteData(d.data_pagamento || d.vencimento)
          : somenteData(d.vencimento)
      if (!noMes(dataRef)) continue
      saidas.push({
        key: d.id,
        tipo: 'saida',
        data: dataRef,
        descricao: d.descricao || 'Despesa',
        detalhe: d.fornecedor || d.expand?.categoria?.nome,
        valor: d.valor || 0,
        meio: d.meio_pagamento,
        pago: d.status === 'paga',
      })
    }

    return [...entradas, ...saidas].sort((a, b) => a.data.localeCompare(b.data))
  }, [parcelas, parcelasDespesa, despesas, areas, inicio, fim])

  const resumo = useMemo(() => {
    const entradas = linhas.filter((l) => l.tipo === 'entrada')
    const saidas = linhas.filter((l) => l.tipo === 'saida')
    const totalEntradas = entradas.reduce((s, l) => s + l.valor, 0)
    const totalSaidas = saidas.reduce((s, l) => s + l.valor, 0)
    // Total a receber futuro: parcelas abertas com vencimento DEPOIS do mês.
    const aReceberFuturo = parcelas
      .filter((p) => p.status !== 'paga' && somenteData(p.vencimento) > fim)
      .reduce((s, p) => s + (p.valor || 0), 0)
    return {
      entradas: totalEntradas,
      saidas: totalSaidas,
      saldo: totalEntradas - totalSaidas,
      aReceberFuturo,
      qtdEntradas: entradas.length,
      qtdSaidas: saidas.length,
    }
  }, [linhas, parcelas, fim])

  const nomeMes = useMemo(() => {
    const [y, m] = mes.split('-').map(Number)
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('pt-BR', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    })
  }, [mes])

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <ArrowLeftRight className="w-6 h-6 text-marca-vermelho" />
            Fluxo de Caixa
          </h1>
          <p className="text-sm text-slate-500 mt-1 capitalize">{nomeMes}</p>
        </div>
      </div>
      {!podeLancar && <AvisoSomenteConsulta />}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span />
        <div className="flex items-end gap-2">
          <div className="space-y-1.5">
            <Label htmlFor="fluxo-mes" className="sr-only">
              Mês do fluxo
            </Label>
            <Input
              id="fluxo-mes"
              type="month"
              value={mes}
              onChange={(e) => e.target.value && setMes(e.target.value)}
              className="w-44"
            />
          </div>
          <Button variant="outline" size="icon" onClick={carregar} aria-label="Recarregar">
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full" />
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-14 w-full" />
          ))}
        </div>
      ) : (
        <>
          {/* Saldo no topo */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500 font-medium flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5 text-green-600" /> Entradas do mês
                </p>
                <p className="text-xl font-bold text-green-600">
                  {formatCurrency(resumo.entradas)}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {resumo.qtdEntradas} recebimentos
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500 font-medium flex items-center gap-1">
                  <TrendingDown className="w-3.5 h-3.5 text-red-600" /> Saídas do mês
                </p>
                <p className="text-xl font-bold text-red-600">{formatCurrency(resumo.saidas)}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">{resumo.qtdSaidas} despesas</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500 font-medium flex items-center gap-1">
                  <Wallet className="w-3.5 h-3.5 text-slate-600" /> Saldo do mês
                </p>
                <p
                  className={`text-xl font-bold ${
                    resumo.saldo >= 0 ? 'text-slate-800' : 'text-red-600'
                  }`}
                >
                  {formatCurrency(resumo.saldo)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500 font-medium">A receber (futuro)</p>
                <p className="text-xl font-bold text-blue-600">
                  {formatCurrency(resumo.aReceberFuturo)}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  parcelas abertas após {formatDateBr(fim)}
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Lista cronológica */}
          {linhas.length === 0 ? (
            <Card>
              <CardContent className="p-10 text-center text-slate-500">
                <Wallet className="w-10 h-10 mx-auto mb-3 text-slate-300" />
                <p className="font-medium">Nenhum lançamento neste mês</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-2">
              {linhas.map((l) => {
                // Origem só é mostrada em ENTRADAS (recebimentos): paciente +
                // planejamento de origem, ou avulso com a área.
                const mostraOrigem = l.tipo === 'entrada' && !!l.origem
                // O nome do paciente já aparece como linha própria acima —
                // aqui vai só a origem (planejamento ou avulso + área).
                const rotuloOrigem = l.origem ?? ''
                const corpoOrigem = mostraOrigem ? (
                  <>
                    {l.doPlanejamento && l.pacienteId && l.orcamentoId ? (
                      <Link
                        to={`/orcamentos?pacienteId=${l.pacienteId}&abrir=${l.orcamentoId}`}
                        className="text-[11px] font-medium text-marca-vermelho hover:underline focus-visible:outline-2 focus-visible:outline-marca-vermelho rounded-sm"
                      >
                        {rotuloOrigem}
                      </Link>
                    ) : (
                      <span className="text-[11px] font-medium text-slate-700">{rotuloOrigem}</span>
                    )}
                    {l.areaNome && !l.doPlanejamento && (
                      <span
                        className={cn(
                          'inline-block w-2 h-2 rounded-full',
                          corAreaClasse(l.areaCor),
                        )}
                        aria-hidden
                        title={l.areaNome}
                      />
                    )}
                  </>
                ) : l.detalhe ? (
                  <span className="text-[11px] text-slate-500">{l.detalhe}</span>
                ) : null
                return (
                  <Card key={l.key}>
                    <CardContent className="p-3 sm:p-4 flex items-center gap-3">
                      <div
                        className={`w-1 self-stretch rounded-full shrink-0 ${
                          l.tipo === 'entrada' ? 'bg-green-500' : 'bg-red-400'
                        }`}
                        aria-hidden="true"
                      />
                      <div className="flex-1 min-w-0">
                        {l.tipo === 'entrada' && l.pacienteNome && (
                          <p className="text-xs font-semibold text-slate-900 truncate">
                            {l.pacienteNome}
                          </p>
                        )}
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-sm truncate">
                            {l.descricao}
                            {l.tipo === 'saida' && l.detalhe && (
                              <span className="text-slate-400 font-normal"> — {l.detalhe}</span>
                            )}
                          </p>
                          {!l.pago && (
                            <Badge variant="outline" className="text-[11px] text-slate-500">
                              previsto
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                          <span>{formatDateBr(l.data)}</span>
                          <BadgeMeioPagamento meio={l.meio} />
                        </p>
                        {corpoOrigem && <div className="mt-1">{corpoOrigem}</div>}
                      </div>
                      <p
                        className={`font-bold text-right shrink-0 ${
                          l.tipo === 'entrada' ? 'text-green-600' : 'text-red-600'
                        }`}
                      >
                        {l.tipo === 'entrada' ? '+' : '−'} {formatCurrency(l.valor)}
                      </p>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default FinanceiroFluxoPage
