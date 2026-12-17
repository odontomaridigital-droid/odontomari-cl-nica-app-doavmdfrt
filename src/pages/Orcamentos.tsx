import React, { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  orcamentosService,
  pacientesService,
  procedimentosService,
  maquinasService,
  condicoesPagamentoService,
  configuracoesService,
} from '@/services/clinica'
import { MEIOS_PAGAMENTO, parcelasService, receitasService } from '@/services/financeiro'
import { mensagemAmigavelFinanceiro } from '@/lib/financeiroErros'
import {
  Orcamento,
  Paciente,
  ItemOrcamento,
  Procedimento,
  Maquina,
  CondicaoPagamento,
  MeioPagamento,
  ParcelaFinanceira,
  ReceitaFinanceira,
} from '@/types'
import {
  formatCurrency,
  formatDateBr,
  formatPhone,
  getTodayDateString,
  createWhatsAppUrl,
} from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import { SeletorPaciente } from '@/components/pacientes/SeletorPaciente'
import { CampoComIA } from '@/components/voz/CampoComIA'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  FileText,
  FileDown,
  Plus,
  CheckCircle2,
  XCircle,
  Clock,
  DollarSign,
  MessageCircle,
  Eye,
  Search,
  Pencil,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { useDebounce } from '@/hooks/use-debounce'
import { gerarPdfPlanejamento } from '@/lib/planejamentoPdf'
import { GerarReceitaPlanejamentoDialog } from '@/components/financeiro/GerarReceitaPlanejamentoDialog'
import { usePodeLancarFinanceiro } from '@/hooks/usePodeLancarFinanceiro'
import { AvisoSomenteConsulta } from '@/components/financeiro/AvisoSomenteConsulta'
import { DialogAssinatura } from '@/components/assinatura/DialogAssinatura'
import { AssinaturaView } from '@/components/assinatura/AssinaturaView'
import { montarAssinatura, salvarAssinatura } from '@/services/assinaturas'
import { ItensPlanejamentoEditor } from '@/components/orcamentos/ItensPlanejamentoEditor'
import { ResumoTotalPlanejamento } from '@/components/orcamentos/ResumoTotalPlanejamento'
import { useAvisoProcedimentoLivre } from '@/components/orcamentos/AvisoProcedimentoLivre'
import { PlanejamentoEditarDialog } from '@/components/orcamentos/PlanejamentoEditarDialog'
import { PlanejamentoAcoesDialog } from '@/components/orcamentos/PlanejamentoAcoesDialog'
import { TourGuiado, PassoTour } from '@/components/tour/TourGuiado'
import { rotuloDenteComFaces } from '@/lib/facesDente'

/**
 * Passos do tour dos Planejamentos (texto final do dono, 11/12/2026).
 *
 * Os passos de escrita (novo planejamento, PDF, WhatsApp) são `somenteEquipe`:
 * a conta `leitura` não vê esses botões nesta tela.
 */
const PASSOS_ORCAMENTOS: PassoTour[] = [
  {
    alvo: 'orc-situacao',
    texto: 'Aberto, Aceito, Concluído, Recusado. Aqui você vê o que está parado.',
  },
  {
    alvo: 'orc-novo',
    texto: 'Monte o orçamento escolhendo os procedimentos do catálogo.',
    somenteEquipe: true,
  },
  {
    alvo: 'orc-card',
    texto: 'Cada linha é um procedimento com valor. O total aparece no card.',
  },
  {
    alvo: 'orc-pdf',
    texto: 'Gera o orçamento para imprimir ou mandar.',
    somenteEquipe: true,
  },
  {
    alvo: 'orc-whats',
    texto: 'Abre a conversa com o texto pronto. Quem envia é você, pelo seu número.',
    somenteEquipe: true,
  },
]

