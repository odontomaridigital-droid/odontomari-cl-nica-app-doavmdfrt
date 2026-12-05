import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { formatCurrency, formatDateBr } from '@/lib/formatters'
import { somenteData, hojeIso } from '@/lib/datas'
import { BadgeStatusParcela, BadgeMeioPagamento } from '@/lib/financeiroRotulos'
import {
  categoriasDespesaService,
  despesasService,
  parcelasDespesaService,
} from '@/services/financeiro'
import { CategoriaDespesa, Despesa, MeioPagamento, ParcelaDespesa } from '@/types'
import { useAuth } from '@/contexts/AuthContext'
import { usePodeLancarFinanceiro } from '@/hooks/usePodeLancarFinanceiro'
import { AvisoSomenteConsulta } from '@/components/financeiro/AvisoSomenteConsulta'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { NovaDespesaDialog } from '@/components/financeiro/NovaDespesaDialog'
import { DialogBaixa } from '@/components/financeiro/DialogBaixa'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Loader2,
  MessageCircle,
  Plus,
  RefreshCw,
  TrendingDown,
  Undo2,
} from 'lucide-react'

type FiltroStatus = 'todas' | 'abertas' | 'pagas' | 'atrasadas'

/** Linha unificada: a despesa 1x aparece por si; a parcelada, por cada parcela. */
interface LinhaDespesa {
  key: string
  despesa: Despesa
  parcela?: ParcelaDespesa
  vencimento: string
  valor: number
  status: 'aberta' | 'paga'
  meioPagamento?: string
  dataPagamento?: string
  atrasada: boolean
}

