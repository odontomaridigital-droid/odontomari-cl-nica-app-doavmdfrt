import React, { useEffect, useState } from 'react'
import {
  orcamentosService,
  maquinasService,
  condicoesPagamentoService,
  configuracoesService,
} from '@/services/clinica'
import { MEIOS_PAGAMENTO, parcelasService, receitasService } from '@/services/financeiro'
import { mensagemAmigavelFinanceiro } from '@/lib/financeiroErros'
import {
  Orcamento,
  Paciente,
  Maquina,
  CondicaoPagamento,
  MeioPagamento,
  ParcelaFinanceira,
  ReceitaFinanceira,
} from '@/types'
import { rotuloDenteComFaces } from '@/lib/facesDente'
import { formatCurrency, formatDateBr, formatPhone, createWhatsAppUrl } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  FileDown,
  CheckCircle2,
  XCircle,
  Clock,
  DollarSign,
  MessageCircle,
  ArrowLeft,
  Pencil,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { gerarPdfPlanejamento } from '@/lib/planejamentoPdf'
import { resumoDeOrcamento, rotuloDesconto } from '@/lib/planejamentoResumo'
import { GerarReceitaPlanejamentoDialog } from '@/components/financeiro/GerarReceitaPlanejamentoDialog'
import { usePodeLancarFinanceiro } from '@/hooks/usePodeLancarFinanceiro'
import { AvisoSomenteConsulta } from '@/components/financeiro/AvisoSomenteConsulta'
import { DialogAssinatura } from '@/components/assinatura/DialogAssinatura'
import { AssinaturaView } from '@/components/assinatura/AssinaturaView'
import { montarAssinatura, salvarAssinatura } from '@/services/assinaturas'
import { PlanejamentoEditarDialog } from '@/components/orcamentos/PlanejamentoEditarDialog'
import { PlanejamentoAcoesDialog } from '@/components/orcamentos/PlanejamentoAcoesDialog'

/**
 * PlanejamentoDetalheDialog — o planejamento aberto, do jeito que ele era na
 * tela de Planejamentos, mas como um componente.
 *
 * Por que virou componente: antes, abrir um planejamento de dentro do
 * prontuário exigia NAVEGAR para /orcamentos — a pessoa perdia a ficha do
 * paciente e, ao fechar, ficava na lista de planejamentos. Agora a mesma
 * janela abre em cima da tela onde a pessoa está (prontuário ou lista), e
 * fechar devolve ela ao lugar de onde veio.
 *
 * Ele se vira sozinho: busca as condições de pagamento, as máquinas e o
 * recebível do planejamento quando abre — nada disso precisa vir de fora.
 */
interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  orcamento: Orcamento | null
  /** Paciente já conhecido da tela (o expand pode não vir na consulta por paciente). */
  paciente?: Paciente | null
  /** O registro voltou alterado do banco (status, aceite, pagamento). */
  onAtualizado?: (orc: Orcamento) => void
  /** Texto do botão de fechar — no prontuário, "Voltar ao prontuário". */
  rotuloFechar?: string
}