export const OrcamentosPage: React.FC = () => {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const initialPacienteId = searchParams.get('pacienteId') || ''
  const abrirId = searchParams.get('abrir') || ''
  const { isLeitura, user } = useAuth()
  const podeLancar = usePodeLancarFinanceiro()
  const { toast } = useToast()
  /** Item digitado à mão: avisa antes de salvar (11/12). */
  const { perguntarSobreLivres, avisoTextoLivre, avisoAberto } = useAvisoProcedimentoLivre()

  const [orcamentos, setOrcamentos] = useState<Orcamento[]>([])
  const [pacientes, setPacientes] = useState<Paciente[]>([])
  const [procedimentos, setProcedimentos] = useState<Procedimento[]>([])
  const [maquinas, setMaquinas] = useState<Maquina[]>([])
  const [condicoes, setCondicoes] = useState<CondicaoPagamento[]>([])
  // Recebível no sistema novo (financeiro_receitas + financeiro_parcelas):
  // cada linha é uma parcela com o recebimento que a gerou.
  const [recebiveis, setRecebiveis] = useState<
    { receita: ReceitaFinanceira; parcela: ParcelaFinanceira }[]
  >([])
  const [loading, setLoading] = useState<boolean>(true)
  const [filterStatus, setFilterStatus] = useState<string>('todos')
  const [busca, setBusca] = useState<string>('')

  // Busca enquanto digita na lista de planejamentos.
  const buscaComAtraso = useDebounce(busca, 350)

  // Dialog state
  const [createDialogOpen, setCreateDialogOpen] = useState<boolean>(false)
  const [selectedPacienteId, setSelectedPacienteId] = useState<string>(initialPacienteId)
  const [dataOrcamento, setDataOrcamento] = useState<string>(getTodayDateString())
  const [validadeDias, setValidadeDias] = useState<number>(30)
  const [observacoes, setObservacoes] = useState<string>('')
  const [itens, setItens] = useState<ItemOrcamento[]>([{ procedimento: '', valor: 0, dente: '' }])
  const [saving, setSaving] = useState<boolean>(false)
  // Desconto e recebimento (mig 0104): gravados junto do planejamento.
  const [descontoTipo, setDescontoTipo] = useState<'percentual' | 'valor'>('percentual')
  const [descontoValor, setDescontoValor] = useState<number>(0)
  const [condicaoRecebimento, setCondicaoRecebimento] = useState<string>('')
  const [totalGeral, setTotalGeral] = useState<number>(0)

  // View dialog
  const [viewDialogOpen, setViewDialogOpen] = useState<boolean>(false)
  const [activeOrcamento, setActiveOrcamento] = useState<Orcamento | null>(null)
  /** Corrigir um planejamento da lista: editar, cancelar aceite ou excluir. */
  const [editarOrcamento, setEditarOrcamento] = useState<Orcamento | null>(null)
  const [acoesOrcamento, setAcoesOrcamento] = useState<Orcamento | null>(null)

  // Assinatura do paciente no aceite: o diálogo de assinar abre antes do
  // aceite ser gravado; só grava o status com a assinatura feita.
  const [assinaturaPendente, setAssinaturaPendente] = useState<Orcamento | null>(null)
  const [assinaturaSalvando, setAssinaturaSalvando] = useState<boolean>(false)

  const loadData = async () => {
    setLoading(true)
    try {
      // Listas LEVES: antes vinham os 545 pacientes inteiros (720 KB) e os 604
      // planejamentos com o paciente inteiro expandido em cada um (1.345 KB).
      const [orcs, pacs, tps, mqs, cds] = await Promise.all([
        orcamentosService.getAllParaOportunidades(),
        pacientesService.getIndiceBusca(),
        procedimentosService.getAll(true),
        maquinasService.getAll(true),
        condicoesPagamentoService.getAll(true),
      ])
      const porId: Record<string, Paciente> = {}
      for (const p of pacs) porId[p.id] = p
      setOrcamentos(
        orcs.map((o) => ({
          ...o,
          expand: { paciente: porId[o.paciente] },
        })) as unknown as Orcamento[],
      )
      setPacientes(pacs)
      setProcedimentos(tps)
      setMaquinas(mqs)
      setCondicoes(cds)
      // Veio do prontuário pedindo para criar: abre o formulário.
      if (initialPacienteId && !createDialogOpen && !abrirId) {
        setSelectedPacienteId(initialPacienteId)
        setCreateDialogOpen(true)
      }

      // Veio do prontuário pedindo para abrir um planejamento existente.
      if (abrirId) {
        const alvo = orcs.find((o) => o.id === abrirId)
        if (alvo) abrirDetalhe(alvo as Orcamento)
      }
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar planejamentos',
        description: err.message,
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  const totalCalculado = itens.reduce((acc, curr) => acc + (Number(curr.valor) || 0), 0)

  const handleSaveOrcamento = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedPacienteId) {
      toast({
        title: 'Selecione o paciente',
        description: 'É necessário vincular o planejamento a um paciente.',
        variant: 'destructive',
      })
      return
    }

    const validItens = itens.filter((i) => i.procedimento.trim() !== '')
    if (validItens.length === 0) {
      toast({
        title: 'Itens vazios',
        description: 'Preencha ao menos um procedimento.',
        variant: 'destructive',
      })
      return
    }

    // Item fora do catálogo: quem salva decide, sabendo o que está levando.
    if (!(await perguntarSobreLivres(validItens))) return

    setSaving(true)
    try {
      await orcamentosService.create({
        paciente: selectedPacienteId,
        data: dataOrcamento,
        status: 'aberto',
        itens: validItens,
        valor_total: totalCalculado,
        validade_dias: validadeDias,
        observacoes: observacoes.trim(),
        desconto_tipo: descontoTipo,
        desconto_valor: descontoValor || 0,
        condicao_recebimento: condicaoRecebimento.trim(),
        total_geral: totalGeral || 0,
      })

      toast({ title: 'Planejamento gerado com sucesso!' })
      setCreateDialogOpen(false)
      setItens([{ procedimento: '', valor: 0, dente: '' }])
      setObservacoes('')
      setDescontoTipo('percentual')
      setDescontoValor(0)
      setCondicaoRecebimento('')
      setTotalGeral(0)

      // Veio do prontuário/ficha do paciente: volta para ela, onde o
      // planejamento aparece no histórico do paciente e não se perde na lista.
      if (initialPacienteId) {
        navigate(`/pacientes/${initialPacienteId}/prontuario`)
        return
      }
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao gerar planejamento',
        description: err.message,
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  // ---------------- Pagamento no aceite ----------------
  const [condicaoEscolhida, setCondicaoEscolhida] = useState<string>('')
  const [maquinaEscolhida, setMaquinaEscolhida] = useState<string>('')
  const [numParcelas, setNumParcelas] = useState<number>(1)
  const [gerandoContas, setGerandoContas] = useState(false)
  const [gerarReceitaAberto, setGerarReceitaAberto] = useState(false)

  const condicaoAtual = condicoes.find((c) => c.id === condicaoEscolhida)
  const ehCartaoAtual =
    condicaoAtual?.tipo === 'cartao_credito' || condicaoAtual?.tipo === 'cartao_debito'

  /** Condição escolhida → meio de pagamento do sistema novo. */
  const meioDaCondicao = (c: CondicaoPagamento): MeioPagamento => {
    const tipo = (c.tipo || '') as MeioPagamento
    return MEIOS_PAGAMENTO.includes(tipo) ? tipo : 'dinheiro'
  }

  /** C2 — o recebível agora mora no Financeiro (financeiro_receitas/parcelas). */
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
      const orc = orcamentos.find((o) => o.id === id) || activeOrcamento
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
        descricao: `Tratamento — ${orc?.expand?.paciente?.nome || 'paciente'}`,
        valor_total: valor,
        meio_pagamento: meioDaCondicao(condicaoAtual),
        num_parcelas: numParcelas,
        primeiro_vencimento: getTodayDateString(),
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

  /** Ao abrir o detalhe, traz as contas e pré-seleciona o que já foi escolhido. */
  const abrirDetalhe = (orc: Orcamento) => {
    setActiveOrcamento(orc)
    setCondicaoEscolhida(orc.condicao_pagamento || '')
    setMaquinaEscolhida(orc.maquina || '')
    setNumParcelas(orc.num_parcelas || 1)
    setRecebiveis([])
    carregarContas(orc.id)
    setViewDialogOpen(true)
  }

  const handleUpdateStatus = async (id: string, newStatus: Orcamento['status']) => {
    // Aceite pede a assinatura do paciente antes de gravar (Código de Ética).
    if (newStatus === 'aceito') {
      const orc = orcamentos.find((o) => o.id === id) || activeOrcamento
      if (orc) setAssinaturaPendente(orc)
      return
    }
    try {
      const atualizado: Orcamento = await orcamentosService.updateStatus(id, newStatus, user?.id)
      toast({ title: `Status atualizado para: ${newStatus.toUpperCase()}` })
      loadData()
      // Usa o registro que voltou do banco: é ele que traz a data e o autor do
      // aceite. Copiar só o status deixaria a tela sem a data.
      if (activeOrcamento && activeOrcamento.id === id) {
        setActiveOrcamento(atualizado)
      }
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
      const orc = orcamentos.find((o) => o.id === id) || activeOrcamento
      const nomePaciente = orc?.expand?.paciente?.nome || ''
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
      loadData()
      if (activeOrcamento && activeOrcamento.id === id) {
        setActiveOrcamento(atualizado)
        carregarContas(id)
      }
      setViewDialogOpen(false)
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
    const pac = orc.expand?.paciente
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
          `- ${it.procedimento}${it.dente ? ` (${rotuloDenteComFaces(it)})` : ''}: ${formatCurrency(it.valor)}`,
      )
      .join('\n')

    const cfg = await configuracoesService.getConfigs().catch(() => null)
    const nomeClinica = cfg?.nome_clinica || 'Consultório Odontomari'

    const msg = `Olá ${pac.nome}, segue o resumo do seu Planejamento de Tratamento no ${nomeClinica} emitido em ${formatDateBr(orc.data)}:\n\n${itensList}\n\n*Valor Total:* ${formatCurrency(orc.valor_total)}\nValidade da proposta: ${orc.validade_dias || 30} dias.\n\nFicamos à disposição para tirar qualquer dúvida e agendar o início do tratamento!`

    window.open(createWhatsAppUrl(pac.telefone, msg), '_blank')
  }

  const [gerandoPdfId, setGerandoPdfId] = useState<string>('')

  const handleGerarPdf = async (orc: Orcamento) => {
    setGerandoPdfId(orc.id)
    try {
      const cfg = await configuracoesService.getConfigs().catch(() => null)
      await gerarPdfPlanejamento(orc, orc.expand?.paciente?.nome || '', cfg || undefined)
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

  const filteredOrcamentos = orcamentos.filter((orc) => {
    if (filterStatus !== 'todos' && orc.status !== filterStatus) return false
    const termo = buscaComAtraso.trim().toLowerCase()
    if (!termo) return true
    const nome = (orc.expand?.paciente?.nome || '').toLowerCase()
    const telefone = (orc.expand?.paciente?.telefone || '').replace(/\D/g, '')
    const digitos = termo.replace(/\D/g, '')
    return nome.includes(termo) || (digitos.length > 0 && telefone.includes(digitos))
  })

  return (
    <div className="space-y-6 pb-16 md:pb-8">
      {/* Header. O botão do cabeçalho some ao rolar no celular; por isso existe
          também o botão de largura total no FIM da lista (padrão do dono). */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
            <DollarSign className="w-6 h-6 text-marca-vermelho" />
            Planejamentos de Tratamento
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Criação de propostas por procedimentos, controle de aprovação e envio
          </p>
        </div>

        {!isLeitura && (
          <Button
            data-tour="orc-novo"
            onClick={() => {
              setSelectedPacienteId(initialPacienteId)
              setCreateDialogOpen(true)
            }}
            className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white text-xs sm:text-sm h-9"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Novo Planejamento
          </Button>
        )}
      </div>

      {/* Filters and Summary */}
      <div data-tour="orc-situacao" className="flex flex-wrap items-center gap-2">
        <span className="text-xs text-slate-500 font-medium mr-2">Filtrar por:</span>
        <Button
          variant={filterStatus === 'todos' ? 'default' : 'outline'}
          size="sm"
          className="text-xs h-8"
          onClick={() => setFilterStatus('todos')}
        >
          Todos ({orcamentos.length})
        </Button>
        <Button
          variant={filterStatus === 'aberto' ? 'default' : 'outline'}
          size="sm"
          className="text-xs h-8 text-amber-700 border-amber-200"
          onClick={() => setFilterStatus('aberto')}
        >
          Abertos ({orcamentos.filter((o) => o.status === 'aberto').length})
        </Button>
        <Button
          variant={filterStatus === 'aceito' ? 'default' : 'outline'}
          size="sm"
          className="text-xs h-8 text-emerald-700 border-emerald-200"
          onClick={() => setFilterStatus('aceito')}
        >
          Aceitos ({orcamentos.filter((o) => o.status === 'aceito').length})
        </Button>
        <Button
          type="button"
          size="sm"
          variant={filterStatus === 'concluido' ? 'default' : 'outline'}
          className={
            filterStatus === 'concluido'
              ? 'text-xs h-8 bg-sky-600 hover:bg-sky-700 text-white'
              : 'text-xs h-8 text-sky-700 border-sky-200'
          }
          onClick={() => setFilterStatus('concluido')}
        >
          Concluídos ({orcamentos.filter((o) => o.status === 'concluido').length})
        </Button>
        <Button
          variant={filterStatus === 'recusado' ? 'default' : 'outline'}
          size="sm"
          className="text-xs h-8 text-red-700 border-red-200"
          onClick={() => setFilterStatus('recusado')}
        >
          Recusados ({orcamentos.filter((o) => o.status === 'recusado').length})
        </Button>
      </div>

      {/* Busca enquanto digita */}
      <Card className="border-slate-200 shadow-sm bg-white">
        <CardContent className="p-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <Input
              placeholder="Buscar paciente por nome ou telefone..."
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              className="pl-9 text-xs sm:text-sm"
            />
          </div>
        </CardContent>
      </Card>

      {/* Planejamentos List */}
      <div className="space-y-3">
        {loading ? (
          <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
            <div className="w-8 h-8 border-3 border-marca-vermelho border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-xs text-slate-500">Carregando planejamentos...</p>
          </div>
        ) : filteredOrcamentos.length === 0 ? (
          <Card className="border-dashed border-2 border-slate-200 shadow-none text-center p-8 bg-white">
            <FileText className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h3 className="font-medium text-slate-700 text-sm">Nenhum planejamento encontrado</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              Crie planejamentos de tratamento detalhados para os pacientes com procedimentos e
              valores.
            </p>
            {!isLeitura && (
              <Button
                size="sm"
                className="mt-4 bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white text-xs"
                onClick={() => setCreateDialogOpen(true)}
              >
                <Plus className="w-3.5 h-3.5 mr-1" />
                Criar Primeiro Planejamento
              </Button>
            )}
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredOrcamentos.map((orc) => {
              const pac = orc.expand?.paciente
              const itensCount = Array.isArray(orc.itens) ? orc.itens.length : 0

              return (
                <Card
                  key={orc.id}
                  data-tour="orc-card"
                  className="border-slate-200 shadow-sm hover:shadow-md transition-shadow bg-white flex flex-col justify-between"
                >
                  <CardHeader className="p-4 pb-2 border-b border-slate-100 flex flex-row items-center justify-between">
                    <div>
                      <span className="text-[11px] text-slate-400 font-medium block">
                        Emissão: {formatDateBr(orc.data)}
                      </span>
                      <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                        {pac?.nome || 'Paciente não informado'}
                      </h3>
                    </div>
                    <Badge
                      className={
                        orc.status === 'aceito'
                          ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100'
                          : orc.status === 'recusado'
                            ? 'bg-red-100 text-red-800 hover:bg-red-100'
                            : 'bg-amber-100 text-amber-800 hover:bg-amber-100'
                      }
                    >
                      {orc.status.toUpperCase()}
                    </Badge>
                  </CardHeader>

                  <CardContent className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between text-xs text-slate-600 mb-2">
                        <span>{itensCount} procedimento(s)</span>
                        <span className="font-semibold text-slate-900">
                          Total: {formatCurrency(orc.valor_total)}
                        </span>
                      </div>

                      <div className="bg-slate-50 p-2.5 rounded border border-slate-100 text-xs space-y-1">
                        {Array.isArray(orc.itens) &&
                          orc.itens.slice(0, 3).map((it, idx) => (
                            <div
                              key={idx}
                              className="flex justify-between text-[11px] text-slate-700"
                            >
                              <span className="truncate pr-2">
                                • {it.procedimento} {it.dente ? `(${rotuloDenteComFaces(it)})` : ''}
                              </span>
                              <span className="font-medium shrink-0">
                                {formatCurrency(it.valor)}
                              </span>
                            </div>
                          ))}
                        {itensCount > 3 && (
                          <span className="text-[10px] text-slate-400 italic block pt-0.5">
                            + {itensCount - 3} outro(s) item(ns)...
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-1 flex-wrap">
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs h-7 px-2"
                        onClick={() => abrirDetalhe(orc)}
                      >
                        <Eye className="w-3 h-3 mr-1" />
                        Ver Detalhes
                      </Button>

                      {!isLeitura && (
                        <Button
                          variant="outline"
                          size="sm"
                          data-card="corrigir"
                          className="text-xs h-7 px-2 text-slate-700"
                          onClick={() => setAcoesOrcamento(orc)}
                        >
                          <Pencil className="w-3 h-3 mr-1" />
                          Corrigir
                        </Button>
                      )}

                      {!isLeitura && (
                        <Button
                          data-tour="orc-pdf"
                          variant="outline"
                          size="sm"
                          className="text-xs h-7 px-2 text-marca-vermelho border-red-200 hover:bg-red-50"
                          onClick={() => handleGerarPdf(orc)}
                          disabled={gerandoPdfId === orc.id}
                        >
                          <FileDown className="w-3 h-3 mr-1" />
                          {gerandoPdfId === orc.id ? 'Gerando...' : 'PDF'}
                        </Button>
                      )}

                      {!isLeitura && pac?.telefone && (
                        <Button
                          data-tour="orc-whats"
                          variant="outline"
                          size="sm"
                          className="text-xs h-7 px-2 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                          onClick={() => handleSendViaWhatsApp(orc)}
                        >
                          <MessageCircle className="w-3 h-3 mr-1" />
                          Enviar WhatsApp
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )
            })}
          </div>
        )}

        {/* Ação de adicionar também no FIM da lista, largura total. */}
        {!loading && filteredOrcamentos.length > 0 && !isLeitura && (
          <Button
            variant="outline"
            className="w-full border-dashed border-slate-300 text-slate-600 hover:text-marca-vermelho hover:border-marca-vermelho text-xs h-10"
            onClick={() => {
              setSelectedPacienteId(initialPacienteId || '')
              setCreateDialogOpen(true)
            }}
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Novo Planejamento
          </Button>
        )}
      </div>

      {/* Create Dialog */}
      <Dialog
        open={createDialogOpen}
        onOpenChange={(o) => {
          // Aviso de procedimento fora do catálogo aberto por cima: o clique
          // em "Voltar" não pode fechar o planejamento com o que foi digitado.
          if (!o && avisoAberto) return
          setCreateDialogOpen(o)
        }}
      >
        <DialogContent
          className="sm:max-w-2xl max-h-[90vh] overflow-y-auto"
          onInteractOutside={(e) => {
            if (avisoAberto) e.preventDefault()
          }}
          onEscapeKeyDown={(e) => {
            if (avisoAberto) e.preventDefault()
          }}
        >
          <DialogHeader>
            <DialogTitle>Novo Planejamento de Tratamento</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveOrcamento} className="space-y-4 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <Label className="text-xs">Paciente *</Label>
                <div className="mt-1">
                  <SeletorPaciente
                    value={selectedPacienteId}
                    onChange={setSelectedPacienteId}
                    onErro={(title, description) =>
                      toast({ title, description, variant: 'destructive' })
                    }
                  />
                </div>
              </div>

              <div>
                <Label className="text-xs">Data de Emissão *</Label>
                <Input
                  type="date"
                  required
                  value={dataOrcamento}
                  onChange={(e) => setDataOrcamento(e.target.value)}
                  className="mt-1 text-xs sm:text-sm"
                />
              </div>
            </div>

            {/* Itens: o mesmo editor da edição — catálogo é o caminho
                principal e item digitado à mão avisa antes de salvar. */}
            <div className="pt-2">
              <ItensPlanejamentoEditor
                itens={itens}
                onChange={setItens}
                procedimentos={procedimentos}
                descontoTipo={descontoTipo}
                descontoValor={descontoValor}
                condicaoRecebimento={condicaoRecebimento}
                totalGeral={totalGeral}
                onDescontoTipo={setDescontoTipo}
                onDescontoValor={setDescontoValor}
                onCondicaoRecebimento={setCondicaoRecebimento}
                onTotalGeral={setTotalGeral}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Validade (dias)</Label>
                <Input
                  type="number"
                  min="1"
                  value={validadeDias}
                  onChange={(e) => setValidadeDias(Number(e.target.value))}
                  className="mt-1 text-xs sm:text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <CampoComIA
                  label="Observações / Condições de Pagamento"
                  contexto="observações e condições de pagamento de um planejamento de tratamento odontológico"
                  rows={2}
                  value={observacoes}
                  onChange={setObservacoes}
                  placeholder="Ex.: Parcelamento em até 6x no cartão de crédito sem juros..."
                  onErro={(title, description) =>
                    toast({ title, description, variant: 'destructive' })
                  }
                />
              </div>
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateDialogOpen(false)}
                disabled={saving}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
                disabled={saving}
              >
                {saving ? 'Criando...' : 'Salvar Planejamento'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View / Manage Status Dialog */}
      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        {activeOrcamento && (
          <DialogContent className="sm:max-w-lg max-h-[92vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center justify-between pr-4">
                <DialogTitle>Planejamento de Tratamento</DialogTitle>
                <Badge
                  className={
                    activeOrcamento.status === 'aceito'
                      ? 'bg-emerald-100 text-emerald-800'
                      : activeOrcamento.status === 'recusado'
                        ? 'bg-red-100 text-red-800'
                        : 'bg-amber-100 text-amber-800'
                  }
                >
                  {activeOrcamento.status.toUpperCase()}
                </Badge>
              </div>
            </DialogHeader>

            <div className="space-y-4 py-2">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 text-xs space-y-1">
                <p>
                  <strong>Paciente:</strong> {activeOrcamento.expand?.paciente?.nome || '—'}
                </p>
                <p>
                  <strong>Telefone:</strong>{' '}
                  {formatPhone(activeOrcamento.expand?.paciente?.telefone)}
                </p>
                <p>
                  <strong>Data de Emissão:</strong> {formatDateBr(activeOrcamento.data)}
                </p>
                <p>
                  <strong>Validade:</strong> {activeOrcamento.validade_dias || 30} dias
                </p>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase text-slate-500 mb-2">
                  Procedimentos Inclusos
                </h4>
                <div className="border border-slate-200 rounded-lg divide-y divide-slate-100 max-h-48 overflow-y-auto">
                  {Array.isArray(activeOrcamento.itens) &&
                    activeOrcamento.itens.map((it, idx) => (
                      <div key={idx} className="p-2.5 flex items-center justify-between text-xs">
                        <div>
                          <p className="font-medium text-slate-800">{it.procedimento}</p>
                          {it.dente && (
                            <span className="text-[11px] text-slate-400">
                              Dente/Região: {rotuloDenteComFaces(it)}
                            </span>
                          )}
                        </div>
                        <span className="font-bold text-slate-700">{formatCurrency(it.valor)}</span>
                      </div>
                    ))}
                </div>
              </div>

              {/* Desconto, condição e TOTAL GERAL gravados (mig 0104). */}
              <ResumoTotalPlanejamento orc={activeOrcamento} />

              {activeOrcamento.observacoes && (
                <div className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded border border-slate-200">
                  <strong>Observações:</strong> {activeOrcamento.observacoes}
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
                    onClick={() => activeOrcamento && aceitarComPagamento(activeOrcamento.id)}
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

                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant={activeOrcamento.status === 'aberto' ? 'default' : 'outline'}
                      className="text-xs"
                      onClick={() => handleUpdateStatus(activeOrcamento.id, 'aberto')}
                    >
                      <Clock className="w-3.5 h-3.5 mr-1" />
                      Aberto
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={activeOrcamento.status === 'aceito' ? 'default' : 'outline'}
                      className={
                        activeOrcamento.status === 'aceito'
                          ? 'text-xs bg-emerald-600 hover:bg-emerald-700 text-white'
                          : 'text-xs border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                      }
                      onClick={() => handleUpdateStatus(activeOrcamento.id, 'aceito')}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                      Aceito
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={activeOrcamento.status === 'concluido' ? 'default' : 'outline'}
                      className={
                        activeOrcamento.status === 'concluido'
                          ? 'text-xs bg-sky-600 hover:bg-sky-700 text-white'
                          : 'text-xs border-sky-300 text-sky-700 hover:bg-sky-50'
                      }
                      onClick={() => handleUpdateStatus(activeOrcamento.id, 'concluido')}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                      Concluído
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant={activeOrcamento.status === 'recusado' ? 'default' : 'outline'}
                      className="text-xs text-red-600 border-red-200 hover:bg-red-50"
                      onClick={() => handleUpdateStatus(activeOrcamento.id, 'recusado')}
                    >
                      <XCircle className="w-3.5 h-3.5 mr-1" />
                      Recusado
                    </Button>
                  </div>

                  {/* CORRIGIR (11/12): editar, cancelar aceite e excluir. */}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    data-acao="corrigir"
                    className="w-full text-xs text-slate-700"
                    onClick={() => {
                      setViewDialogOpen(false)
                      setAcoesOrcamento(activeOrcamento)
                    }}
                  >
                    <Pencil className="w-3.5 h-3.5 mr-1" />
                    Corrigir planejamento (editar, cancelar aceite, excluir)
                  </Button>

                  {activeOrcamento.aceito_em && (
                    <p className="text-[11px] text-slate-500">
                      Aceito em {formatDateBr(activeOrcamento.aceito_em)}
                      {activeOrcamento.expand?.aceito_por?.name
                        ? ` por ${activeOrcamento.expand.aceito_por.name}`
                        : ''}
                    </p>
                  )}
                  {activeOrcamento.status === 'concluido' && activeOrcamento.concluido_em && (
                    <p className="text-[11px] text-slate-500">
                      Concluído em {formatDateBr(activeOrcamento.concluido_em)}
                    </p>
                  )}
                </div>
              )}

              <AssinaturaView
                imagem={activeOrcamento.assinatura_imagem}
                data={activeOrcamento.assinatura_data}
                nomePaciente={activeOrcamento.assinatura_paciente}
                nomeRegistradoPor={activeOrcamento.expand?.assinatura_por?.name}
              />
            </div>

            <DialogFooter className="gap-2 flex-wrap">
              {podeLancar && activeOrcamento.status === 'aceito' && (
                <div className="flex flex-col items-center gap-1">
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
              <Button type="button" variant="outline" onClick={() => setViewDialogOpen(false)}>
                Fechar
              </Button>
              {!isLeitura && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleGerarPdf(activeOrcamento)}
                  disabled={gerandoPdfId === activeOrcamento.id}
                >
                  <FileDown className="w-4 h-4 mr-1.5" />
                  {gerandoPdfId === activeOrcamento.id ? 'Gerando...' : 'Baixar PDF'}
                </Button>
              )}
              {!isLeitura && activeOrcamento.expand?.paciente?.telefone && (
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => handleSendViaWhatsApp(activeOrcamento)}
                >
                  <MessageCircle className="w-4 h-4 mr-1.5" />
                  Enviar via WhatsApp
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>

      {activeOrcamento && (
        <GerarReceitaPlanejamentoDialog
          open={gerarReceitaAberto}
          onOpenChange={setGerarReceitaAberto}
          orcamento={activeOrcamento}
          onSalvo={() => {
            setGerarReceitaAberto(false)
            toast({ title: 'Recebimento lançado no contas a receber' })
          }}
        />
      )}

      {/* Corrigir um planejamento direto da lista (11/12) */}
      <PlanejamentoEditarDialog
        open={Boolean(editarOrcamento)}
        onOpenChange={(o) => {
          if (!o) setEditarOrcamento(null)
        }}
        orcamento={editarOrcamento}
        onSalvo={() => {
          toast({ title: 'Planejamento atualizado' })
          setEditarOrcamento(null)
          loadData()
        }}
        onErro={(title, description) => toast({ title, description, variant: 'destructive' })}
      />
      <PlanejamentoAcoesDialog
        open={Boolean(acoesOrcamento)}
        onOpenChange={(o) => {
          if (!o) setAcoesOrcamento(null)
        }}
        orcamento={acoesOrcamento}
        onAbrirEdicao={() => {
          setEditarOrcamento(acoesOrcamento)
          setAcoesOrcamento(null)
        }}
        onMudou={(novo) => {
          if (novo) {
            toast({ title: 'Aceite cancelado', description: 'O planejamento voltou para ABERTO.' })
          } else {
            toast({ title: 'Planejamento excluído' })
          }
          setAcoesOrcamento(null)
          loadData()
        }}
        onErro={(title, description) => toast({ title, description, variant: 'destructive' })}
      />

      {/* Diálogo de assinatura do paciente — aberto antes do aceite ser gravado */}
      <DialogAssinatura
        open={Boolean(assinaturaPendente)}
        onOpenChange={(o) => {
          if (!o) setAssinaturaPendente(null)
        }}
        tituloDocumento="Planejamento de Tratamento"
        pacienteNome={assinaturaPendente?.expand?.paciente?.nome || ''}
        salvando={assinaturaSalvando}
        onConfirmar={(imagem) =>
          assinaturaPendente && confirmarAceiteComAssinatura(assinaturaPendente.id, imagem)
        }
        textoPular="Aceitar sem assinatura"
        onPular={async () => {
          const id = assinaturaPendente?.id
          setAssinaturaPendente(null)
          if (!id) return
          try {
            const atualizado: Orcamento = await orcamentosService.updateStatus(
              id,
              'aceito',
              user?.id,
            )
            toast({ title: 'Planejamento aceito', description: 'Sem assinatura do paciente.' })
            loadData()
            if (activeOrcamento && activeOrcamento.id === id) setActiveOrcamento(atualizado)
          } catch (err: any) {
            toast({
              title: 'Erro ao aceitar',
              description: err?.message || 'Tente novamente.',
              variant: 'destructive',
            })
          }
        }}
      />

      {avisoTextoLivre}

      <TourGuiado
        tela="orcamentos"
        rotulo="dos planejamentos"
        pronto={!loading}
        passos={PASSOS_ORCAMENTOS}
      />
    </div>
  )
}