export const FinanceiroPagarPage: React.FC = () => {
  const { isLeitura } = useAuth()
  const { toast } = useToast()
  const podeLancar = usePodeLancarFinanceiro()
  const podeMexer = podeLancar && !isLeitura

  const [despesas, setDespesas] = useState<Despesa[]>([])
  const [parcelas, setParcelas] = useState<ParcelaDespesa[]>([])
  const [categorias, setCategorias] = useState<CategoriaDespesa[]>([])
  const [loading, setLoading] = useState(true)

  const [filtroStatus, setFiltroStatus] = useState<FiltroStatus>('abertas')
  const [filtroCategoria, setFiltroCategoria] = useState('todas')
  const [de, setDe] = useState('')
  const [ate, setAte] = useState('')

  const [dialogNova, setDialogNova] = useState(false)
  const [baixa, setBaixa] = useState<{ id: string; nome: string; valor: number } | null>(null)
  const [excluir, setExcluir] = useState<Despesa | null>(null)
  const [processando, setProcessando] = useState<string | null>(null)

  const carregar = useCallback(async () => {
    setLoading(true)
    try {
      const [ds, ps, cs] = await Promise.all([
        despesasService.getAll(),
        parcelasDespesaService.getAll(),
        categoriasDespesaService.getAll(),
      ])
      setDespesas(ds)
      setParcelas(ps)
      setCategorias(cs)
    } catch (e: any) {
      toast({
        title: 'Erro ao carregar despesas',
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

  const hoje = hojeIso()
  const categoriaNome = useCallback(
    (id?: string) => categorias.find((c) => c.id === id)?.nome || '',
    [categorias],
  )

  const linhas = useMemo<LinhaDespesa[]>(() => {
    const simples: LinhaDespesa[] = despesas
      .filter((d) => (d.num_parcelas || 1) <= 1)
      .map((d) => ({
        key: d.id,
        despesa: d,
        vencimento: somenteData(d.vencimento),
        valor: d.valor || 0,
        status: d.status as 'aberta' | 'paga',
        meioPagamento: d.meio_pagamento,
        dataPagamento: d.data_pagamento,
        atrasada: d.status === 'aberta' && somenteData(d.vencimento) < hoje,
      }))
    const parceladas: LinhaDespesa[] = parcelas.map((p) => {
      const pai = p.expand?.despesa as Despesa | undefined
      const venc = somenteData(p.vencimento)
      return {
        key: p.id,
        despesa: pai!,
        parcela: p,
        vencimento: venc,
        valor: p.valor || 0,
        status: p.status as 'aberta' | 'paga',
        meioPagamento: p.meio_pagamento || pai?.meio_pagamento,
        dataPagamento: p.data_pagamento,
        atrasada: p.status === 'aberta' && venc < hoje,
      }
    })
    const todas = [...simples, ...parceladas]

    return todas
      .filter((l) => {
        if (filtroStatus === 'abertas') return l.status === 'aberta' && !l.atrasada
        if (filtroStatus === 'pagas') return l.status === 'paga'
        if (filtroStatus === 'atrasadas') return l.atrasada
        return true
      })
      .filter((l) => filtroCategoria === 'todas' || l.despesa?.categoria === filtroCategoria)
      .filter((l) => (de ? l.vencimento >= de : true))
      .filter((l) => (ate ? l.vencimento <= ate : true))
      .sort((a, b) => a.vencimento.localeCompare(b.vencimento))
  }, [despesas, parcelas, filtroStatus, filtroCategoria, de, ate, hoje])

  const resumo = useMemo(() => {
    const abertas = linhas.filter((l) => l.status === 'aberta')
    return {
      total: linhas.length,
      aberto: abertas.filter((l) => !l.atrasada).reduce((s, l) => s + l.valor, 0),
      atrasado: abertas.filter((l) => l.atrasada).reduce((s, l) => s + l.valor, 0),
      pago: linhas.filter((l) => l.status === 'paga').reduce((s, l) => s + l.valor, 0),
    }
  }, [linhas])

  const baixar = async (meio: MeioPagamento, dataPagamento: string) => {
    if (!baixa) return
    setProcessando(baixa.id)
    try {
      const linha = linhas.find((l) => l.key === baixa.id)
      if (linha?.parcela) {
        await parcelasDespesaService.marcarPago(linha.parcela.id, meio, dataPagamento)
        // Recorrente: ao quitar a última parcela, lança a próxima mensalidade.
        const pai = linha.despesa
        if (pai?.recorrente_mensal && linha.parcela.numero === linha.parcela.total_parcelas) {
          await despesasService.criarProximaRecorrencia({ ...pai, valor: pai.valor })
        }
      } else {
        await despesasService.marcarPago(baixa.id, meio, dataPagamento)
        const pai = despesas.find((d) => d.id === baixa.id)
        if (pai?.recorrente_mensal) {
          await despesasService.criarProximaRecorrencia(pai)
          toast({
            title: 'Despesa recorrente: próxima mensalidade lançada',
            description: 'A conta do mês seguinte já está em aberto.',
          })
        }
      }
      toast({ title: 'Pagamento registrado' })
      setBaixa(null)
      await carregar()
    } catch (e: any) {
      toast({
        title: 'Erro ao registrar pagamento',
        description: e?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setProcessando(null)
    }
  }

  const reabrir = async (linha: LinhaDespesa) => {
    setProcessando(linha.key)
    try {
      if (linha.parcela) {
        await parcelasDespesaService.desmarcarPago(linha.parcela.id)
      } else {
        await despesasService.desmarcarPago(linha.despesa.id)
      }
      toast({ title: 'Pagamento estornado' })
      await carregar()
    } catch (e: any) {
      toast({
        title: 'Erro ao estornar',
        description: e?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setProcessando(null)
    }
  }

  const excluirDespesa = async () => {
    if (!excluir) return
    setProcessando(excluir.id)
    try {
      await despesasService.delete(excluir.id)
      toast({ title: 'Despesa excluída' })
      setExcluir(null)
      await carregar()
    } catch (e: any) {
      toast({
        title: 'Erro ao excluir',
        description: e?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setProcessando(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <TrendingDown className="w-6 h-6 text-marca-vermelho" />
            Contas a Pagar
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Despesas da clínica: vencimentos, pagamentos e recorrentes.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="icon" onClick={carregar} aria-label="Recarregar">
            <RefreshCw className="w-4 h-4" />
          </Button>
          {podeMexer && (
            <Button onClick={() => setDialogNova(true)}>
              <Plus className="w-4 h-4 mr-1" />
              Lançar despesa
            </Button>
          )}
        </div>
      </div>
      {!podeMexer && <AvisoSomenteConsulta />}

      {/* Resumo */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500 font-medium">Em aberto (no filtro)</p>
            <p className="text-xl font-bold text-amber-600">{formatCurrency(resumo.aberto)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-slate-500 font-medium flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 text-red-500" /> Em atraso
            </p>
            <p className="text-xl font-bold text-red-600">{formatCurrency(resumo.atrasado)}</p>
          </CardContent>
        </Card>
        <Card className="col-span-2 lg:col-span-1">
          <CardContent className="p-4">
            <p className="text-xs text-slate-500 font-medium flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-green-500" /> Pago (no filtro)
            </p>
            <p className="text-xl font-bold text-green-600">{formatCurrency(resumo.pago)}</p>
          </CardContent>
        </Card>
      </div>

      {/* Filtros */}
      <Card>
        <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="filtro-status-pagar">Status</Label>
            <Select value={filtroStatus} onValueChange={(v) => setFiltroStatus(v as FiltroStatus)}>
              <SelectTrigger id="filtro-status-pagar">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="abertas">Em aberto</SelectItem>
                <SelectItem value="atrasadas">Em atraso</SelectItem>
                <SelectItem value="pagas">Pagas</SelectItem>
                <SelectItem value="todas">Todas</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="filtro-cat-pagar">Categoria</Label>
            <Select value={filtroCategoria} onValueChange={setFiltroCategoria}>
              <SelectTrigger id="filtro-cat-pagar">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas</SelectItem>
                {categorias.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="filtro-de-pagar">Vencimento de</Label>
            <Input
              id="filtro-de-pagar"
              type="date"
              value={de}
              onChange={(e) => setDe(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="filtro-ate-pagar">Até</Label>
            <Input
              id="filtro-ate-pagar"
              type="date"
              value={ate}
              onChange={(e) => setAte(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Lista */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16 w-full" />
          ))}
        </div>
      ) : linhas.length === 0 ? (
        <Card>
          <CardContent className="p-10 text-center text-slate-500">
            <CalendarDays className="w-10 h-10 mx-auto mb-3 text-slate-300" />
            <p className="font-medium">Nenhuma despesa neste filtro</p>
            <p className="text-sm mt-1">
              Toque em “Lançar despesa” para registrar a primeira conta.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {linhas.map((l) => (
            <Card key={l.key} className={l.atrasada ? 'border-red-200' : undefined}>
              <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-semibold truncate">
                      {l.despesa?.descricao || 'Despesa'}
                      {l.parcela && (
                        <span className="text-slate-400 font-normal">
                          {' '}
                          — parcela {l.parcela.numero}/{l.parcela.total_parcelas}
                        </span>
                      )}
                    </p>
                    <BadgeStatusParcela status={l.status} />
                    {l.atrasada && (
                      <Badge
                        variant="outline"
                        className="text-[11px] bg-red-50 text-red-700 border-red-200"
                      >
                        Atrasada
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="w-3 h-3" />
                      {l.status === 'paga' && l.dataPagamento ? (
                        <>Pago em {formatDateBr(somenteData(l.dataPagamento))}</>
                      ) : (
                        <>Vence em {formatDateBr(l.vencimento)}</>
                      )}
                    </span>
                    {l.despesa?.expand?.categoria && <span>{l.despesa.expand.categoria.nome}</span>}
                    {l.despesa?.fornecedor && <span>{l.despesa.fornecedor}</span>}
                    {l.despesa?.recorrente_mensal && (
                      <span className="inline-flex items-center gap-1">
                        <RefreshCw className="w-3 h-3" /> mensal
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    <p className="font-bold">{formatCurrency(l.valor)}</p>
                    {l.status === 'paga' && l.meioPagamento && (
                      <BadgeMeioPagamento meio={l.meioPagamento} />
                    )}
                  </div>
                  {podeMexer && l.status === 'aberta' && (
                    <Button
                      size="sm"
                      onClick={() =>
                        setBaixa({
                          id: l.key,
                          nome: l.despesa?.descricao || 'Despesa',
                          valor: l.valor,
                        })
                      }
                      disabled={processando === l.key}
                    >
                      {processando === l.key ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 mr-1" />
                      )}
                      Baixar
                    </Button>
                  )}
                  {podeMexer && l.status === 'paga' && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="sm" variant="outline" aria-label="Ações da despesa">
                          <ChevronDown className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => reabrir(l)}>
                          <Undo2 className="w-4 h-4 mr-2" /> Estornar pagamento
                        </DropdownMenuItem>
                        {!l.parcela && (
                          <DropdownMenuItem
                            className="text-red-600"
                            onClick={() => setExcluir(l.despesa)}
                          >
                            Excluir despesa
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <NovaDespesaDialog open={dialogNova} onOpenChange={setDialogNova} onSalvo={carregar} />

      <DialogBaixa
        open={!!baixa}
        onOpenChange={(o) => !o && setBaixa(null)}
        titulo="Registrar pagamento"
        descricao={baixa ? `${baixa.nome} — ${formatCurrency(baixa.valor)}` : ''}
        onConfirmar={baixar}
      />

      <AlertDialog open={!!excluir} onOpenChange={(o) => !o && setExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir despesa?</AlertDialogTitle>
            <AlertDialogDescription>
              {excluir && (
                <>
                  “{excluir.descricao}”
                  {excluir.num_parcelas && excluir.num_parcelas > 1
                    ? ' e todas as suas parcelas'
                    : ''}{' '}
                  serão removidas definitivamente.
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-red-600 hover:bg-red-700" onClick={excluirDespesa}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

export default FinanceiroPagarPage
