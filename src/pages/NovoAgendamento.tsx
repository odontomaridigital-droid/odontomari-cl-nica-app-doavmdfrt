import React, { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  pacientesService,
  tiposAtendimentoService,
  consultasService,
  bloqueiosService,
  configuracoesService,
} from '@/services/clinica'
import { Paciente, TipoAtendimento, ClinicaConfig } from '@/types'
import { BuscaComLista, ItemBusca } from '@/components/busca/BuscaComLista'
import { casaBusca } from '@/lib/busca'
import { CampoComIA } from '@/components/voz/CampoComIA'
import {
  getTodayDateString,
  addMinutesToTime,
  formatCurrency,
  isWeekend,
  generateTimeSlots,
} from '@/lib/formatters'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Calendar as CalendarioUI } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ptBR } from 'date-fns/locale'
import { formatDateBr } from '@/lib/formatters'
import { dataDeChave, chaveDeData } from '@/lib/semana'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Calendar, Clock, User, Plus, AlertCircle, Search, Check, Sparkles } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { textoPreferenciaHorario } from '@/lib/pacienteCampos'
import {
  FaixaOcupada,
  minutosDe,
  faixasSobrepostas,
  sobrepostasNaFaixa,
  textoDaSobreposicao,
} from '@/lib/agendaSobreposicao'
import { PacienteAvatar } from '@/components/PacienteAvatar'
import { contaDuracao, minutosMaior, minutosSoma } from '@/lib/tiposConsulta'
import { useAuth } from '@/contexts/AuthContext'
import { TourGuiado, PassoTour } from '@/components/tour/TourGuiado'

/**
 * Passos do tour do Novo Agendamento (texto final do dono, 11/12/2026).
 * Todos são de escrita: a conta `leitura` não abre esta tela (vê o aviso de
 * "conta de consulta" no lugar do formulário), então não há tour para ela.
 */
const PASSOS_NOVO_AGENDAMENTO: PassoTour[] = [
  { alvo: 'na-paciente', texto: "Escolha quem será atendido. Novo: 'Cadastrar Paciente Rápido'." },
  { alvo: 'na-tipos', texto: 'Marque UM ou MAIS. Com mais de um, a duração vira a soma.' },
  {
    alvo: 'na-duracao',
    texto: 'Endodontia 90 + Restauração 60 = 150. Use a soma ou o maior tempo.',
  },
  { alvo: 'na-data', texto: 'O que já está ocupado aparece marcado.' },
  { alvo: 'na-aviso', texto: 'Se dois atendimentos se sobrepuserem, o app avisa antes de gravar.' },
  { alvo: 'na-confirmar', texto: 'Entra na agenda e no histórico do paciente.' },
]

