import React, { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  pacientesService,
  consultasService,
  prontuariosService,
  orcamentosService,
  anamnesesService,
} from '@/services/clinica'
import { Paciente, Consulta, Prontuario, Orcamento, Anamnese } from '@/types'
import { formatDateBr, formatCurrency, formatPhone } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  FileText,
  User,
  Calendar,
  Clock,
  Plus,
  ShieldAlert,
  ArrowLeft,
  Phone,
  Mail,
  MapPin,
  Sparkles,
  Stethoscope,
  DollarSign,
  AlertCircle,
  Compass,
  Eye,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { montarEnderecoTexto, enderecoDeRegistro } from '@/lib/endereco'
import { textoPreferenciaHorario, textoOrigem } from '@/lib/pacienteCampos'
import { DialogPaciente } from '@/components/pacientes/DialogPaciente'
import { UserCog } from 'lucide-react'
import { PacienteAvatar } from '@/components/PacienteAvatar'
import { aniversarioDePaciente, textoAniversario } from '@/lib/aniversario'
import { AnamneseTab } from '@/components/anamnese/AnamneseTab'
import { ReceitasTab } from '@/components/receitas/ReceitasTab'
import { OdontogramaInterativo } from '@/components/odontograma/OdontogramaInterativo'
import { AnexosTab, AnexosTabHandle } from '@/components/prontuario/AnexosTab'
import { ProntuarioFinanceiroTab, FinanceiroTabHandle } from '@/components/prontuario/FinanceiroTab'
import { AnamneseTabHandle } from '@/components/anamnese/AnamneseTab'
import { ExamesTab, ExamesTabHandle } from '@/components/exames/ExamesTab'
import { pedidosExameService } from '@/services/pedidosExame'
import { construirHistoricoDentes } from '@/lib/odontogramaHistorico'
import { DitadorProntuario } from '@/components/prontuario/DitadorProntuario'
import { BotaoDitar } from '@/components/voz/BotaoDitar'
import { DocumentosTab } from '@/components/documentos/DocumentosTab'
import { CondicaoDente, FaceDente } from '@/lib/odontograma'
import { nomesTiposAtendimento } from '@/lib/tiposConsulta'
import { Receita, OdontogramaRegistro, DocumentoEmitido } from '@/types'
import { receitasService, odontogramaService, documentosEmitidosService } from '@/services/clinica'
import { TourGuiado, PassoTour } from '@/components/tour/TourGuiado'
import {
  OdontogramaDialog,
  BotaoOdontograma,
  ListaProcedimentos,
} from '@/components/odontograma/OdontogramaDialog'
import { PlanejamentoDetalheDialog } from '@/components/orcamentos/PlanejamentoDetalheDialog'
import { PlanejamentoNovoDialog } from '@/components/orcamentos/PlanejamentoNovoDialog'
import { BarraAcaoAba } from '@/components/prontuario/BarraAcaoAba'
import { DocumentosTabHandle } from '@/components/documentos/DocumentosTab'
import { ReceitasTabHandle } from '@/components/receitas/ReceitasTab'
import { usePodeLancarFinanceiro } from '@/hooks/usePodeLancarFinanceiro'
import { MenuAcoesRegistro } from '@/components/prontuario/MenuAcoesRegistro'
import { DialogConfirmarExclusao } from '@/components/prontuario/DialogConfirmarExclusao'

/**
 * Passos do tour do Prontuário (texto final do dono, 11/12/2026).
 * A conta `leitura` vê os 6 passos: aqui ela lê tudo, só não registra.
 */
const PASSOS_PRONTUARIO: PassoTour[] = [
  { alvo: 'pr-cabecalho', texto: 'Confira o nome antes de registrar. Prontuário é documento.' },
  {
    alvo: 'pr-tab-evolucao',
    texto: 'O que foi feito no atendimento. É o registro que o CRO cobra.',
  },
  { alvo: 'pr-tab-odontograma', texto: 'Estado de cada dente. Também marca dentes em exames.' },
  { alvo: 'pr-tab-orcamentos', texto: 'O orçamento do tratamento, com procedimentos e valores.' },
  {
    alvo: 'pr-tab-exames',
    texto: 'Pedido de radiografia: marca dentes e o paciente recebe o link no WhatsApp.',
  },
  { alvo: 'pr-tab-receitas', texto: 'Receita com a assinatura da dentista.' },
]