export const PlanejamentoDetalheDialog: React.FC<Props> = ({
  open,
  onOpenChange,
  orcamento,
  paciente,
  onAtualizado,
  rotuloFechar = 'Fechar',
}) => {
  const { isLeitura, user } = useAuth()
  const podeLancar = usePodeLancarFinanceiro()
  const { toast } = useToast()

  const [maquinas, setMaquinas] = useState<Maquina[]>([])
  const [condicoes, setCondicoes] = useState<CondicaoPagamento[]>([])
  const [recebiveis, setRecebiveis] = useState<
    { receita: ReceitaFinanceira; parcela: ParcelaFinanceira }[]
  >([])

  const [condicaoEscolhida, setCondicaoEscolhida] = useState<string>('')
  const [maquinaEscolhida, setMaquinaEscolhida] = useState<string>('')
  const [numParcelas, setNumParcelas] = useState<number>(1)
  const [gerandoContas, setGerandoContas] = useState(false)
  const [gerarReceitaAberto, setGerarReceitaAberto] = useState(false)

  const [assinaturaPendente, setAssinaturaPendente] = useState<Orcamento | null>(null)
  const [assinaturaSalvando, setAssinaturaSalvando] = useState<boolean>(false)
  const [gerandoPdfId, setGerandoPdfId] = useState<string>('')
  /** Corrigir/desfazer: abrir o editor e a escada de ações (11/12). */
  const [editarAberto, setEditarAberto] = useState(false)
  const [acoesAberto, setAcoesAberto] = useState(false)

  /** O paciente mostrado: o do expand, quando vier; senão, o da tela. */
  const pacienteDoOrcamento: Paciente | undefined =
    orcamento?.expand?.paciente || paciente || undefined

  const condicaoAtual = condicoes.find((c) => c.id === condicaoEscolhida)
  const ehCartaoAtual =
    condicaoAtual?.tipo === 'cartao_credito' || condicaoAtual?.tipo === 'cartao_debito'

  const meioDaCondicao = (c: CondicaoPagamento): MeioPagamento => {
    const tipo = (c.tipo || '') as MeioPagamento
    return MEIOS_PAGAMENTO.includes(tipo) ? tipo : 'dinheiro'
  }

  /** C2 — o recebível mora no Financeiro (financeiro_receitas/parcelas). */
  const carregarContas = async (orcamentoId: string) => {
    try {
      const receitas = await receitasService.getByOrcamento(orcamentoId)
      const linhas = await Promise.all(
        receitas.map(async (receita) => {
          const ps = await parcelasService.getByReceita(receita.id)
          return ps.map((parcela) => ({ receita, parcela }))
        }),
      )
      setRecebiveis(linhas.flat())
    } catch {
      setRecebiveis([])
    }
  }

  // Ao abrir (ou trocar de planejamento): condições, máquinas e contas.
  useEffect(() => {
    if (!open || !orcamento) return
    setCondicaoEscolhida(orcamento.condicao_pagamento || '')
    setMaquinaEscolhida(orcamento.maquina || '')
    setNumParcelas(orcamento.num_parcelas || 1)
    setRecebiveis([])
    carregarContas(orcamento.id)
    let vivo = true
    Promise.all([maquinasService.getAll(true), condicoesPagamentoService.getAll(true)])
      .then(([mqs, cds]) => {
        if (!vivo) return
        setMaquinas(mqs)
        setCondicoes(cds)
      })
      .catch(() => {})
    return () => {
      vivo = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, orcamento?.id])

  const avisarAtualizado = (orc: Orcamento) => {
    onAtualizado?.(orc)
  }

  const handleUpdateStatus = async (id: string, newStatus: Orcamento['status']) => {
    // Aceite pede a assinatura do paciente antes de gravar (Código de Ética).
    if (newStatus === 'aceito') {
      if (orcamento) setAssinaturaPendente(orcamento)
      return
    }
    try {
      const atualizado: Orcamento = await orcamentosService.updateStatus(id, newStatus, user?.id)
      toast({ title: `Status atualizado para: ${newStatus.toUpperCase()}` })
      avisarAtualizado(atualizado)
    } catch (err: any) {
      toast({
        title: 'Erro ao atualizar status',
        description: err.message,
        variant: 'destructive',
      })
    }
  }

  /** Grava aceite + assinatura do paciente (imagem, data/hora, nome, usuário). */
  const confirmarAceiteComAssinatura = async (id: string, imagem: string) => {
    setAssinaturaSalvando(true)
    try {
      const nomePaciente = pacienteDoOrcamento?.nome || ''
      // 1. A assinatura vai junto do registro do planejamento.
      await salvarAssinatura(
        'orcamentos',
        id,
        montarAssinatura(imagem, nomePaciente, user?.id),
        `Assinatura do paciente capturada no aceite do Planejamento de Tratamento (${nomePaciente})`,
      )
      // 2. Só então o status vira aceito, com a data e o autor do aceite.
      const atualizado: Orcamento = await orcamentosService.updateStatus(id, 'aceito', user?.id)
      toast({ title: 'Planejamento aceito', description: 'Assinatura do paciente registrada.' })
      avisarAtualizado(atualizado)
      carregarContas(id)
    } catch (err: any) {
      toast({
        title: 'Erro ao registrar o aceite',
        description: err?.message || 'A assinatura não foi salva. Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setAssinaturaSalvando(false)
      setAssinaturaPendente(null)
    }
  }

  const handleSendViaWhatsApp = async (orc: Orcamento) => {
    const pac = orc.expand?.paciente || paciente || undefined
    if (!pac?.telefone) {
      toast({
        title: 'Sem telefone',
        description: 'Paciente não possui número cadastrado.',
        variant: 'destructive',
      })
      return
    }

    const itensList = (Array.isArray(orc.itens) ? orc.itens : [])
      .map(
        (it) =>
          `- ${it.procedimento}${it.dente ? ` (${it.dente})` : ''}: ${formatCurrency(it.valor)}`,
      )
      .join('\n')

    // Nome da clínica vem da configuração: antes era fixo "na Clínica Odontomari".
    const cfg = await configuracoesService.getConfigs().catch(() => null)
    const nomeClinica = cfg?.nome_clinica || 'Consultório Odontomari'

    const msg = `Olá ${pac.nome}, segue o resumo do seu Planejamento de Tratamento no ${nomeClinica} emitido em ${formatDateBr(orc.data)}:\n\n${itensList}\n\n*Valor Total:* ${formatCurrency(orc.valor_total)}\nValidade da proposta: ${orc.validade_dias || 30} dias.\n\nFicamos à disposição para tirar qualquer dúvida e agendar o início do tratamento!`

    window.open(createWhatsAppUrl(pac.telefone, msg), '_blank')
  }

  /** PDF do planejamento: é a proposta que o paciente leva e assina no aceite. */
  const handleGerarPdf = async (orc: Orcamento) => {
    setGerandoPdfId(orc.id)
    try {
      const cfg = await configuracoesService.getConfigs().catch(() => null)
      await gerarPdfPlanejamento(orc, pacienteDoOrcamento?.nome || '', cfg || undefined)
      toast({ title: 'PDF do planejamento gerado', description: 'O arquivo foi baixado.' })
    } catch (err: any) {
      toast({
        title: 'Erro ao gerar o PDF do planejamento',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setGerandoPdfId('')
    }
  }

  /** Gera as contas a receber com a condição escolhida e marca como aceito. */
  const aceitarComPagamento = async (id: string) => {
    if (!condicaoAtual) {
      toast({
        title: 'Escolha a condição de pagamento',
        description: 'Sem isso não dá para gerar o contas a receber.',
        variant: 'destructive',
      })
      return
    }
    const maquina = maquinas.find((m) => m.id === maquinaEscolhida)
    if (ehCartaoAtual && !maquina) {
      toast({
        title: 'Escolha a máquina',
        description: 'É a máquina que define a data do repasse e a taxa.',
        variant: 'destructive',
      })
      return
    }

    setGerandoContas(true)
    try {
      const orc = orcamento
      const valor = Number(orc?.valor_total) || 0

      await orcamentosService.update(id, {
        condicao_pagamento: condicaoAtual.id,
        maquina: maquina?.id,
        num_parcelas: numParcelas,
      } as Partial<Orcamento>)

      // Sistema novo (C2): o recebível nasce no Financeiro. Se já existia um
      // deste planejamento, o antigo é apagado e recriado — nunca cobrar em dobro.
      await receitasService.criarSubstituindoPorOrcamento({
        orcamento: id,
        paciente: orc?.paciente,
        descricao: `Tratamento — ${pacienteDoOrcamento?.nome || 'paciente'}`,
        valor_total: valor,
        meio_pagamento: meioDaCondicao(condicaoAtual),
        num_parcelas: numParcelas,
        primeiro_vencimento: new Date().toISOString().split('T')[0],
        observacoes: maquina ? `Máquina: ${maquina.nome}` : '',
      })

      // O aceite com pagamento também pede a assinatura do paciente:
      // ela é gravada junto do status "aceito".
      setAssinaturaPendente(orc || ({ id } as Orcamento))
    } catch (err: any) {
      toast({
        title: 'Erro ao aceitar com pagamento',
        description: mensagemAmigavelFinanceiro(err),
        variant: 'destructive',
      })
    } finally {
      setGerandoContas(false)
    }
  }

  /** "Aceitar sem assinatura" no diálogo de assinatura. */
  const aceitarSemAssinatura = async () => {
    const id = assinaturaPendente?.id
    setAssinaturaPendente(null)
    if (!id) return
    try {
      const atualizado: Orcamento = await orcamentosService.updateStatus(id, 'aceito', user?.id)
      toast({ title: 'Planejamento aceito', description: 'Sem assinatura do paciente.' })
      avisarAtualizado(atualizado)
      carregarContas(id)
    } catch (err: any) {
      toast({
        title: 'Erro ao aceitar',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    }
  }

  const orc = orcamento

  // Desconto/condição/total (mig 0104): existem? Então o bloco de total vira
  // o resumo completo. Antigo sem os campos: total simples, como antes.
  const resumo = resumoDeOrcamento(orc)
  const temDesconto = resumo.descontoTipo !== '' && resumo.descontoAplicado > 0
  // orc pode ser null (diálogo fechado): os flags ficam falsos.
  const temCondicao = !!orc?.condicao_recebimento?.trim()
  const temTotalGeral = Number(orc?.total_geral) > 0

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        {orc && (
          <DialogContent className="sm:max-w-lg max-h-[92vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center justify-between pr-4 gap-2">
                <DialogTitle>Planejamento de Tratamento</DialogTitle>
                <Badge
                  className={
                    orc.status === 'aceito'
                      ? 'bg-emerald-100 text-emerald-800'
                      : orc.status === 'recusado'
                        ? 'bg-red-100 text-red-800'
                        : 'bg-amber-100 text-amber-800'
                  }
                >
                  {orc.status.toUpperCase()}
                </Badge>
              </div>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs space-y-1">
                <p>
                  <strong>Paciente:</strong> {pacienteDoOrcamento?.nome || '—'}
                </p>
                <p>
                  <strong>Telefone:</strong> {formatPhone(pacienteDoOrcamento?.telefone)}
                </p>
                <p>
                  <strong>Data de Emissão:</strong> {formatDateBr(orc.data)}
                </p>
                <p>
                  <strong>Validade:</strong> {orc.validade_dias || 30} dias
                </p>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase text-slate-500 mb-2">
                  Procedimentos Inclusos
                </h4>
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-48 overflow-y-auto">
                  {Array.isArray(orc.itens) &&
                    orc.itens.map((it, idx) => (
                      <div key={idx} className="p-2.5 flex items-center justify-between text-xs">
                        <div className="min-w-0 pr-2">
                          <p className="font-medium text-slate-800">{it.procedimento}</p>
                          {it.dente && (
                            <span className="text-[11px] text-slate-400">
                              Dente/Região: {rotuloDenteComFaces(it)}
                            </span>
                          )}
                        </div>
                        <span className="font-bold text-slate-700 shrink-0">
                          {formatCurrency(it.valor)}
                        </span>
                      </div>
                    ))}
                </div>
              </div>

              {/* Com desconto gravado (mig 0104): subtotal, desconto, condição
                  e TOTAL GERAL. Planejamento antigo: total simples, como antes. */}
              {temDesconto || temCondicao || temTotalGeral ? (
                <div className="p-3 bg-marca-vermelho-claro/70 border border-marca-vermelho/30 rounded-lg space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-marca-vermelho-escuro">Subtotal:</span>
                    <span className="text-xs font-semibold text-marca-vermelho-escuro">
                      {formatCurrency(resumo.subtotal)}
                    </span>
                  </div>
                  {temDesconto && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-marca-vermelho-escuro">Desconto:</span>
                      <span className="text-xs font-semibold text-red-600">
                        − {rotuloDesconto(resumo)}
                      </span>
                    </div>
                  )}
                  {temCondicao && (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-marca-vermelho-escuro shrink-0">
                        Como será pago:
                      </span>
                      <span className="text-xs font-medium text-marca-vermelho-escuro text-right">
                        {orc.condicao_recebimento}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between pt-1 border-t border-marca-vermelho/20">
                    <span className="text-xs font-bold text-marca-vermelho-escuro">
                      TOTAL GERAL:
                    </span>
                    <span className="text-base font-bold text-marca-vermelho">
                      {formatCurrency(temTotalGeral ? orc.total_geral : resumo.totalGeral)}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between p-3 bg-marca-vermelho-claro/70 border border-marca-vermelho/30 rounded-lg">
                  <span className="text-xs font-bold text-marca-vermelho-escuro">Total:</span>
                  <span className="text-base font-bold text-marca-vermelho">
                    {formatCurrency(orc.valor_total)}
                  </span>
                </div>
              )}

              {orc.observacoes && (
                <div className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded border border-slate-200">
                  <strong>Observações:</strong> {orc.observacoes}
                </div>
              )}

              {/* ---------------- Pagamento e contas a receber ---------------- */}
              <div className="space-y-2 pt-3 border-t border-slate-100">
                <Label className="text-xs font-semibold text-slate-700">
                  Pagamento e contas a receber
                </Label>

                {recebiveis.length > 0 ? (
                  <div className="space-y-1">
                    {recebiveis.map(({ receita, parcela }) => (
                      <div
                        key={parcela.id}
                        className="flex items-center justify-between text-[11px] border border-slate-200 rounded px-2 py-1.5"
                      >
                        <span className="min-w-0">
                          <span className="block text-slate-700 font-medium truncate">
                            {parcela.total_parcelas > 1
                              ? `Parcela ${parcela.numero}/${parcela.total_parcelas} — `
                              : ''}
                            {receita.descricao}
                          </span>
                          <span className="text-slate-500">
                            vence {formatDateBr(parcela.vencimento)}
                          </span>
                        </span>
                        <span className="text-right shrink-0 ml-2">
                          <span className="block font-semibold text-slate-800">
                            {formatCurrency(Number(parcela.valor) || 0)}
                          </span>
                          <Badge
                            variant="outline"
                            className={
                              parcela.status === 'paga'
                                ? 'text-[9px] border-emerald-300 text-emerald-700 mt-0.5'
                                : 'text-[9px] border-amber-300 text-amber-700 mt-0.5'
                            }
                          >
                            {parcela.status === 'paga' ? 'paga' : 'em aberto'}
                          </Badge>
                        </span>
                      </div>
                    ))}
                    <p className="text-[10px] text-slate-400">
                      Recebimento já lançado no Contas a Receber do Financeiro.
                    </p>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    Nenhum recebimento gerado. Escolha a condição e marque como aceito.
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <Label className="text-[10px] text-slate-500">Condição</Label>
                    <select
                      value={condicaoEscolhida}
                      onChange={(e) => {
                        setCondicaoEscolhida(e.target.value)
                        setMaquinaEscolhida('')
                        setNumParcelas(1)
                      }}
                      className="mt-0.5 w-full border border-slate-200 rounded px-2 py-1 text-xs bg-white"
                    >
                      <option value="">Escolha...</option>
                      {condicoes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.nome}
                        </option>
                      ))}
                    </select>
                  </div>

                  {ehCartaoAtual && (
                    <div>
                      <Label className="text-[10px] text-slate-500">Máquina</Label>
                      <select
                        value={maquinaEscolhida}
                        onChange={(e) => setMaquinaEscolhida(e.target.value)}
                        className="mt-0.5 w-full border border-slate-200 rounded px-2 py-1 text-xs bg-white"
                      >
                        <option value="">Escolha...</option>
                        {maquinas.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.nome}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {condicaoAtual?.permite_parcelamento && (
                    <div>
                      <Label className="text-[10px] text-slate-500">Parcelas</Label>
                      <Input
                        type="number"
                        min="1"
                        max={condicaoAtual.max_parcelas || 48}
                        value={numParcelas}
                        onChange={(e) => setNumParcelas(Number(e.target.value) || 1)}
                        className="mt-0.5 h-7 text-xs"
                      />
                    </div>
                  )}
                </div>

                {podeLancar && (
                  <Button
                    type="button"
                    size="sm"
                    disabled={gerandoContas || !condicaoEscolhida}
                    onClick={() => aceitarComPagamento(orc.id)}
                    className="w-full text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                    {gerandoContas ? 'Gerando...' : 'Aceitar e gerar contas a receber'}
                  </Button>
                )}
                {!podeLancar && <AvisoSomenteConsulta className="mt-1" />}
              </div>

              {/* Aceite e execução — só para quem grava */}
              {!isLeitura && (
                <div className="space-y-1.5 pt-2 border-t border-slate-100">
                  <Label className="text-xs font-semibold text-slate-700">
                    Situação do planejamento
                  </Label>

                  {/* O caminho normal: aberto → aceito → concluído */}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={orc.status === 'aberto' ? 'default' : 'outline'}
                      className="text-xs"
                      onClick={() => handleUpdateStatus(orc.id, 'aberto')}
                    >
                      <Clock className="w-3.5 h-3.5 mr-1" />
                      Aberto
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={orc.status === 'aceito' ? 'default' : 'outline'}
                      className={
                        orc.status === 'aceito'
                          ? 'text-xs bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'text-xs border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                      }
                      onClick={() => handleUpdateStatus(orc.id, 'aceito')}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                      Aceito
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={orc.status === 'concluido' ? 'default' : 'outline'}
                      className={
                        orc.status === 'concluido'
                          ? 'text-xs bg-sky-600 hover:bg-sky-700 text-white'
                          : 'text-xs border-sky-300 text-sky-700 hover:bg-sky-50'
                      }
                      onClick={() => handleUpdateStatus(orc.id, 'concluido')}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                      Concluído
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={orc.status === 'recusado' ? 'default' : 'outline'}
                      className="text-xs text-red-600 border-red-200 hover:bg-red-50"
                      onClick={() => handleUpdateStatus(orc.id, 'recusado')}
                    >
                      <XCircle className="w-3.5 h-3.5 mr-1" />
                      Recusado
                    </Button>
                  </div>

                  {/* CORRIGIR (11/12): editar, cancelar aceite e excluir.
                      Antes não existia nenhum dos três: planejamento errado
                      ficava para sempre na lista do paciente. */}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    data-acao="corrigir"
                    className="w-full text-xs text-slate-700"
                    onClick={() => setAcoesAberto(true)}
                  >
                    <Pencil className="w-3.5 h-3.5 mr-1" />
                    Corrigir planejamento (editar, cancelar aceite, excluir)
                  </Button>

                  {orc.aceito_em && (
                    <p className="text-[11px] text-slate-500">
                      Aceito em {formatDateBr(orc.aceito_em)}
                      {orc.expand?.aceito_por?.name ? ` por ${orc.expand.aceito_por.name}` : ''}
                    </p>
                  )}
                  {orc.status === 'concluido' && orc.concluido_em && (
                    <p className="text-[11px] text-slate-500">
                      Concluído em {formatDateBr(orc.concluido_em)}
                    </p>
                  )}
                </div>
              )}

              {/* Assinatura do paciente gravada no aceite */}
              <AssinaturaView
                imagem={orc.assinatura_imagem}
                data={orc.assinatura_data}
                nomePaciente={orc.assinatura_paciente}
                nomeRegistradoPor={orc.expand?.assinatura_por?.name}
              />
            </div>

            <DialogFooter className="gap-2 flex-wrap">
              {podeLancar && orc.status === 'aceito' && (
                <div className="flex flex-col items-center gap-1">
                  {/* Barreira (c) da C2: já existe recebimento deste planejamento? */}
                  <Button
                    type="button"
                    className="bg-violet-600 hover:bg-violet-700 text-white"
                    disabled={recebiveis.length > 0 || gerandoContas}
                    onClick={() => setGerarReceitaAberto(true)}
                  >
                    <DollarSign className="w-4 h-4 mr-1.5" />
                    Gerar recebimento
                  </Button>
                  {recebiveis.length > 0 && (
                    <p className="text-[10px] text-amber-700 max-w-[230px] text-center">
                      Este planejamento já tem recebimento — gerar de novo cobraria em dobro.
                    </p>
                  )}
                </div>
              )}
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                {rotuloFechar === 'Fechar' ? null : <ArrowLeft className="w-4 h-4 mr-1.5" />}
                {rotuloFechar}
              </Button>
              {!isLeitura && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleGerarPdf(orc)}
                  disabled={gerandoPdfId === orc.id}
                >
                  <FileDown className="w-4 h-4 mr-1.5" />
                  {gerandoPdfId === orc.id ? 'Gerando...' : 'Baixar PDF'}
                </Button>
              )}
              {!isLeitura && pacienteDoOrcamento?.telefone && (
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => handleSendViaWhatsApp(orc)}
                >
                  <MessageCircle className="w-4 h-4 mr-1.5" />
                  Enviar via WhatsApp
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {orc && (
        <GerarReceitaPlanejamentoDialog
          open={gerarReceitaAberto}
          onOpenChange={setGerarReceitaAberto}
          orcamento={orc}
          onSalvo={() => {
            setGerarReceitaAberto(false)
            toast({ title: 'Recebimento lançado no contas a receber' })
            carregarContas(orc.id)
          }}
        />
      )}

      {/* Diálogo de assinatura do paciente — aberto antes do aceite ser gravado */}
      <DialogAssinatura
        open={Boolean(assinaturaPendente)}
        onOpenChange={(o) => {
          if (!o) setAssinaturaPendente(null)
        }}
        tituloDocumento="Planejamento de Tratamento"
        pacienteNome={assinaturaPendente?.expand?.paciente?.nome || paciente?.nome || ''}
        salvando={assinaturaSalvando}
        onConfirmar={(imagem) =>
          assinaturaPendente && confirmarAceiteComAssinatura(assinaturaPendente.id, imagem)
        }
        textoPular="Aceitar sem assinatura"
        onPular={aceitarSemAssinatura}
      />

      {/* Corrigir: editar (só aberto), cancelar aceite e excluir (11/12) */}
      <PlanejamentoEditarDialog
        open={editarAberto}
        onOpenChange={setEditarAberto}
        orcamento={orcamento}
        onSalvo={(novo) => {
          toast({ title: 'Planejamento atualizado' })
          avisarAtualizado(novo)
        }}
        onErro={(title, description) => toast({ title, description, variant: 'destructive' })}
      />
      <PlanejamentoAcoesDialog
        open={acoesAberto}
        onOpenChange={setAcoesAberto}
        orcamento={orcamento}
        onAbrirEdicao={() => setEditarAberto(true)}
        onMudou={(novo) => {
          if (novo) {
            toast({ title: 'Aceite cancelado', description: 'O planejamento voltou para ABERTO.' })
            avisarAtualizado(novo)
            carregarContas(novo.id)
          } else {
            toast({ title: 'Planejamento excluído' })
            onOpenChange(false)
            onAtualizado?.(null as unknown as Orcamento)
          }
        }}
        onErro={(title, description) => toast({ title, description, variant: 'destructive' })}
      />
    </>
  )
}