export const NovoAgendamentoPage: React.FC = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { toast } = useToast()
  // Perfil só-leitura não cria agendamento (o servidor também recusa).
  const { isLeitura } = useAuth()

  const initialDate = searchParams.get('data') || getTodayDateString()
  const initialHora = searchParams.get('hora') || '09:00'
  const initialPacienteId = searchParams.get('pacienteId') || ''

  const [date, setDate] = useState<string>(initialDate)
  const [horaInicio, setHoraInicio] = useState<string>(initialHora)
  const [duracaoMinutos, setDuracaoMinutos] = useState<number>(30)
  const [horaFim, setHoraFim] = useState<string>('09:30')
  const [selectedPacienteId, setSelectedPacienteId] = useState<string>(initialPacienteId)
  /** Marca visualmente os campos obrigatórios que faltam depois de tentar salvar */
  const [tentouSalvar, setTentouSalvar] = useState(false)
  /**
   * Tipos de atendimento escolhidos — pode ser MAIS DE UM (pedido do dono,
   * 10/12/2026): a recepção marca Endodontia + Restauração no mesmo horário.
   */
  const [selectedTipoIds, setSelectedTipoIds] = useState<string[]>([])
  /**
   * A duração já foi digitada à mão? Se sim, marcar/desmarcar procedimento NÃO
   * sobrescreve o tempo que a recepção digitou — a sugestão só aparece.
   */
  const [duracaoManual, setDuracaoManual] = useState<boolean>(false)
  const [observacoes, setObservacoes] = useState<string>('')

  const [pacientes, setPacientes] = useState<Paciente[]>([])
  const [tipos, setTipos] = useState<TipoAtendimento[]>([])
  const [config, setConfig] = useState<ClinicaConfig | null>(null)

  const [pacienteSearch, setPacienteSearch] = useState<string>('')
  const [loading, setLoading] = useState<boolean>(true)
  const [submitting, setSubmitting] = useState<boolean>(false)
  const [error, setError] = useState<string | null>(null)
  /**
   * REGRA DO DONO (06/12/2026): nenhum bloqueio de agenda impede gravar.
   * Data bloqueada e conflito de horário viram AVISO — a recepção decide e a
   * consulta é gravada (o hook do servidor registra o motivo na auditoria).
   */
  const [avisosAgenda, setAvisosAgenda] = useState<{
    faixas: FaixaOcupada[]
    bloqueios: string[]
  } | null>(null)
  /** Consultas do dia escolhido, para o aviso de sobreposição ao vivo. */
  const [consultasDoDia, setConsultasDoDia] = useState<FaixaOcupada[]>([])

  // Quick new patient inline form
  const [showNewPatientModal, setShowNewPatientModal] = useState<boolean>(false)
  const [newPacNome, setNewPacNome] = useState('')
  const [newPacTelefone, setNewPacTelefone] = useState('')
  const [savingNewPac, setSavingNewPac] = useState(false)

  useEffect(() => {
    const init = async () => {
      setLoading(true)
      try {
        const [pacList, tipoList, cfg] = await Promise.all([
          pacientesService.getAll(),
          tiposAtendimentoService.getAll(true),
          configuracoesService.getConfigs(),
        ])
        setPacientes(pacList)
        setTipos(tipoList)
        setConfig(cfg)

        if (tipoList.length > 0 && selectedTipoIds.length === 0) {
          // Começa com o primeiro tipo marcado (comportamento de sempre), mas
          // a lista está aberta: a recepção pode marcar mais de um.
          setSelectedTipoIds([tipoList[0].id])
          setDuracaoMinutos(tipoList[0].duracao_minutos)
          setHoraFim(addMinutesToTime(horaInicio, tipoList[0].duracao_minutos))
        }
      } catch (err: any) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }
    init()
  }, [])

  // Consultas já marcadas no dia escolhido alimentam o aviso ao vivo.
  useEffect(() => {
    let cancelado = false
    if (!date) {
      setConsultasDoDia([])
      return
    }
    consultasService
      .getByDate(date)
      .then((lista) => {
        if (cancelado) return
        setConsultasDoDia(
          lista.map((c) => ({
            id: c.id,
            hora_inicio: c.hora_inicio,
            hora_fim: c.hora_fim,
            status: c.status,
            pacienteNome: c.expand?.paciente?.nome,
          })),
        )
      })
      .catch(() => {
        if (!cancelado) setConsultasDoDia([])
      })
    return () => {
      cancelado = true
    }
  }, [date])

  // Update horaFim when horaInicio or duracao changes
  useEffect(() => {
    if (horaInicio && duracaoMinutos) {
      setHoraFim(addMinutesToTime(horaInicio, duracaoMinutos))
    }
  }, [horaInicio, duracaoMinutos])

  /** Tipos escolhidos, na ordem da tela. */
  const tiposEscolhidos = React.useMemo(
    () => tipos.filter((t) => selectedTipoIds.includes(t.id)),
    [tipos, selectedTipoIds],
  )

  /** Soma e maior tempo dos tipos escolhidos (pedido do dono, 10/12/2026). */
  const somaSugerida = React.useMemo(() => minutosSoma(tiposEscolhidos), [tiposEscolhidos])
  const maiorSugerido = React.useMemo(() => minutosMaior(tiposEscolhidos), [tiposEscolhidos])
  const contaSugerida = React.useMemo(() => contaDuracao(tiposEscolhidos), [tiposEscolhidos])

  /**
   * Marca/desmarca um procedimento. Com mais de um marcado, a duração sugerida
   * passa a ser a SOMA e a conta aparece na tela ("Endodontia 90 + Restauração
   * 60 = 150 min"). O campo de duração continua EDITÁVEL: se a recepção já
   * digitou um tempo à mão, a sugestão não sobrescreve o que ela escreveu.
   */
  const alternarTipo = (tipoId: string) => {
    const marcados = selectedTipoIds.includes(tipoId)
      ? selectedTipoIds.filter((id) => id !== tipoId)
      : [...selectedTipoIds, tipoId]
    setSelectedTipoIds(marcados)
    const escolhidos = tipos.filter((t) => marcados.includes(t.id))
    if (escolhidos.length === 0) return
    if (!duracaoManual) {
      const sugerida = minutosSoma(escolhidos)
      if (sugerida > 0) setDuracaoMinutos(sugerida)
    }
  }

  /** Atalho "usar o maior tempo": a maior duração entre os tipos marcados. */
  const usarMaiorTempo = () => {
    if (maiorSugerido > 0) {
      setDuracaoMinutos(maiorSugerido)
      setDuracaoManual(false)
    }
  }

  /** Atalho "usar a soma": volta para a soma dos tempos cadastrados. */
  const usarSomaTempo = () => {
    if (somaSugerida > 0) {
      setDuracaoMinutos(somaSugerida)
      setDuracaoManual(false)
    }
  }

  const handleCreateQuickPaciente = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newPacNome.trim() || !newPacTelefone.trim()) {
      toast({
        title: 'Dados obrigatórios',
        description: 'Informe o nome e o telefone do paciente.',
        variant: 'destructive',
      })
      return
    }

    setSavingNewPac(true)
    try {
      const created = await pacientesService.create({
        nome: newPacNome.trim(),
        telefone: newPacTelefone.trim(),
      })
      setPacientes((prev) => [created, ...prev])
      setSelectedPacienteId(created.id)
      setShowNewPatientModal(false)
      setNewPacNome('')
      setNewPacTelefone('')
      toast({
        title: 'Paciente cadastrado!',
        description: `${created.nome} foi selecionado para o agendamento.`,
      })
    } catch (err: any) {
      toast({
        title: 'Erro ao cadastrar paciente',
        description: err.message,
        variant: 'destructive',
      })
    } finally {
      setSavingNewPac(false)
    }
  }

  /** O que ainda falta para poder agendar — usado no aviso e no botão */
  const pendencias = React.useMemo(() => {
    const faltas: string[] = []
    if (!selectedPacienteId) faltas.push('paciente')
    if (selectedTipoIds.length === 0) faltas.push('tipo de atendimento')
    if (!date) faltas.push('data')
    if (!horaInicio) faltas.push('horário')
    return faltas
  }, [selectedPacienteId, selectedTipoIds, date, horaInicio])

  const podeSalvar = pendencias.length === 0 && !submitting

  /** Quem já está na faixa escolhida: alimenta o aviso ao vivo. */
  const sobrepostasAgora = React.useMemo(
    () => sobrepostasNaFaixa(consultasDoDia, horaInicio, horaFim),
    [consultasDoDia, horaInicio, horaFim],
  )

  /**
   * Grava o agendamento. Nenhum bloqueio de agenda impede a gravação (regra do
   * dono, 06/12): data bloqueada, fim de semana e sobreposição são avisos que a
   * recepção confirma. O servidor (hook c3_c4_agenda) registra o motivo no log.
   */
  const gravarConsulta = async (comAviso: boolean) => {
    setSubmitting(true)
    try {
      await consultasService.create({
        paciente: selectedPacienteId,
        // Lista: o agendamento pode ter MAIS DE UM tipo (maxSelect 10).
        tipo_atendimento: selectedTipoIds,
        data: date,
        hora_inicio: horaInicio,
        duracao_minutos: duracaoMinutos,
        hora_fim: horaFim,
        status: 'agendada',
        observacoes: observacoes.trim(),
      })

      toast({
        title: comAviso
          ? 'Consulta agendada (com aviso de agenda)'
          : 'Consulta agendada com sucesso!',
        description: comAviso
          ? `Agendada para ${date} às ${horaInicio}. O aviso ficou registrado no log de auditoria.`
          : `Agendada para ${date} às ${horaInicio}.`,
      })
      navigate('/agenda')
    } catch (err: any) {
      setError(err.message || 'Erro ao agendar consulta.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setTentouSalvar(true)

    if (!selectedPacienteId) {
      setError('Selecione o paciente para a consulta.')
      return
    }
    if (selectedTipoIds.length === 0) {
      setError('Selecione o tipo de atendimento.')
      return
    }
    if (!date) {
      setError('Escolha a data da consulta.')
      return
    }
    if (!horaInicio) {
      setError('Escolha o horário de início.')
      return
    }

    setSubmitting(true)
    try {
      // REGRA DO DONO (06/12/2026): nenhum bloqueio de agenda impede gravar.
      // Data bloqueada, fim de semana e sobreposição viram aviso: a recepção
      // confirma e a consulta é gravada. Só erro de dado barra (já checado).
      const bloqueiosDoDia: string[] = []
      const bloqs = await bloqueiosService.getByDate(date)
      for (const b of bloqs) {
        if (b.tipo === 'desbloqueio_fds') continue
        if (b.dia_inteiro) {
          bloqueiosDoDia.push(
            `Dia ${formatDateBr(date)} está bloqueado${b.motivo ? ` (${b.motivo})` : ''}.`,
          )
          break
        }
        const bIni = minutosDe(b.hora_inicio)
        const bFim = minutosDe(b.hora_fim)
        const ini = minutosDe(horaInicio)
        const fim = minutosDe(horaFim)
        if (bIni !== null && bFim !== null && ini !== null && fim !== null) {
          if (faixasSobrepostas(ini, fim, bIni, bFim)) {
            bloqueiosDoDia.push(
              `Horário dentro do bloqueio das ${b.hora_inicio} às ${b.hora_fim}${b.motivo ? ` (${b.motivo})` : ''}.`,
            )
          }
        }
      }
      // Fim de semana também é AVISO (regra do dono, 06/12/2026): a config
      // `bloquear_fins_de_semana` continua existindo, mas não impede mais. O
      // registro "desbloqueio_fds" significa que a clínica abriu o dia, então
      // nele não há aviso.
      const isWeekendDay = isWeekend(date)
      const avisaFds = config?.bloquear_fins_de_semana ?? true
      const desbloqueadoFds = bloqs.some((b) => b.tipo === 'desbloqueio_fds')
      if (isWeekendDay && avisaFds && !desbloqueadoFds) {
        bloqueiosDoDia.push('É fim de semana — a clínica atende em fim de semana só por exceção.')
      }

      const dayConsultas = await consultasService.getByDate(date)
      const faixas = sobrepostasNaFaixa(
        dayConsultas.map((c) => ({
          id: c.id,
          hora_inicio: c.hora_inicio,
          hora_fim: c.hora_fim,
          status: c.status,
          pacienteNome: c.expand?.paciente?.nome,
        })),
        horaInicio,
        horaFim,
      )

      if (bloqueiosDoDia.length > 0 || faixas.length > 0) {
        setAvisosAgenda({ faixas, bloqueios: bloqueiosDoDia })
        setSubmitting(false)
        return
      }
      await gravarConsulta(false)
    } catch (err: any) {
      setError(err.message || 'Erro ao agendar consulta.')
      setSubmitting(false)
    }
  }

  // C7 — busca sem acento: 'jose' acha 'José'. Telefone e CPF comparam só os
  // DÍGITOS: o banco guarda "24 99938-8589" e quem busca digita "(24) 99938…"
  // ou "24999388589" — comparar a string crua falhava por causa da pontuação.
  const termoBusca = pacienteSearch.trim()
  const digitosBusca = termoBusca.replace(/\D/g, '')
  const filteredPacientes = pacientes.filter(
    (p) =>
      casaBusca(p.nome, termoBusca) ||
      (digitosBusca.length > 0 &&
        ((p.telefone || '').replace(/\D/g, '').includes(digitosBusca) ||
          (p.cpf || '').replace(/\D/g, '').includes(digitosBusca))),
  )

  const selectedPaciente = pacientes.find((p) => p.id === selectedPacienteId)
  const selectedTipo = tipos.find((t) => t.id === selectedTipoIds[0])

  const availableSlots = generateTimeSlots(
    config?.horario_inicio || '08:00',
    config?.horario_fim || '18:00',
    config?.intervalo_minutos || 30,
  )

  if (isLeitura) {
    return (
      <div className="max-w-3xl mx-auto space-y-4 pb-16 md:pb-8">
        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-6 h-6 text-marca-vermelho" />
            Novo Agendamento de Consulta
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Esta conta é de consulta: abrir um agendamento exige perfil de recepção ou dentista.
          </p>
        </div>
        <Button variant="outline" onClick={() => navigate('/agenda')}>
          Voltar para a agenda
        </Button>
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-16 md:pb-8">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Calendar className="w-6 h-6 text-marca-vermelho" />
          Novo Agendamento de Consulta
        </h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Selecione o paciente, o tipo de atendimento e o horário desejado.
        </p>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription className="text-xs sm:text-sm">{error}</AlertDescription>
        </Alert>
      )}
      {/* Aviso fixo quando falta preencher algo. Fica visível o tempo todo, e
          não só no topo: antes o erro aparecia acima do formulário e quem
          estava com o botão à vista não percebia. */}
      {pendencias.length > 0 && (
        <div className="sticky top-2 z-10 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2">
          <p className="text-[11px] sm:text-xs text-amber-900 flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>
              Falta preencher: <strong className="font-semibold">{pendencias.join(', ')}</strong>
            </span>
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Step 1: Paciente */}
        <Card data-tour="na-paciente" className="border-slate-200 shadow-sm bg-white">
          <CardHeader
            className={`pb-3 ${tentouSalvar && !selectedPacienteId ? 'bg-red-50/60 rounded-t-lg' : ''}`}
          >
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-2">
                {tentouSalvar && !selectedPacienteId && (
                  <AlertCircle className="w-4 h-4 text-red-600" />
                )}
                <User className="w-4 h-4 text-marca-vermelho" />
                1. Identificação do Paciente
              </CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs text-marca-vermelho-escuro border-marca-vermelho/40 hover:bg-marca-vermelho-claro"
                onClick={() => setShowNewPatientModal(!showNewPatientModal)}
              >
                <Plus className="w-3.5 h-3.5 mr-1" />
                {showNewPatientModal ? 'Fechar' : 'Cadastrar Paciente Rápido'}
              </Button>
            </div>
            <CardDescription className="text-xs">
              Escolha um paciente cadastrado ou adicione um novo
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Quick new patient box */}
            {showNewPatientModal && (
              <div className="p-4 bg-marca-vermelho-claro/60 border border-marca-vermelho/30 rounded-lg space-y-3">
                <h4 className="text-xs font-semibold text-marca-vermelho-escuro flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-marca-vermelho" />
                  Cadastro Rápido de Paciente
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <Label className="text-xs">Nome Completo *</Label>
                    <Input
                      placeholder="Nome do paciente"
                      value={newPacNome}
                      onChange={(e) => setNewPacNome(e.target.value)}
                      className="bg-white text-xs h-9"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">WhatsApp / Telefone *</Label>
                    <Input
                      placeholder="(11) 99999-9999"
                      value={newPacTelefone}
                      onChange={(e) => setNewPacTelefone(e.target.value)}
                      className="bg-white text-xs h-9"
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-xs h-8"
                    onClick={() => setShowNewPatientModal(false)}
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white text-xs h-8"
                    onClick={handleCreateQuickPaciente}
                    disabled={savingNewPac}
                  >
                    {savingNewPac ? 'Salvando...' : 'Salvar e Selecionar'}
                  </Button>
                </div>
              </div>
            )}

            {/* Selected Paciente Display or Search */}
            {selectedPaciente ? (
              <div className="p-3 bg-marca-vermelho-claro/70 border border-marca-vermelho/30 rounded-lg flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-marca-vermelho-escuro flex items-center gap-1.5">
                    <Check className="w-4 h-4 text-marca-vermelho" />
                    {selectedPaciente.nome}
                  </p>
                  <p className="text-xs text-red-800/80 mt-0.5">
                    Tel: {selectedPaciente.telefone}
                    {selectedPaciente.email ? ` • ${selectedPaciente.email}` : ''}
                  </p>
                  {(() => {
                    const pref = textoPreferenciaHorario(selectedPaciente)
                    return pref ? (
                      <p className="text-[11px] text-amber-800 mt-1 flex items-center gap-1 font-medium">
                        <Clock className="w-3 h-3 shrink-0" />
                        Paciente prefere: {pref}
                      </p>
                    ) : null
                  })()}
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="text-xs text-slate-500 hover:text-slate-800"
                  onClick={() => setSelectedPacienteId('')}
                >
                  Trocar
                </Button>
              </div>
            ) : (
              <BuscaComLista
                itens={pacientes.map<ItemBusca>((p) => ({
                  id: p.id,
                  nome: p.nome,
                  detalhe: [
                    p.telefone,
                    textoPreferenciaHorario(p) ? `Prefere: ${textoPreferenciaHorario(p)}` : '',
                  ]
                    .filter(Boolean)
                    .join(' · '),
                  original: p,
                }))}
                placeholder="Buscar paciente por nome ou telefone..."
                vazioTexto="Nenhum paciente encontrado com esse termo."
                onSelecionar={(it) => setSelectedPacienteId(it.id)}
                alturaMaxima={288}
              />
            )}
          </CardContent>
        </Card>

        {/* Step 2: Tipo de Atendimento */}
        <Card data-tour="na-tipos" className="border-slate-200 shadow-sm bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-marca-vermelho" />
              2. Procedimento / Tipo de Atendimento
              <span className="text-marca-vermelho">*</span>
            </CardTitle>
            <CardDescription className="text-xs">
              Marque UM ou MAIS procedimentos. Com mais de um, a duração sugerida é a soma dos
              tempos — e você pode ajustar na mão.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {tipos.map((t) => {
                const isSelected = selectedTipoIds.includes(t.id)
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => alternarTipo(t.id)}
                    aria-pressed={isSelected}
                    className={`p-3 rounded-lg border text-left transition-all ${
                      isSelected
                        ? 'border-marca-vermelho bg-marca-vermelho-claro/60 shadow-sm'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs sm:text-sm font-semibold text-slate-900">
                        {t.nome}
                      </span>
                      {/* Caixa de marcação: deixa óbvio que dá para marcar vários */}
                      <span
                        className={`w-4 h-4 rounded border shrink-0 flex items-center justify-center ${
                          isSelected
                            ? 'bg-marca-vermelho border-marca-vermelho'
                            : 'bg-white border-slate-300'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3 text-white" />}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500 mt-1.5">
                      <span className="flex items-center gap-1 font-medium text-marca-vermelho-escuro">
                        <Clock className="w-3 h-3" />
                        {t.duracao_minutos} minutos
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>

            {/* A conta da duração: "Endodontia 90 + Restauração 60 = 150 min" */}
            {selectedTipoIds.length > 1 && contaSugerida && (
              <div className="rounded-lg border border-marca-vermelho/30 bg-marca-vermelho-claro/40 px-3 py-2 space-y-1.5">
                <p className="text-[11px] sm:text-xs text-slate-800">
                  <strong className="font-semibold">Duração sugerida:</strong> {contaSugerida}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-[11px]"
                    onClick={usarSomaTempo}
                  >
                    Usar a soma ({somaSugerida} min)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-[11px]"
                    onClick={usarMaiorTempo}
                  >
                    Usar o maior tempo ({maiorSugerido} min)
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
        {/* Step 3: Data e Horário */}
        <Card className="border-slate-200 shadow-sm bg-white">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="w-4 h-4 text-marca-vermelho" />
              3. Data e Horário do Atendimento
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <Label htmlFor="data" className="text-xs">
                  Data da Consulta *
                </Label>
                {/* Calendário em português: o campo nativo usa mm/dd no navegador */}
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      id="data"
                      type="button"
                      variant="outline"
                      className="w-full justify-start text-left font-normal text-xs sm:text-sm mt-1"
                    >
                      <Calendar className="w-4 h-4 mr-2 text-marca-vermelho" />
                      {formatDateBr(date)}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <CalendarioUI
                      mode="single"
                      locale={ptBR}
                      selected={dataDeChave(date)}
                      defaultMonth={dataDeChave(date)}
                      onSelect={(d) => {
                        if (d) setDate(chaveDeData(d))
                      }}
                      autoFocus
                    />
                  </PopoverContent>
                </Popover>
              </div>

              <div>
                <Label htmlFor="hora_inicio" className="text-xs">
                  Hora de Início *
                </Label>
                <select
                  data-tour="na-data"
                  id="hora_inicio"
                  value={horaInicio}
                  onChange={(e) => setHoraInicio(e.target.value)}
                  className="w-full h-10 px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-md bg-white mt-1 outline-none focus:ring-2 focus:ring-marca-vermelho"
                >
                  {availableSlots.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>

              <div data-tour="na-duracao">
                <Label htmlFor="duracao" className="text-xs">
                  Duração (minutos)
                </Label>
                <div className="flex items-center gap-2 mt-1">
                  <Input
                    id="duracao"
                    type="number"
                    min={5}
                    max={480}
                    step={5}
                    value={duracaoMinutos}
                    onChange={(e) => {
                      // Duração digitada à mão vale sobre a sugestão
                      setDuracaoManual(true)
                      setDuracaoMinutos(Number(e.target.value))
                    }}
                    className="text-xs sm:text-sm"
                  />
                  <div className="text-xs font-mono bg-slate-100 px-2.5 py-2 rounded text-slate-700 whitespace-nowrap">
                    Término: <b>{horaFim}</b>
                  </div>
                </div>
              </div>
            </div>

            {contaSugerida && (
              <p className="text-[11px] text-slate-500">
                {selectedTipoIds.length > 1 ? (
                  <>
                    Sugestão pela soma: <strong className="text-slate-700">{contaSugerida}</strong>
                    {duracaoManual && duracaoMinutos !== somaSugerida && (
                      <>
                        {' '}
                        · ajustado para{' '}
                        <strong className="text-slate-700">{duracaoMinutos} min</strong>
                      </>
                    )}
                  </>
                ) : (
                  <>
                    Duração cadastrada do procedimento:{' '}
                    <strong className="text-slate-700">{contaSugerida}</strong>
                  </>
                )}
              </p>
            )}

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 flex items-center justify-between">
              <span>
                Horário reservado na agenda:{' '}
                <strong className="text-marca-vermelho-escuro">
                  {horaInicio} às {horaFim}
                </strong>{' '}
                ({duracaoMinutos} min)
              </span>
              {sobrepostasAgora.length > 0 ? (
                <span className="text-amber-700 font-medium flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  Já tem {textoDaSobreposicao(sobrepostasAgora)}
                </span>
              ) : (
                <span className="text-slate-400">Sem sobreposição</span>
              )}
            </div>

            {sobrepostasAgora.length > 0 && (
              <div
                data-tour="na-aviso"
                className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2"
              >
                <p className="text-[11px] sm:text-xs text-amber-900 flex items-start gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>
                    <strong className="font-semibold">Sobreposição de horário:</strong> já existe
                    atendimento de <strong>{textoDaSobreposicao(sobrepostasAgora)}</strong>. É só um
                    aviso: se for encaixe ou outra cadeira, pode confirmar.
                  </span>
                </p>
              </div>
            )}

            <CampoComIA
              label="Observações / Queixa Principal"
              contexto="queixa principal do paciente, anotada pela recepção no agendamento de uma consulta odontológica"
              placeholder="Ex.: Paciente com dor no molar superior direito..."
              rows={2}
              value={observacoes}
              onChange={setObservacoes}
              onErro={(title, description) => toast({ title, description, variant: 'destructive' })}
            />
          </CardContent>
        </Card>

        {/* Submit */}
        <div className="flex items-center justify-end gap-3 pt-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/agenda')}
            disabled={submitting}
          >
            Cancelar
          </Button>
          <div className="flex flex-col items-end gap-1">
            <Button
              data-tour="na-confirmar"
              type="submit"
              className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white min-w-[140px] disabled:bg-slate-300 disabled:text-slate-500 disabled:cursor-not-allowed"
              disabled={!podeSalvar}
            >
              {submitting ? 'Gravando...' : 'Confirmar Agendamento'}
            </Button>
            {pendencias.length > 0 && (
              <p className="text-[10px] text-slate-500">
                Preencha os campos obrigatórios para liberar
              </p>
            )}
          </div>
        </div>
      </form>

      {/* Aviso único de agenda: data bloqueada, fim de semana e sobreposição.
          Nada bloqueia a gravação — a recepção confirma e a consulta entra. */}
      <Dialog
        open={avisosAgenda !== null}
        onOpenChange={(o) => {
          if (!o) setAvisosAgenda(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-amber-600" />
              Aviso de agenda
            </DialogTitle>
            <DialogDescription>
              A consulta pode ser gravada mesmo assim. O aviso fica registrado no log de auditoria.
            </DialogDescription>
          </DialogHeader>
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 space-y-1.5">
            <p className="font-semibold">
              {formatDateBr(date)}, {horaInicio} às {horaFim}
            </p>
            {avisosAgenda?.bloqueios.map((b) => (
              <p key={b} className="flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{b}</span>
              </p>
            ))}
            {avisosAgenda && avisosAgenda.faixas.length > 0 && (
              <p>
                Já marcado: <strong>{textoDaSobreposicao(avisosAgenda.faixas)}</strong>
              </p>
            )}
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setAvisosAgenda(null)}>
              Ajustar
            </Button>
            <Button
              className="bg-amber-600 hover:bg-amber-700 text-white"
              onClick={() => {
                setAvisosAgenda(null)
                gravarConsulta(true)
              }}
            >
              Gravar mesmo assim
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Passo a passo guiado (1ª visita abre sozinho; "?" reabre sempre) */}
      <TourGuiado
        tela="novo_agendamento"
        rotulo="do novo agendamento"
        pronto={!loading}
        passos={PASSOS_NOVO_AGENDAMENTO}
      />
    </div>
  )
}