export const ProntuarioPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { isAdmin, isLeitura, user } = useAuth()
  // Flag "Pode lançar no financeiro": admin sempre pode; recepção depende dela.
  // Sem a flag, o botão "Novo Recebimento" nem aparece na barra (só consulta).
  const podeLancarFinanceiro = usePodeLancarFinanceiro()
  const { toast } = useToast()

  const [paciente, setPaciente] = useState<Paciente | null>(null)
  const [prontuarios, setProntuarios] = useState<Prontuario[]>([])
  const [consultas, setConsultas] = useState<Consulta[]>([])
  const [orcamentos, setOrcamentos] = useState<Orcamento[]>([])
  const [anamneses, setAnamneses] = useState<Anamnese[]>([])
  const [receitas, setReceitas] = useState<Receita[]>([])
  const [odontograma, setOdontograma] = useState<OdontogramaRegistro[]>([])
  // Um odontograma por planejamento — cada tratamento tem o seu mapa.
  const [odontogramaPorPlanejamento, setOdontogramaPorPlanejamento] = useState<
    Record<string, OdontogramaRegistro[]>
  >({})
  const [documentos, setDocumentos] = useState<DocumentoEmitido[]>([])
  /** Quantos pedidos de exame o paciente tem — o rótulo da aba mostra o número */
  const [totalExames, setTotalExames] = useState<number>(0)
  const [loading, setLoading] = useState<boolean>(true)

  // Evolução Clínica — cancelamento (admin) com confirmação e rastro (mig 0098)
  const [evolucaoParaCancelar, setEvolucaoParaCancelar] = useState<Prontuario | null>(null)
  const [cancelandoEvolucao, setCancelandoEvolucao] = useState<boolean>(false)

  // Guarda o id em carregamento: se a pessoa trocar rápido de paciente, a resposta
  // atrasada da 2ª onda da ficha anterior é descartada (nunca sobrescreve a nova).
  const idAtualRef = React.useRef(id)

  // Dados do paciente — o MESMO formulário compartilhado da tela Pacientes e da
  // Agenda (botão "Dados do paciente" no diálogo da consulta). Abre pelo botão
  // no cabeçalho do prontuário: a recepção corrige telefone/endereço no lugar,
  // sem voltar para a lista de pacientes (pedido da usuária).
  const [dadosPacienteOpen, setDadosPacienteOpen] = useState<boolean>(false)

  // Aba Planejamentos: abrir o planejamento e o odontograma AQUI, sem sair da
  // ficha do paciente (antes navegava para /orcamentos e a pessoa se perdia lá).
  const [planejamentoAberto, setPlanejamentoAberto] = useState<Orcamento | null>(null)
  const [odontogramaDe, setOdontogramaDe] = useState<Orcamento | null>(null)
  /**
   * BARRA DE AÇÃO FIXA POR ABA (item 6, 11/12/2026)
   * ------------------------------------------------
   * A aba tem 10 seções e a pessoa parava no fim da lista de planejamentos
   * (5.465 px de rolagem no relatório do dono) sem achar "Novo Planejamento".
   * Antes tentamos deixar o cabeçalho da PÁGINA sticky e não funcionou: no
   * desktop quem rola é o <main>, e no celular é a janela — um sticky preso ao
   * contêiner errado desliza para fora da tela.
   *
   * A solução: uma barra curta (40 px) presa no TOPO, acima até das abas,
   * que fica visível em qualquer ponto da rolagem e mostra o nome da ABA e a
   * ação principal dela. A aba passa a ser controlada (`aba`), porque a barra
   * precisa saber onde a pessoa está.
   */
  const [aba, setAba] = useState<string>('prontuario')
  const [novoPlanejamentoOpen, setNovoPlanejamentoOpen] = useState<boolean>(false)
  // Um botão por seção (pedido da usuária, 11/12/2026): a ação "novo" de cada
  // aba mora na barra fixa, ao lado do label; as abas expõem abrirNovo por ref.
  const receitasRef = React.useRef<ReceitasTabHandle | null>(null)
  const documentosRef = React.useRef<DocumentosTabHandle | null>(null)
  const anamneseRef = React.useRef<AnamneseTabHandle | null>(null)
  const examesRef = React.useRef<ExamesTabHandle | null>(null)
  const anexosRef = React.useRef<AnexosTabHandle | null>(null)
  const financeiroRef = React.useRef<FinanceiroTabHandle | null>(null)

  /** Histórico por dente (FDI) a partir do que já existe: evoluções com dente
      + itens de planejamento. Calculado em memória, sem consulta extra. */
  const eventosPorDente = React.useMemo(
    () => construirHistoricoDentes(prontuarios, orcamentos),
    [prontuarios, orcamentos],
  )

  // New Prontuário Dialog (Admin only)
  const [dialogOpen, setDialogOpen] = useState<boolean>(false)
  const [dataRegistro, setDataRegistro] = useState<string>(new Date().toISOString().split('T')[0])
  const [procedimentos, setProcedimentos] = useState<string>('')
  const [anotacoes, setAnotacoes] = useState<string>('')
  const [denteRegiao, setDenteRegiao] = useState<string>('')
  const [retornoDias, setRetornoDias] = useState<string>('')
  const [textoDitado, setTextoDitado] = useState<string>('')
  const [saving, setSaving] = useState<boolean>(false)

  /** Data de retorno calculada a partir da data do atendimento + dias informados */
  const retornoCalculado = React.useMemo(() => {
    const dias = Number(retornoDias)
    if (!retornoDias || isNaN(dias) || dias <= 0) return ''
    const base = new Date(`${dataRegistro}T12:00:00`)
    if (isNaN(base.getTime())) return ''
    base.setDate(base.getDate() + dias)
    return base.toISOString().split('T')[0]
  }, [retornoDias, dataRegistro])

  const loadData = async () => {
    if (!id) return
    idAtualRef.current = id
    // Carregamento em DUAS ONDAS (só desempenho — o resultado na tela é o mesmo):
    // a 1ª onda traz o que a primeira tela mostra (cabeçalho do paciente +
    // abas Prontuário/Histórico e Consultas), então a ficha abre sem esperar as
    // 6 listas das demais abas. Elas continuam chegando em segundo plano, na
    // mesma ordem, e preenchem as abas/badges como antes.
    setLoading(true)
    try {
      const [pac, prontList, consList] = await Promise.all([
        pacientesService.getById(id),
        prontuariosService.getByPaciente(id),
        consultasService.getByPaciente(id),
      ])
      setPaciente(pac)
      setProntuarios(prontList)
      setConsultas(consList)
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar prontuário',
        description: err.message,
        variant: 'destructive',
      })
      setLoading(false)
      return
    }
    setLoading(false)

    const idCarregado = id
    try {
      const [orcList, anmList, recList, odoList, docList, examesList] = await Promise.all([
        orcamentosService.getByPaciente(idCarregado),
        anamnesesService.getByPaciente(idCarregado),
        receitasService.getByPaciente(idCarregado),
        odontogramaService.getByPaciente(idCarregado),
        documentosEmitidosService.getByPaciente(idCarregado),
        pedidosExameService.listar(idCarregado),
      ])
      // A pessoa já abriu outro paciente? Descarta esta resposta atrasada.
      if (idCarregado !== idAtualRef.current) return
      setOrcamentos(orcList)
      setAnamneses(anmList)
      setReceitas(recList)
      setOdontograma(odoList)
      const porPlanejamento: Record<string, OdontogramaRegistro[]> = {}
      for (const registro of odoList) {
        const chave = (registro.orcamento as string) || ''
        if (!chave) continue
        porPlanejamento[chave] = [...(porPlanejamento[chave] || []), registro]
      }
      setOdontogramaPorPlanejamento(porPlanejamento)
      setDocumentos(docList)
      setTotalExames(Array.isArray(examesList) ? examesList.length : 0)
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar prontuário',
        description: err.message,
        variant: 'destructive',
      })
    }
  }

  useEffect(() => {
    loadData()
  }, [id])

  const handleCancelarEvolucao = async () => {
    if (!evolucaoParaCancelar) return
    setCancelandoEvolucao(true)
    try {
      await prontuariosService.cancelar(evolucaoParaCancelar.id)
      setEvolucaoParaCancelar(null)
      loadData()
      toast({ title: 'Evolução cancelada — o registro segue no histórico com o rastro.' })
    } catch (err: any) {
      toast({
        title: 'Erro ao cancelar evolução',
        description: err.message,
        variant: 'destructive',
      })
    } finally {
      setCancelandoEvolucao(false)
    }
  }

  const handleAddProntuario = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isAdmin) {
      toast({
        title: 'Acesso Restrito',
        description: 'Apenas o dentista / administrador pode registrar anotações de prontuário.',
        variant: 'destructive',
      })
      return
    }
    if (!procedimentos.trim()) {
      toast({
        title: 'Procedimento obrigatório',
        description: 'Descreva os procedimentos realizados.',
        variant: 'destructive',
      })
      return
    }

    setSaving(true)
    try {
      await prontuariosService.create({
        paciente: id!,
        data: dataRegistro,
        procedimentos: procedimentos.trim(),
        anotacoes: anotacoes.trim(),
        dente_regiao: denteRegiao.trim(),
        retorno_dias: retornoDias ? Number(retornoDias) : undefined,
        retorno_data: retornoCalculado || undefined,
      })

      toast({ title: 'Anotação clínica registrada com sucesso no prontuário!' })
      setDialogOpen(false)
      setProcedimentos('')
      setAnotacoes('')
      setDenteRegiao('')
      setRetornoDias('')
      setTextoDitado('')
      loadData()
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar prontuário',
        description: err.message,
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
        <div className="w-8 h-8 border-3 border-marca-vermelho border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        <p className="text-xs text-slate-500">Carregando prontuário do paciente...</p>
      </div>
    )
  }

  if (!paciente) {
    return (
      <div className="p-8 text-center bg-white rounded-xl border border-slate-200">
        <p className="text-slate-600">Paciente não encontrado.</p>
        <Button onClick={() => navigate('/pacientes')} className="mt-4" variant="outline">
          Voltar para Pacientes
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-16 md:pb-8">
      {/* Back and Header */}
      <div
        data-tour="pr-cabecalho"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-200"
      >
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate('/pacientes')}
            className="h-8 w-8 text-slate-500 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" />
          </Button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-6 h-6 text-marca-vermelho" />
              Prontuário Odontológico
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">{paciente.nome}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isLeitura && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate(`/novo-agendamento?pacienteId=${paciente.id}`)}
              className="text-xs h-9"
            >
              <Calendar className="w-3.5 h-3.5 mr-1" />
              Nova Consulta
            </Button>
          )}

          {/* Dados do paciente — o mesmo formulário da tela Pacientes e da
              Agenda; a recepção também pode editar (permissão é da tela). */}
          {!isLeitura && (
            <Button
              variant="outline"
              size="sm"
              className="text-xs h-9"
              onClick={() => setDadosPacienteOpen(true)}
            >
              <UserCog className="w-3.5 h-3.5 mr-1" />
              Dados do paciente
            </Button>
          )}

          {!isAdmin && (
            <Badge variant="outline" className="text-[11px] text-slate-500 border-slate-300">
              {isLeitura ? 'Modo somente leitura' : 'Modo Visualização (Recepção)'}
            </Badge>
          )}
        </div>
      </div>

      {/* Patient Summary Card */}
      <Card className="border-slate-200 shadow-sm bg-white">
        <CardContent className="p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-3 min-w-0">
            <PacienteAvatar
              paciente={paciente}
              className="w-14 h-14 sm:w-16 sm:h-16"
              textClassName="text-lg"
            />
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                Paciente
              </p>
              <h2 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
                {paciente.nome}
              </h2>
              {(() => {
                const aniv = aniversarioDePaciente(paciente.data_nascimento)
                if (!aniv || aniv.ehHoje) return null
                return (
                  <Badge
                    variant="outline"
                    className="mt-1 text-[10px] text-pink-700 border-pink-200 bg-pink-50"
                  >
                    🎂 {textoAniversario(aniv.diasAte, paciente.data_nascimento)}
                  </Badge>
                )
              })()}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
            {textoPreferenciaHorario(paciente) && (
              <div className="flex items-start gap-2 text-slate-700">
                <Clock className="w-3.5 h-3.5 mt-0.5 text-marca-vermelho shrink-0" />
                <span>
                  <span className="font-semibold text-slate-500">Prefere:</span>{' '}
                  {textoPreferenciaHorario(paciente)}
                </span>
              </div>
            )}
            {textoOrigem(paciente) && (
              <div className="flex items-start gap-2 text-slate-700">
                <Compass className="w-3.5 h-3.5 mt-0.5 text-slate-400 shrink-0" />
                <span>
                  <span className="font-semibold text-slate-500">Como chegou:</span>{' '}
                  {textoOrigem(paciente)}
                </span>
              </div>
            )}
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3 text-sm">
            <div className="flex items-start gap-2 min-w-0">
              <Phone className="w-4 h-4 mt-0.5 text-marca-vermelho shrink-0" />
              <div className="min-w-0">
                <dt className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                  Telefone / WhatsApp
                </dt>
                <dd className="font-medium text-slate-800 break-words">
                  {formatPhone(paciente.telefone)}
                </dd>
              </div>
            </div>

            {paciente.email && (
              <div className="flex items-start gap-2 min-w-0">
                <Mail className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" />
                <div className="min-w-0">
                  <dt className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                    E-mail
                  </dt>
                  <dd className="font-medium text-slate-800 break-all">{paciente.email}</dd>
                </div>
              </div>
            )}

            {paciente.data_nascimento && (
              <div className="flex items-start gap-2 min-w-0">
                <Calendar className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" />
                <div className="min-w-0">
                  <dt className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                    Data de nascimento
                  </dt>
                  <dd className="font-medium text-slate-800">
                    {formatDateBr(paciente.data_nascimento)}
                  </dd>
                </div>
              </div>
            )}

            {paciente.cpf && (
              <div className="flex items-start gap-2 min-w-0">
                <FileText className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" />
                <div className="min-w-0">
                  <dt className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                    CPF
                  </dt>
                  <dd className="font-medium text-slate-800">{paciente.cpf}</dd>
                </div>
              </div>
            )}

            {montarEnderecoTexto(enderecoDeRegistro(paciente)) && (
              <div className="flex items-start gap-2 min-w-0 sm:col-span-2 lg:col-span-4">
                <MapPin className="w-4 h-4 mt-0.5 text-slate-400 shrink-0" />
                <div className="min-w-0">
                  <dt className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
                    Endereço
                  </dt>
                  <dd className="font-medium text-slate-800 break-words">
                    {montarEnderecoTexto(enderecoDeRegistro(paciente))}
                  </dd>
                </div>
              </div>
            )}
          </dl>

          {paciente.observacoes && (
            <div className="flex items-start gap-2 rounded-md border-l-4 border-amber-400 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <AlertCircle className="w-4 h-4 mt-px text-amber-600 shrink-0" />
              <p className="min-w-0">
                <span className="font-semibold text-amber-950">
                  Observações Clínicas e Alertas:{' '}
                </span>
                <span className="break-words">{paciente.observacoes}</span>
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tabs: Prontuário Clínico vs Histórico de Consultas vs Planejamentos */}
      <Tabs value={aba} onValueChange={setAba} className="w-full">
        <BarraAcaoAba
          aba={aba}
          totalPlanejamentos={orcamentos.length}
          podeCriarPlanejamento={!isLeitura}
          onNovoPlanejamento={() => setNovoPlanejamentoOpen(true)}
          onNovaEvolucao={isAdmin ? () => setDialogOpen(true) : undefined}
          onNovaReceita={isAdmin ? () => receitasRef.current?.abrirNovo() : undefined}
          onNovoDocumento={isAdmin ? () => documentosRef.current?.abrirNovo() : undefined}
          onNovaAnamnese={isAdmin ? () => anamneseRef.current?.abrirNovo() : undefined}
          onNovoExame={isAdmin ? () => examesRef.current?.abrirNovo() : undefined}
          onNovoRecebimento={
            podeLancarFinanceiro ? () => financeiroRef.current?.abrirNovo() : undefined
          }
          onAnexarArquivo={isAdmin ? () => anexosRef.current?.abrirNovo() : undefined}
        />
        <TabsList className="bg-white border border-slate-200 p-1 flex w-full flex-wrap h-auto justify-start gap-y-1">
          <TabsTrigger
            value="prontuario"
            data-tour="pr-tab-evolucao"
            className="text-xs sm:text-sm"
          >
            Evolução Clínica ({prontuarios.length})
          </TabsTrigger>
          <TabsTrigger
            value="odontograma"
            data-tour="pr-tab-odontograma"
            className="text-xs sm:text-sm"
          >
            Odontograma
          </TabsTrigger>
          <TabsTrigger value="consultas" className="text-xs sm:text-sm">
            Histórico de Consultas ({consultas.length})
          </TabsTrigger>
          <TabsTrigger
            value="orcamentos"
            data-tour="pr-tab-orcamentos"
            className="text-xs sm:text-sm"
          >
            Planejamentos de Tratamento ({orcamentos.length})
          </TabsTrigger>
          <TabsTrigger value="anamnese" className="text-xs sm:text-sm">
            Anamnese ({anamneses.length})
          </TabsTrigger>
          <TabsTrigger value="receitas" data-tour="pr-tab-receitas" className="text-xs sm:text-sm">
            Receitas ({receitas.length})
          </TabsTrigger>
          <TabsTrigger value="exames" data-tour="pr-tab-exames" className="text-xs sm:text-sm">
            Exames ({totalExames})
          </TabsTrigger>
          <TabsTrigger value="documentos" className="text-xs sm:text-sm">
            Documentos ({documentos.length})
          </TabsTrigger>
          <TabsTrigger value="financeiro" className="text-xs sm:text-sm">
            Financeiro
          </TabsTrigger>
          <TabsTrigger value="anexos" className="text-xs sm:text-sm">
            Anexos
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Prontuário Clínico */}
        <TabsContent value="prontuario" className="space-y-4 pt-2">
          {!isAdmin && (
            <Alert className="bg-slate-50 border-slate-200 text-slate-700 py-2.5">
              <ShieldAlert className="h-4 w-4 text-slate-500" />
              <AlertDescription className="text-xs">
                {isLeitura
                  ? 'Perfil somente leitura: o prontuário abre para consulta, sem registrar nem alterar nada.'
                  : 'Por política da clínica Odontomari, o registro de prontuário, evolução e condutas clínicas é de acesso exclusivo do dentista (administrador).'}
              </AlertDescription>
            </Alert>
          )}

          {prontuarios.length === 0 ? (
            <Card className="border-dashed border-2 border-slate-200 shadow-none text-center p-8 bg-white">
              <Stethoscope className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <h3 className="font-medium text-slate-700 text-sm">
                Nenhum registro clínico no prontuário
              </h3>
              <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                {isAdmin
                  ? 'Adicione a primeira evolução clínica, anotações de procedimentos ou tratamentos executados.'
                  : 'Nenhuma anotação registrada pelo dentista até o momento.'}
              </p>
            </Card>
          ) : (
            <div className="space-y-3">
              {prontuarios.map((item) => (
                <Card key={item.id} className="border-slate-200 shadow-sm bg-white">
                  <CardHeader className="p-4 pb-2 border-b border-slate-100 flex flex-row items-center justify-between">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge className="bg-marca-vermelho-claro text-marca-vermelho-escuro hover:bg-marca-vermelho-claro text-xs">
                        {formatDateBr(item.data)}
                      </Badge>
                      {item.dente_regiao && (
                        <Badge variant="outline" className="text-xs font-mono">
                          Região/Dente: {item.dente_regiao}
                        </Badge>
                      )}
                      {item.cancelada_em && (
                        <Badge className="bg-slate-200 text-slate-600 hover:bg-slate-200 text-xs">
                          Cancelada
                        </Badge>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-400 font-medium">
                      Registro do Dentista
                    </span>
                  </CardHeader>
                  <CardContent className="p-4 space-y-3">
                    <div>
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-1">
                        Procedimentos Realizados
                      </h4>
                      <p
                        className={`text-sm font-medium text-slate-900 whitespace-pre-wrap ${
                          item.cancelada_em ? 'line-through decoration-slate-400' : ''
                        }`}
                      >
                        {item.procedimentos}
                      </p>
                    </div>

                    {item.anotacoes && (
                      <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                        <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                          Anotações Clínicas / Conduta
                        </h4>
                        <p className="text-xs text-slate-700 whitespace-pre-wrap">
                          {item.anotacoes}
                        </p>
                      </div>
                    )}

                    {item.cancelada_em && (
                      <p className="text-[11px] text-slate-500">
                        Cancelada
                        {item.expand?.cancelada_por?.name
                          ? ` por ${item.expand.cancelada_por.name}`
                          : ''}{' '}
                        em {formatDateBr(item.cancelada_em)}
                      </p>
                    )}
                  </CardContent>
                  {isAdmin && !item.cancelada_em && (
                    <div className="px-4 pb-3 flex justify-end">
                      <MenuAcoesRegistro
                        rotuloExcluir="Cancelar evolução"
                        onExcluir={() => setEvolucaoParaCancelar(item)}
                      />
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Evolução — confirmação de cancelamento com texto de rastro */}
        <DialogConfirmarExclusao
          open={Boolean(evolucaoParaCancelar)}
          nomeRegistro={
            evolucaoParaCancelar
              ? `evolução de ${formatDateBr(evolucaoParaCancelar.data)}`
              : undefined
          }
          rotuloAcao="Cancelar evolução"
          descricaoRastro="A evolução é cancelada e fica riscada no histórico, com o registro de quem cancelou e quando — o conteúdo não é apagado."
          carregando={cancelandoEvolucao}
          onConfirmar={handleCancelarEvolucao}
          onCancelar={() => setEvolucaoParaCancelar(null)}
        />

        {/* Tab: Odontograma — SÓ-LEITURA (análise da boca). Dentes coloridos
            pelo que foi feito/planejado; tocar num dente mostra só o detalhe
            dele. Registrar/planejar continua no diálogo "Novo Planejamento"
            (OdontogramaPlanejamento) e na tela própria do odontograma. */}
        <TabsContent value="odontograma" className="pt-2">
          <Card className="border-slate-200 shadow-sm bg-white">
            <CardHeader className="p-4 pb-2">
              <CardTitle className="text-base text-slate-900">Odontograma</CardTitle>
              <CardDescription className="text-xs">
                Toque num dente para ver o que já foi feito ou planejado nele.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-4 pt-0 space-y-2 overflow-x-auto">
              <OdontogramaInterativo
                eventosPorDente={eventosPorDente}
                className="min-w-[640px]"
                onAbrirPlanejamento={(orcamentoId) => {
                  const orc = orcamentos.find((o) => o.id === orcamentoId)
                  if (orc) setPlanejamentoAberto(orc)
                }}
              />
              {isAdmin && (
                <button
                  type="button"
                  className="text-[11px] text-marca-vermelho hover:underline"
                  onClick={() => navigate(`/pacientes/${paciente.id}/odontograma`)}
                >
                  Ver análise geral da boca em tela própria
                </button>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Histórico de Consultas */}
        <TabsContent value="consultas" className="space-y-3 pt-2">
          {consultas.length === 0 ? (
            <Card className="border-dashed border-2 border-slate-200 shadow-none text-center p-8 bg-white">
              <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-xs text-slate-500">
                Nenhuma consulta agendada para este paciente.
              </p>
            </Card>
          ) : (
            consultas.map((c) => (
              <Card key={c.id} className="border-slate-200 bg-white">
                <CardContent className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="bg-slate-100 p-2 rounded-lg text-center min-w-[70px]">
                      <span className="block text-xs font-bold text-slate-800">
                        {formatDateBr(c.data)}
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        {c.hora_inicio} - {c.hora_fim}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {nomesTiposAtendimento(c) || 'Atendimento Geral'}
                      </p>
                      <p className="text-xs text-slate-500">
                        Duração: {c.duracao_minutos} min{' '}
                        {c.observacoes ? `• Obs: ${c.observacoes}` : ''}
                      </p>
                    </div>
                  </div>
                  <Badge variant="outline" className="capitalize text-xs">
                    {c.status}
                  </Badge>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        {/* Tab 3: Planejamentos */}
        <TabsContent value="orcamentos" className="space-y-3 pt-2">
          {/* O ÚNICO botão "Novo Planejamento" fica no cabeçalho da aba, ao
              lado do label (barra fixa) — aqui fica só a contagem, como texto. */}
          <p className="text-xs text-slate-500">
            {orcamentos.length === 0
              ? 'Nenhum planejamento de tratamento cadastrado para este paciente.'
              : `${orcamentos.length} planejamento${orcamentos.length > 1 ? 's' : ''} deste paciente`}
          </p>

          {orcamentos.length === 0 ? (
            <Card className="border-dashed border-2 border-slate-200 shadow-none text-center p-8 bg-white">
              <DollarSign className="w-10 h-10 text-slate-300 mx-auto mb-2" />
              <p className="text-xs text-slate-500">
                Monte o primeiro planejamento deste paciente, escolhendo os procedimentos do
                catálogo.
              </p>
            </Card>
          ) : (
            orcamentos.map((orc) => (
              <Card key={orc.id} className="border-slate-200 bg-white">
                <CardContent className="p-3 sm:p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap min-w-0">
                      <span className="text-xs font-semibold text-slate-500">
                        {formatDateBr(orc.data)}
                      </span>
                      <Badge
                        variant="secondary"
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
                      <span className="text-[11px] text-slate-400">
                        {orc.itens?.length || 0} procedimento(s)
                      </span>
                    </div>
                    <span className="text-base font-bold text-marca-vermelho">
                      {formatCurrency(orc.valor_total)}
                    </span>
                  </div>

                  {/* Os procedimentos, com nome e valor: antes o card só dizia
                      "5 procedimento(s) — R$ 3.780,00", sem dizer quais. */}
                  <ListaProcedimentos itens={orc.itens || []} />

                  <div className="flex flex-wrap gap-2 pt-0.5">
                    <Button
                      size="sm"
                      data-tour="pr-abrir-planejamento"
                      className="text-xs h-8 bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white flex-1 sm:flex-none"
                      onClick={() => setPlanejamentoAberto(orc)}
                    >
                      <Eye className="w-3.5 h-3.5 mr-1" />
                      Abrir planejamento
                    </Button>
                    <div className="flex-1 sm:flex-none min-w-[150px]">
                      <BotaoOdontograma
                        registros={odontogramaPorPlanejamento[orc.id] || []}
                        onClick={() => setOdontogramaDe(orc)}
                      />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </TabsContent>

        {/* Tab 4: Anamnese */}
        <TabsContent value="anamnese" className="pt-2">
          <AnamneseTab
            ref={anamneseRef}
            anamneses={anamneses}
            isAdmin={isAdmin}
            pacienteId={paciente.id}
            pacienteNome={paciente.nome}
            autorId={user?.id}
            onSaved={() => {
              toast({ title: 'Anamnese salva com sucesso!' })
              loadData()
            }}
            onError={(title, description) => toast({ title, description, variant: 'destructive' })}
            onViewError={(title, description) =>
              toast({ title, description, variant: 'destructive' })
            }
          />
        </TabsContent>

        {/* Tab 5: Receitas — o ÚNICO botão "Nova receita" fica no cabeçalho da
            aba, ao lado do label (barra fixa); dentro fica só a contagem. */}
        <TabsContent value="receitas" className="pt-2">
          <ReceitasTab
            ref={receitasRef}
            receitas={receitas}
            isAdmin={isAdmin}
            pacienteId={paciente.id}
            pacienteNome={paciente.nome}
            pacienteTelefone={paciente.telefone}
            paciente={paciente}
            autorId={user?.id}
            onSaved={() => loadData()}
            onError={(title, description) => toast({ title, description, variant: 'destructive' })}
          />
        </TabsContent>

        {/* Tab: Exames — pedidos de exame radiográfico. Dentista emite; recepção baixa, envia e anexa o resultado. */}
        <TabsContent value="exames" className="pt-2">
          <ExamesTab
            ref={examesRef}
            pacienteId={paciente.id}
            pacienteNome={paciente.nome}
            pacienteTelefone={paciente.telefone}
            paciente={paciente}
            autorId={user?.id}
            isAdmin={isAdmin}
            onSaved={() => loadData()}
            onTotalChange={setTotalExames}
            onError={(title, description) => toast({ title, description, variant: 'destructive' })}
          />
        </TabsContent>

        {/* Tab: Documentos emitidos para o paciente */}
        <TabsContent value="documentos" className="pt-2">
          <DocumentosTab
            ref={documentosRef}
            documentos={documentos}
            isAdmin={isAdmin}
            pacienteId={paciente.id}
            pacienteNome={paciente.nome}
            pacienteTelefone={paciente.telefone}
            autorId={user?.id}
            onSaved={() => loadData()}
            onError={(title, description) => toast({ title, description, variant: 'destructive' })}
          />
        </TabsContent>

        {/* Tab: Anexos — RX/fotos/PDFs. Upload e exclusão só admin; recepção vê. */}
        <TabsContent value="anexos" className="pt-2">
          <AnexosTab ref={anexosRef} pacienteId={paciente.id} />
        </TabsContent>

        {/* Tab: Financeiro — recebimentos do paciente. Recepção só lê; admin lança e dá baixa. */}
        <TabsContent value="financeiro" className="pt-2">
          <ProntuarioFinanceiroTab
            ref={financeiroRef}
            pacienteId={paciente.id}
            pacienteNome={paciente.nome}
            isAdmin={isAdmin}
          />
        </TabsContent>
      </Tabs>

      {/* Dados do paciente — o MESMO DialogPaciente da tela Pacientes e da
          Agenda. Atualização LEVE: o retorno do pacientesService.update entra
          direto no estado `paciente` exibido no topo (sem recarregar a página
          nem refazer todas as buscas do prontuário). Toast único na página. */}
      <DialogPaciente
        open={dadosPacienteOpen}
        paciente={paciente}
        onOpenChange={setDadosPacienteOpen}
        onSalvo={(salvo) => {
          // Atualização LEVE: o retorno do update vem enxuto — recarrega o
          // registro completo pelo id (a ficha pode usar qualquer campo).
          pacientesService
            .getAtualizado(salvo.id)
            .then((completo) => setPaciente(completo))
            .catch(() => setPaciente(salvo))
          toast({ title: 'Dados do paciente atualizados!', description: salvo.nome })
        }}
        onErro={(title, description) => toast({ title, description, variant: 'destructive' })}
      />

      {/* Add Prontuário Dialog (Admin only) */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Nova Anotação no Prontuário</DialogTitle>
            <DialogDescription>Paciente: {paciente.nome}</DialogDescription>
          </DialogHeader>

          <form onSubmit={handleAddProntuario} className="space-y-4 py-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label htmlFor="data_reg" className="text-xs">
                  Data da Sessão *
                </Label>
                <Input
                  id="data_reg"
                  type="date"
                  required
                  value={dataRegistro}
                  onChange={(e) => setDataRegistro(e.target.value)}
                  className="mt-1 text-xs sm:text-sm"
                />
              </div>

              <div>
                <Label htmlFor="dente" className="text-xs">
                  Dente / Região (opcional)
                </Label>
                <Input
                  id="dente"
                  value={denteRegiao}
                  onChange={(e) => setDenteRegiao(e.target.value)}
                  placeholder="Ex.: 16, 21 ou Arcada Superior"
                  className="mt-1 text-xs sm:text-sm"
                />
              </div>

              <div>
                <Label htmlFor="retorno" className="text-xs">
                  Retorno em (dias)
                </Label>
                <Input
                  id="retorno"
                  type="number"
                  min={0}
                  max={3650}
                  value={retornoDias}
                  onChange={(e) => setRetornoDias(e.target.value)}
                  placeholder="Ex.: 7, 30, 180"
                  className="mt-1 text-xs sm:text-sm"
                />
                {retornoCalculado && (
                  <p className="text-[10px] text-marca-vermelho font-medium mt-1">
                    Retorno previsto: {formatDateBr(retornoCalculado)}
                  </p>
                )}
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="proced" className="text-xs">
                  Procedimentos Realizados *
                </Label>
                <div className="relative mt-1">
                  <Textarea
                    id="proced"
                    required
                    rows={3}
                    value={procedimentos}
                    onChange={(e) => setProcedimentos(e.target.value)}
                    placeholder="Ex.: Aplicação de laserterapia 4J/cm² em região de aftas, restauração dente 16 com resina Z350 cor A2..."
                    className="text-xs sm:text-sm pr-10"
                  />
                  <div className="absolute right-1.5 top-1.5">
                    <BotaoDitar
                      titulo="Ditar os procedimentos"
                      onErro={(m) =>
                        toast({ title: 'Ditado', description: m, variant: 'destructive' })
                      }
                      onTexto={(texto) =>
                        setProcedimentos((atual) =>
                          atual.trim() ? `${atual.trimEnd()} ${texto}` : texto,
                        )
                      }
                    />
                  </div>
                </div>
              </div>

              <div className="sm:col-span-2">
                <Label htmlFor="anot" className="text-xs">
                  Anotações do Dentista / Conduta / Próximos Passos
                </Label>
                <div className="relative mt-1">
                  <Textarea
                    id="anot"
                    rows={3}
                    value={anotacoes}
                    onChange={(e) => setAnotacoes(e.target.value)}
                    placeholder="Ex.: Paciente referiu alívio imediato da dor. Prescrito bochecho. Retorno em 7 dias para avaliação..."
                    className="text-xs sm:text-sm pr-10"
                  />
                  <div className="absolute right-1.5 top-1.5">
                    <BotaoDitar
                      titulo="Ditar as anotações"
                      onErro={(m) =>
                        toast({ title: 'Ditado', description: m, variant: 'destructive' })
                      }
                      onTexto={(texto) =>
                        setAnotacoes((atual) =>
                          atual.trim() ? `${atual.trimEnd()} ${texto}` : texto,
                        )
                      }
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* O ditado e a organizacao por IA ficam DEPOIS dos campos:
                preencher os campos e o caminho principal; ditar e um atalho. */}
            <p className="text-[11px] text-slate-500 pt-1 border-t border-slate-100">
              ou fale o atendimento e deixe a IA preencher os campos acima
            </p>

            <DitadorProntuario
              texto={textoDitado}
              onTextoChange={setTextoDitado}
              onErro={(title, description) => toast({ title, description, variant: 'destructive' })}
              onEstruturado={(dados) => {
                setProcedimentos(dados.procedimentos || procedimentos)
                setAnotacoes(dados.anotacoes || anotacoes)
                setDenteRegiao(dados.dente_regiao || denteRegiao)
                if (dados.retorno_dias) setRetornoDias(String(dados.retorno_dias))
                setTextoDitado('')
                toast({
                  title: 'Campos preenchidos pela IA',
                  description: 'Confira abaixo antes de gravar no prontuário.',
                })
              }}
              onTextoCru={(texto) => {
                setAnotacoes(texto)
                setTextoDitado('')
                toast({
                  title: 'Texto transcrito',
                  description:
                    'A IA não conseguiu separar os campos, mas o texto está nas anotações.',
                })
              }}
            />

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={saving}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
                disabled={saving}
              >
                {saving ? 'Registrando...' : 'Gravar no Prontuário'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Passo a passo guiado (1ª visita abre sozinho; "?" reabre sempre) */}
      {/* Abrir planejamento SEM SAIR do prontuário (item 2) */}
      <PlanejamentoDetalheDialog
        open={Boolean(planejamentoAberto)}
        onOpenChange={(o) => {
          if (!o) {
            setPlanejamentoAberto(null)
            loadData()
          }
        }}
        orcamento={planejamentoAberto}
        paciente={paciente}
        rotuloFechar="Voltar ao prontuário"
        onAtualizado={(orc) => {
          // Excluir devolve null: fecha o diálogo e recarrega a lista do paciente.
          if (!orc) {
            setPlanejamentoAberto(null)
            loadData()
            return
          }
          setPlanejamentoAberto(orc)
          loadData()
        }}
      />

      {/* Odontograma do planejamento em diálogo (item 3) */}
      {odontogramaDe && paciente && (
        <OdontogramaDialog
          open={Boolean(odontogramaDe)}
          onOpenChange={(o) => {
            if (!o) {
              setOdontogramaDe(null)
              loadData()
            }
          }}
          registros={odontogramaPorPlanejamento[odontogramaDe.id] || []}
          isAdmin={isAdmin}
          pacienteNome={paciente.nome}
          titulo={`Planejamento de ${formatDateBr(odontogramaDe.data)}`}
          onAviso={(title, message) =>
            toast({ title, description: message, variant: 'destructive' })
          }
          onSalvar={async ({ dente, condicao, faces, observacao }) => {
            try {
              await odontogramaService.salvar({
                orcamento: odontogramaDe.id,
                paciente: id!,
                dente,
                condicao: condicao as CondicaoDente,
                faces: faces as FaceDente[],
                observacao,
                registrado_por: user?.id,
              })
              toast({ title: `Dente ${dente} atualizado neste planejamento.` })
              await loadData()
            } catch (err: any) {
              toast({
                title: 'Erro ao salvar odontograma',
                description: err.message,
                variant: 'destructive',
              })
            }
          }}
          onRemover={async (registroId, dente) => {
            try {
              await odontogramaService.remover(registroId, dente)
              toast({ title: `Registro do dente ${dente} removido.` })
              await loadData()
            } catch (err: any) {
              toast({
                title: 'Erro ao remover registro',
                description: err.message,
                variant: 'destructive',
              })
            }
          }}
        />
      )}

      {/* Novo planejamento criado da ficha: o paciente já vem escolhido */}
      {paciente && (
        <PlanejamentoNovoDialog
          open={novoPlanejamentoOpen}
          onOpenChange={setNovoPlanejamentoOpen}
          pacienteInicialId={paciente.id}
          pacienteFixo
          onCriado={() => {
            toast({ title: 'Planejamento criado', description: 'Ele já aparece na lista acima.' })
            loadData()
          }}
          onErro={(title, description) => toast({ title, description, variant: 'destructive' })}
        />
      )}

      <TourGuiado
        tela="prontuario"
        rotulo="do prontuário"
        pronto={!loading}
        passos={PASSOS_PRONTUARIO}
      />
    </div>
  )
}
