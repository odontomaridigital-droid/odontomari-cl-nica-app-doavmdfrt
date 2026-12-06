import React, { useEffect, useMemo, useState } from 'react'
import {
  BadgeCheck,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Info,
  Printer,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/hooks/use-toast'
import { parcelasService } from '@/services/financeiro'
import type { ParcelaFinanceira } from '@/types'
import { formatCurrency, formatDateBr } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import {
  AVISO_RECEITA_SAUDE,
  MESES,
  anoDoPagamento,
  dataPagamento,
  moeda,
  nomePacienteDaParcela,
  pago,
  reciboPendente,
  resumoAnual,
} from '@/lib/recibos'

/**
 * Tela de recibos e imposto de renda.
 *
 * DECISÃO (23/11/2026): a clínica atende como dentista PESSOA FÍSICA. O
 * comprovante válido para o paciente deduzir no IR é o **Receita Saúde**,
 * emitido no app da Receita Federal a cada pagamento. Esta tela NÃO emite
 * esse documento — ela garante que nenhum pagamento fique sem ele e produz o
 * resumo anual que o paciente leva ao contador.
 *
 * UNIFICAÇÃO C2: a tela lê as parcelas do sistema ÚNICO do Financeiro
 * (financeiro_receitas + financeiro_parcelas). A baixa de pagamento acontece
 * no Financeiro — aqui só se marca/desmarca a emissão do Receita Saúde.
 */
export const RecibosPage: React.FC = () => {
  const { toast } = useToast()
  // Perfil só-leitura confere o ano e o resumo; marcar o Receita Saúde é
  // escrita e fica fora da conta de consulta.
  const { isLeitura } = useAuth()
  const [parcelas, setParcelas] = useState<ParcelaFinanceira[]>([])
  const [carregando, setCarregando] = useState(true)
  const [ano, setAno] = useState<number>(new Date().getFullYear())
  const [salvando, setSalvando] = useState<string | null>(null)

  const carregar = async () => {
    setCarregando(true)
    try {
      const lista = await parcelasService.getAll()
      setParcelas(lista)
    } catch (e) {
      toast({
        title: 'Erro ao carregar',
        description: e instanceof Error ? e.message : 'Tente novamente',
        variant: 'destructive',
      })
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    carregar()
  }, [])

  /** Anos que têm algum pagamento registrado. */
  const anosDisponiveis = useMemo(() => {
    const set = new Set<number>()
    for (const p of parcelas) {
      const a = anoDoPagamento(p)
      if (a) set.add(a)
    }
    set.add(new Date().getFullYear())
    return Array.from(set).sort((a, b) => b - a)
  }, [parcelas])

  /** Pagamentos com recibo pendente (de qualquer ano). */
  const pendentes = useMemo(
    () =>
      parcelas
        .filter(reciboPendente)
        .sort((a, b) => (dataPagamento(a) || '').localeCompare(dataPagamento(b) || '')),
    [parcelas],
  )

  /** Parcelas pagas do ano escolhido, para o resumo e o detalhe. */
  const pagosDoAno = useMemo(
    () => parcelas.filter((p) => pago(p) && anoDoPagamento(p) === ano),
    [parcelas, ano],
  )

  const resumo = useMemo(() => resumoAnual(parcelas, ano), [parcelas, ano])

  const marcarRecibo = async (p: ParcelaFinanceira) => {
    if (isLeitura) return
    setSalvando(p.id)
    try {
      await parcelasService.marcarRecibo(p.id, {})
      toast({ title: 'Receita Saúde marcado como emitido' })
      await carregar()
    } catch (e) {
      toast({
        title: 'Erro ao marcar',
        description: e instanceof Error ? e.message : '',
        variant: 'destructive',
      })
    } finally {
      setSalvando(null)
    }
  }

  const desmarcar = async (p: ParcelaFinanceira) => {
    if (isLeitura) return
    setSalvando(p.id)
    try {
      await parcelasService.desmarcarRecibo(p.id)
      toast({ title: 'Marcação removida' })
      await carregar()
    } finally {
      setSalvando(null)
    }
  }

  const imprimirResumo = () => {
    window.print()
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Recibos e imposto de renda</h1>
          <p className="text-sm text-muted-foreground">
            Controle do Receita Saúde por pagamento e resumo anual por paciente.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select value={String(ano)} onValueChange={(v) => setAno(Number(v))}>
            <SelectTrigger className="w-32">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {anosDisponiveis.map((a) => (
                <SelectItem key={a} value={String(a)}>
                  {a}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={imprimirResumo}>
            <Printer className="h-4 w-4 mr-2" /> Imprimir resumo
          </Button>
        </div>
      </div>

      {/* Aviso que evita o erro mais comum */}
      <div className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <div>
          <strong>O recibo válido é o Receita Saúde.</strong> Desde 1º/1/2025, para dentista pessoa
          física, o comprovante que o paciente usa no imposto de renda é o recibo eletrônico emitido
          no <strong>app da Receita Federal</strong>, um por pagamento. Este sistema não emite esse
          documento — ele controla o que falta emitir e monta o resumo.
        </div>
      </div>

      <Tabs defaultValue="pendentes">
        <TabsList>
          <TabsTrigger value="pendentes">
            Faltam emitir
            {pendentes.length > 0 && (
              <Badge variant="outline" className="ml-2 border-rose-200 bg-rose-50 text-rose-700">
                {pendentes.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="pagamentos">Pagamentos de {ano}</TabsTrigger>
          <TabsTrigger value="resumo">Resumo para o IR</TabsTrigger>
        </TabsList>

        {/* ---------------- FALTAM EMITIR ---------------- */}
        <TabsContent value="pendentes" className="pt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Clock className="h-4 w-4 text-rose-600" />
                Pagamentos sem Receita Saúde
              </CardTitle>
            </CardHeader>
            <CardContent>
              {carregando ? (
                <p className="text-sm text-muted-foreground">Carregando…</p>
              ) : pendentes.length === 0 ? (
                <div className="flex items-center gap-2 py-6 text-sm text-emerald-700">
                  <CheckCircle2 className="h-5 w-5" />
                  Nenhum pagamento pendente de recibo. Tudo em dia.
                </div>
              ) : (
                <div className="divide-y">
                  {pendentes.map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <div className="font-medium">{nomePacienteDaParcela(p)}</div>
                        <div className="text-xs text-muted-foreground">
                          Pagamento em {formatDateBr(dataPagamento(p) || '')} ·{' '}
                          {formatCurrency(Number(p.valor) || 0)}
                          {p.total_parcelas && p.total_parcelas > 1
                            ? ` · parcela ${p.numero}/${p.total_parcelas}`
                            : ''}
                        </div>
                      </div>
                      {!isLeitura && (
                        <Button
                          size="sm"
                          onClick={() => marcarRecibo(p)}
                          disabled={salvando === p.id}
                        >
                          <BadgeCheck className="h-4 w-4 mr-1.5" />
                          Já emiti no app da Receita
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ---------------- PAGAMENTOS DO ANO ---------------- */}
        <TabsContent value="pagamentos" className="pt-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <CalendarDays className="h-4 w-4" />
                Pagamentos registrados em {ano}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {pagosDoAno.length === 0 ? (
                <p className="py-6 text-sm text-muted-foreground">
                  Nenhum pagamento registrado em {ano}.{' '}
                  {resumo.totalPendentesDeRecibo > 0 &&
                    'Há pagamentos de outros anos pendentes de recibo — veja a aba "Faltam emitir".'}
                </p>
              ) : (
                <div className="divide-y">
                  {pagosDoAno
                    .sort((a, b) => (dataPagamento(b) || '').localeCompare(dataPagamento(a) || ''))
                    .map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{nomePacienteDaParcela(p)}</span>
                            {p.recibo_emitido ? (
                              <Badge
                                variant="outline"
                                className="border-emerald-200 bg-emerald-50 text-emerald-700"
                              >
                                Receita Saúde emitido
                              </Badge>
                            ) : p.sem_recibo ? (
                              <Badge variant="outline">sem recibo: {p.sem_recibo_motivo}</Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="border-rose-200 bg-rose-50 text-rose-700"
                              >
                                falta recibo
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {formatDateBr(dataPagamento(p) || '')} ·{' '}
                            {formatCurrency(Number(p.valor) || 0)}
                            {p.expand?.receita?.descricao ? ` · ${p.expand.receita.descricao}` : ''}
                            {p.recibo_numero ? ` · recibo ${p.recibo_numero}` : ''}
                          </div>
                        </div>
                        {isLeitura ? null : p.recibo_emitido ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => desmarcar(p)}
                            disabled={salvando === p.id}
                          >
                            Desmarcar
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => marcarRecibo(p)}
                            disabled={salvando === p.id}
                          >
                            <BadgeCheck className="h-4 w-4 mr-1.5" /> Marcar emitido
                          </Button>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ---------------- RESUMO PARA O IR ---------------- */}
        <TabsContent value="resumo" className="pt-4">
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Card>
                <CardContent className="pt-5">
                  <div className="text-2xl font-bold">{moeda(resumo.totalGeral)}</div>
                  <div className="text-xs text-muted-foreground">
                    total pago em {ano} ({resumo.totalPagamentos}{' '}
                    {resumo.totalPagamentos === 1 ? 'pagamento' : 'pagamentos'})
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-5">
                  <div className="text-2xl font-bold">{resumo.porPaciente.length}</div>
                  <div className="text-xs text-muted-foreground">
                    {resumo.porPaciente.length === 1 ? 'paciente' : 'pacientes'} atendidos
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="pt-5">
                  <div
                    className={`text-2xl font-bold ${resumo.totalPendentesDeRecibo > 0 ? 'text-rose-700' : 'text-emerald-700'}`}
                  >
                    {resumo.totalPendentesDeRecibo}
                  </div>
                  <div className="text-xs text-muted-foreground">pagamentos sem recibo emitido</div>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Total por paciente em {ano}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {resumo.porPaciente.length === 0 ? (
                  <p className="py-6 text-sm text-muted-foreground">
                    Sem pagamentos registrados em {ano}.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {resumo.porPaciente.map((tot) => {
                      const parcelaReferencia = parcelas.find(
                        (p) =>
                          (p.expand?.receita?.paciente || '') === tot.pacienteId ||
                          (tot.pacienteId === '(sem paciente)' && !p.expand?.receita?.paciente),
                      )
                      const nome =
                        (parcelaReferencia && nomePacienteDaParcela(parcelaReferencia)) ||
                        (tot.pacienteId === '(sem paciente)' ? 'Sem paciente' : 'Paciente')
                      return (
                        <details key={tot.pacienteId} className="rounded-md border">
                          <summary className="flex cursor-pointer items-center justify-between p-3 text-sm">
                            <span className="font-medium">{nome}</span>
                            <span className="flex items-center gap-3">
                              <span className="text-xs text-muted-foreground">
                                {tot.pagamentos} {tot.pagamentos === 1 ? 'pagamento' : 'pagamentos'}
                              </span>
                              <span className="font-semibold">{moeda(tot.total)}</span>
                              <ChevronDown className="h-4 w-4 text-muted-foreground" />
                            </span>
                          </summary>
                          <div className="border-t px-3 py-2 text-xs">
                            <div className="mb-1 text-muted-foreground">Por mês:</div>
                            <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                              {Object.entries(tot.porMes)
                                .sort((a, b) => Number(a[0]) - Number(b[0]))
                                .map(([mes, valor]) => (
                                  <div key={mes} className="flex justify-between gap-2">
                                    <span className="text-muted-foreground">
                                      {MESES[Number(mes) - 1] || '—'}
                                    </span>
                                    <span>{moeda(valor)}</span>
                                  </div>
                                ))}
                            </div>
                            {tot.pendentes > 0 && (
                              <div className="mt-2 text-rose-700">
                                {tot.pendentes} {tot.pendentes === 1 ? 'pagamento' : 'pagamentos'}{' '}
                                ainda sem Receita Saúde.
                              </div>
                            )}
                          </div>
                        </details>
                      )
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="hidden print:block text-xs text-muted-foreground">
              {AVISO_RECEITA_SAUDE}
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}

export default RecibosPage
