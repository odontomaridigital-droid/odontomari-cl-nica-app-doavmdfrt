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
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useToast } from '@/hooks/use-toast'
import { contasReceberService } from '@/services/clinica'
import type { ContaReceber } from '@/types'
import { formatCurrency, formatDateBr, getTodayDateString } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import {
  AVISO_RECEITA_SAUDE,
  MESES,
  anoDoPagamento,
  dataPagamento,
  moeda,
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
 */
export const RecibosPage: React.FC = () => {
  const { toast } = useToast()
  // Perfil só-leitura confere o ano e o resumo; registrar pagamento e marcar o
  // Receita Saúde é escrita e fica fora da conta de consulta.
  const { isLeitura } = useAuth()
  const [contas, setContas] = useState<ContaReceber[]>([])
  const [carregando, setCarregando] = useState(true)
  const [ano, setAno] = useState<number>(new Date().getFullYear())
  const [dataPagamentoInput, setDataPagamentoInput] = useState<Record<string, string>>({})
  const [salvando, setSalvando] = useState<string | null>(null)

  const carregar = async () => {
    setCarregando(true)
    try {
      const lista = await contasReceberService.getAll()
      setContas(lista)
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
    for (const c of contas) {
      const a = anoDoPagamento(c)
      if (a) set.add(a)
    }
    set.add(new Date().getFullYear())
    return Array.from(set).sort((a, b) => b - a)
  }, [contas])

  /** Pagamentos com recibo pendente (de qualquer ano). */
  const pendentes = useMemo(
    () =>
      contas
        .filter(reciboPendente)
        .sort((a, b) => (dataPagamento(a) || '').localeCompare(dataPagamento(b) || '')),
    [contas],
  )

  /** Contas recebidas do ano escolhido, para o resumo e o detalhe. */
  const pagosDoAno = useMemo(
    () => contas.filter((c) => pago(c) && anoDoPagamento(c) === ano),
    [contas, ano],
  )

  const resumo = useMemo(() => resumoAnual(contas, ano), [contas, ano])

  const nomePaciente = (c: ContaReceber) => c.expand?.paciente?.nome || c.descricao || 'Paciente'

  const registrarPagamento = async (conta: ContaReceber) => {
    if (isLeitura) return
    const data = dataPagamentoInput[conta.id] || getTodayDateString()
    setSalvando(conta.id)
    try {
      await contasReceberService.registrarPagamento(conta.id, data)
      toast({
        title: 'Pagamento registrado',
        description: `${formatDateBr(data)} · agora falta marcar o Receita Saúde.`,
      })
      await carregar()
    } catch (e) {
      toast({
        title: 'Erro ao registrar',
        description: e instanceof Error ? e.message : '',
        variant: 'destructive',
      })
    } finally {
      setSalvando(null)
    }
  }

  const marcarRecibo = async (conta: ContaReceber) => {
    if (isLeitura) return
    setSalvando(conta.id)
    try {
      await contasReceberService.marcarReciboEmitido(conta.id, {
        emitidoEm: dataPagamento(conta) || undefined,
      })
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

  const desmarcar = async (conta: ContaReceber) => {
    if (isLeitura) return
    setSalvando(conta.id)
    try {
      await contasReceberService.desmarcarRecibo(conta.id)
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
                  {pendentes.map((c) => (
                    <div
                      key={c.id}
                      className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <div className="font-medium">{nomePaciente(c)}</div>
                        <div className="text-xs text-muted-foreground">
                          Pagamento em {formatDateBr(dataPagamento(c) || '')} ·{' '}
                          {formatCurrency(Number(c.valor) || 0)}
                          {c.parcela && c.total_parcelas && c.total_parcelas > 1
                            ? ` · parcela ${c.parcela}/${c.total_parcelas}`
                            : ''}
                        </div>
                      </div>
                      {!isLeitura && (
                        <Button
                          size="sm"
                          onClick={() => marcarRecibo(c)}
                          disabled={salvando === c.id}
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
                    .map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{nomePaciente(c)}</span>
                            {c.recibo_emitido ? (
                              <Badge
                                variant="outline"
                                className="border-emerald-200 bg-emerald-50 text-emerald-700"
                              >
                                Receita Saúde emitido
                              </Badge>
                            ) : c.sem_recibo ? (
                              <Badge variant="outline">sem recibo: {c.sem_recibo_motivo}</Badge>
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
                            {formatDateBr(dataPagamento(c) || '')} ·{' '}
                            {formatCurrency(Number(c.valor) || 0)} · {c.descricao || 'pagamento'}
                          </div>
                        </div>
                        {isLeitura ? null : c.recibo_emitido ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => desmarcar(c)}
                            disabled={salvando === c.id}
                          >
                            Desmarcar
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => marcarRecibo(c)}
                            disabled={salvando === c.id}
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
                    {resumo.porPaciente.map((p) => (
                      <details key={p.pacienteId} className="rounded-md border">
                        <summary className="flex cursor-pointer items-center justify-between p-3 text-sm">
                          <span className="font-medium">
                            {contas.find((c) => c.paciente === p.pacienteId)?.expand?.paciente
                              ?.nome || 'Paciente'}
                          </span>
                          <span className="flex items-center gap-3">
                            <span className="text-xs text-muted-foreground">
                              {p.pagamentos} {p.pagamentos === 1 ? 'pagamento' : 'pagamentos'}
                            </span>
                            <span className="font-semibold">{moeda(p.total)}</span>
                            <ChevronDown className="h-4 w-4 text-muted-foreground" />
                          </span>
                        </summary>
                        <div className="border-t px-3 py-2 text-xs">
                          <div className="mb-1 text-muted-foreground">Por mês:</div>
                          <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                            {Object.entries(p.porMes)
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
                          {p.pendentes > 0 && (
                            <div className="mt-2 text-rose-700">
                              {p.pendentes} {p.pendentes === 1 ? 'pagamento' : 'pagamentos'} ainda
                              sem Receita Saúde.
                            </div>
                          )}
                        </div>
                      </details>
                    ))}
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

      {/* Registro rápido de pagamento em contas previstas */}
      <Card className={isLeitura ? 'hidden' : 'print:hidden'}>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Registrar pagamento</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Informe a data em que o paciente pagou. É essa a data que vale no Receita Saúde.
          </p>
          {contas.filter((c) => c.status === 'previsto').length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma parcela prevista em aberto.</p>
          ) : (
            <div className="space-y-2">
              {contas
                .filter((c) => c.status === 'previsto')
                .slice(0, 30)
                .map((c) => (
                  <div
                    key={c.id}
                    className="flex flex-col gap-2 rounded-md border p-2.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="text-sm">
                      <div className="font-medium">{nomePaciente(c)}</div>
                      <div className="text-xs text-muted-foreground">
                        vence {formatDateBr(c.vencimento)} · {formatCurrency(Number(c.valor) || 0)}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="date"
                        className="w-40 h-9"
                        value={dataPagamentoInput[c.id] ?? getTodayDateString()}
                        onChange={(e) =>
                          setDataPagamentoInput((old) => ({ ...old, [c.id]: e.target.value }))
                        }
                      />
                      <Button
                        size="sm"
                        onClick={() => registrarPagamento(c)}
                        disabled={salvando === c.id}
                      >
                        Recebi
                      </Button>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

export default RecibosPage
