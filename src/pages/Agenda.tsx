import React, { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  consultasService,
  bloqueiosService,
  configuracoesService,
  pacientesService,
  mensagensAutomaticasService,
  enviosMensagemService,
  preencherMensagem,
  tiposAtendimentoService,
} from '@/services/clinica'
import {
  Consulta,
  BloqueioAgenda,
  ClinicaConfig,
  Paciente,
  MensagemAutomatica,
  EnvioMensagem,
  TipoAtendimento,
} from '@/types'
import {
  getTodayDateString,
  formatDateBr,
  isWeekend,
  createWhatsAppUrl,
  addMinutesToTime,
} from '@/lib/formatters'
import {
  getWeekStart,
  getWeekDays,
  addDaysToDate,
  dateKeyOf,
  dataDeChave,
  chaveDeData,
} from '@/lib/semana'
import { AgendaGrade, AgendaDiaInfo, StatusConsultaBadge } from '@/components/agenda/AgendaGrade'
import {
  FaixaAniversario,
  AvisosConsultaAniversario,
  BadgeAniversarianteHoje,
} from '@/components/agenda/AniversariantesFaixa'
import { aniversarioNaJanela } from '@/lib/aniversario'
import { aniversarioAvisoParaConsulta } from '@/lib/aniversarioAvisos'
import { AvisoConsultaAniversarioLinha } from '@/components/agenda/AniversariantesFaixa'
import { DialogRemarcar } from '@/components/agenda/DialogRemarcar'
import { DialogEditarConsulta } from '@/components/agenda/DialogEditarConsulta'
import { DialogPaciente } from '@/components/pacientes/DialogPaciente'
import { avisosDaData, sobreposicoesDaConsulta } from '@/lib/agendaAvisos'
import { nomesTiposAtendimento } from '@/lib/tiposConsulta'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { PacienteAvatar } from '@/components/PacienteAvatar'
import { useAuth } from '@/contexts/AuthContext'
import { Cake, ClipboardList, UserCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ptBR } from 'date-fns/locale'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  Clock,
  Phone,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  FileEdit,
  MessageCircle,
  CalendarClock,
  Pencil,
  UserCog,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { TourGuiado, PassoTour } from '@/components/tour/TourGuiado'

/** Passos do tour da agenda (texto final do dono, 11/12/2026). */
const PASSOS_AGENDA: PassoTour[] = [
  { alvo: 'ag-titulo', texto: 'A agenda abre na semana atual.' },
  {
    alvo: 'ag-novo',
    texto: "Toda consulta nova entra por aqui. No celular é 'Agendar', no rodapé.",
    somenteEquipe: true,
  },
  {
    alvo: 'ag-card',
    texto: 'Paciente, horário e procedimento. Toque para abrir, editar ou remarcar.',
  },
  { alvo: 'ag-setas', texto: 'Volte e avance. O botão do meio traz para hoje.' },
]

export const AgendaPage: React.FC = () => {
  const navigate = useNavigate()
  const { toast } = useToast()
  const { isAdmin, isLeitura, user } = useAuth()
  const hoje = getTodayDateString()

  // Dia de referência = o dia tocado no calendário. A semana exibida é a que
  // contém esse dia; assim o campo mostra exatamente o dia escolhido (antes
  // ele mostrava a segunda-feira, o que parecia "pular" dias). Toda a
  // aritmética fica em chaves YYYY-MM-DD com meio-dia local (semana.ts),
  // imune a fuso: nada de new Date('YYYY-MM-DD') em UTC no caminho.
  const [diaRef, setDiaRef] = useState<string>(hoje)
  const weekStart = useMemo(() => getWeekStart(diaRef), [diaRef])
  const weekDays = useMemo(() => getWeekDays(weekStart), [weekStart])
  const weekEnd = weekDays[6]

  const [consultas, setConsultas] = useState<Consulta[]>([])
  const [bloqueios, setBloqueios] = useState<BloqueioAgenda[]>([])
  const [config, setConfig] = useState<ClinicaConfig | null>(null)
  const [pacientes, setPacientes] = useState<Paciente[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  // Mensagem de aniversário em uso e quem já recebeu neste ano.
  const [mensagemAniversario, setMensagemAniversario] = useState<MensagemAutomatica | null>(null)
  const [enviosAniversario, setEnviosAniversario] = useState<EnvioMensagem[]>([])

  // Bloqueio de dia: guarda a data que está sendo bloqueada/desbloqueada
  const [blockTarget, setBlockTarget] = useState<string | null>(null)
  const [blockReason, setBlockReason] = useState<string>('Compromisso da clínica / Feriado')
  const [blockLoading, setBlockLoading] = useState<boolean>(false)

  // Detalhes / status da consulta
  const [selectedConsulta, setSelectedConsulta] = useState<Consulta | null>(null)
  const [statusDialogOpen, setStatusDialogOpen] = useState<boolean>(false)
  // C3 — remarcação da consulta selecionada (mantém id e status)
  const [remarcarOpen, setRemarcarOpen] = useState<boolean>(false)
  // Edição da consulta: procedimento, duração, data e horário (mesma consulta)
  const [editarOpen, setEditarOpen] = useState<boolean>(false)
  const [tiposAtendimento, setTiposAtendimento] = useState<TipoAtendimento[]>([])
  // Edição dos DADOS DO PACIENTE direto da consulta (botão "Dados do paciente")
  const [pacienteEdicaoOpen, setPacienteEdicaoOpen] = useState<boolean>(false)
  const [pacienteEdicao, setPacienteEdicao] = useState<Paciente | null>(null)

  const loadData = async (inicio: string, fim: string) => {
    setLoading(true)
    try {
      const [conf, cons, bloq, pacs, tipos] = await Promise.all([
        configuracoesService.getConfigs(),
        consultasService.getByDateRange(inicio, fim),
        bloqueiosService.getByDateRange(inicio, fim),
        pacientesService.getAll(),
        tiposAtendimentoService.getAll(true),
      ])
      setConfig(conf)
      setTiposAtendimento(tipos)
      setConsultas(cons)
      setBloqueios(bloq)
      setPacientes(pacs)

      // Mensagem ativa e envios do ano — para marcar quem já recebeu.
      const [msg, envios] = await Promise.all([
        mensagensAutomaticasService.getAtiva('aniversario'),
        enviosMensagemService.getDoAno('aniversario'),
      ])
      setMensagemAniversario(msg)
      setEnviosAniversario(envios)
    } catch (err) {
      console.error('Erro ao carregar agenda:', err)
      toast({
        title: 'Erro ao carregar dados',
        description: 'Não foi possível carregar os dados da agenda.',
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  const recarregar = () => loadData(weekStart, weekEnd)

  /**
   * Recarga LEVE (sem spinner): só consultas + bloqueios da semana. Usada
   * depois de remarcar/arrastar — a lista inteira de pacientes e as mensagens
   * de aniversário não mudam com uma remarcação, e refazê-las era a outra
   * metade da lentidão.
   */
  const recarregarAgenda = async () => {
    try {
      const [cons, bloq] = await Promise.all([
        consultasService.getByDateRange(weekStart, weekEnd),
        bloqueiosService.getByDateRange(weekStart, weekEnd),
      ])
      setConsultas(cons)
      setBloqueios(bloq)
    } catch (err) {
      console.error('Erro ao recarregar agenda:', err)
    }
  }

  const idsEnviadosAniversario = new Set(
    enviosAniversario.filter((e) => e.status === 'enviado').map((e) => e.paciente),
  )

  /**
   * Abre o WhatsApp com a mensagem já escrita (variáveis preenchidas) e registra
   * o envio, para a recepção não parabenizar o mesmo paciente duas vezes.
   */
  const enviarParabens = async (item: { p: Paciente; janela: { idade: number | null } }) => {
    if (isLeitura) return
    const texto = preencherMensagem(mensagemAniversario?.texto || '', {
      pacienteNome: item.p.nome,
      idade: item.janela.idade,
      clinica: config?.nome_clinica,
      dentista: config?.dentista_nome,
      telefone: config?.telefone_clinica,
    })

    if (item.p.telefone) {
      window.open(createWhatsAppUrl(item.p.telefone, texto), '_blank')
    } else {
      toast({
        title: 'Paciente sem telefone',
        description: `${item.p.nome} não tem telefone cadastrado. A mensagem foi copiada.`,
      })
      try {
        await navigator.clipboard.writeText(texto)
      } catch {
        // sem clipboard, segue
      }
    }

    try {
      await enviosMensagemService.registrar({
        pacienteId: item.p.id,
        mensagemId: mensagemAniversario?.id,
        finalidade: 'aniversario',
        canal: 'whatsapp_manual',
        usuarioId: user?.id,
      })
      setEnviosAniversario(await enviosMensagemService.getDoAno('aniversario'))
    } catch (err: any) {
      toast({
        title: 'Enviou, mas não registrou',
        description: err.message,
        variant: 'destructive',
      })
    }
  }

  /** Desfaz o registro de envio (marcou por engano). */
  const desfazerParabens = async (item: { p: Paciente }) => {
    if (isLeitura) return
    try {
      await enviosMensagemService.desfazer(item.p.id, 'aniversario')
      setEnviosAniversario(await enviosMensagemService.getDoAno('aniversario'))
      toast({ title: 'Registro de envio desfeito' })
    } catch (err: any) {
      toast({ title: 'Erro', description: err.message, variant: 'destructive' })
    }
  }

  useEffect(() => {
    loadData(weekStart, weekEnd)
  }, [diaRef])

  const consultasPorDia = useMemo(() => {
    const mapa: Record<string, Consulta[]> = {}
    for (const c of consultas) {
      const k = dateKeyOf(c.data)
      if (!mapa[k]) mapa[k] = []
      mapa[k].push(c)
    }
    for (const k of Object.keys(mapa)) {
      mapa[k].sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio))
    }
    return mapa
  }, [consultas])

  const bloqueiosPorDia = useMemo(() => {
    const mapa: Record<string, BloqueioAgenda[]> = {}
    for (const b of bloqueios) {
      const k = dateKeyOf(b.data)
      if (!mapa[k]) mapa[k] = []
      mapa[k].push(b)
    }
    return mapa
  }, [bloqueios])

  const weekendDefaultBlocked = config?.bloquear_fins_de_semana ?? true

  // Status de bloqueio de um dia específico
  const getDiaStatus = (date: string) => {
    const bloqs = bloqueiosPorDia[date] || []
    const isFds = isWeekend(date)
    const dayBlockRecord = bloqs.find((b) => b.dia_inteiro && b.tipo !== 'desbloqueio_fds')
    const weekendUnlocked = bloqs.find((b) => b.tipo === 'desbloqueio_fds')
    const bloqueado = Boolean(
      dayBlockRecord || (isFds && weekendDefaultBlocked && !weekendUnlocked),
    )
    return { isFds, dayBlockRecord, weekendUnlocked, bloqueado }
  }

  const alvoStatus = blockTarget ? getDiaStatus(blockTarget) : null

  const handleToggleBlockDay = async () => {
    if (isLeitura) return
    if (!blockTarget || !alvoStatus) return
    const date = blockTarget
    setBlockLoading(true)
    try {
      if (alvoStatus.dayBlockRecord) {
        await bloqueiosService.delete(alvoStatus.dayBlockRecord.id)
        toast({ title: 'Dia desbloqueado com sucesso!' })
      } else if (alvoStatus.isFds && alvoStatus.weekendUnlocked) {
        await bloqueiosService.delete(alvoStatus.weekendUnlocked.id)
        toast({ title: 'Fim de semana bloqueado novamente!' })
      } else if (alvoStatus.isFds) {
        await bloqueiosService.create({
          data: date,
          dia_inteiro: true,
          tipo: 'desbloqueio_fds',
          motivo: 'Atendimento especial de fim de semana',
        })
        toast({ title: 'Fim de semana liberado para agendamentos!' })
      } else {
        await bloqueiosService.create({
          data: date,
          dia_inteiro: true,
          tipo: 'bloqueio',
          motivo: blockReason,
        })
        toast({ title: 'Dia inteiro bloqueado com sucesso!' })
      }
      setBlockTarget(null)
      recarregar()
    } catch (err: any) {
      toast({
        title: 'Erro ao alterar bloqueio',
        description: err.message || 'Falha na operação.',
        variant: 'destructive',
      })
    } finally {
      setBlockLoading(false)
    }
  }

  const [posRealizada, setPosRealizada] = useState<{ navigateTo: string } | null>(null)
  const [statusLoading, setStatusLoading] = useState<boolean>(false)

  const handleUpdateStatus = async (newStatus: Consulta['status']) => {
    if (isLeitura) return
    if (!selectedConsulta) return
    try {
      await consultasService.updateStatus(selectedConsulta.id, newStatus)
      toast({ title: `Consulta marcada como: ${newStatus}` })
      setStatusDialogOpen(false)
      const pacId = selectedConsulta.expand?.paciente?.id
      setSelectedConsulta(null)
      if (newStatus === 'realizada' && isAdmin && pacId) {
        setPosRealizada({ navigateTo: `/pacientes/${pacId}/prontuario` })
      }
      recarregar()
    } catch (err: any) {
      toast({
        title: 'Erro ao atualizar status',
        description: err.message,
        variant: 'destructive',
      })
    }
  }

  /**
   * Um clique só: o paciente chegou. Marca a consulta como realizada e já
   * abre o prontuário para o dentista registrar odontograma, evolução e receita.
   * Sem tela intermediária — o atendimento começa imediatamente.
   */
  const handleClienteVeio = async (consulta: Consulta | null) => {
    if (isLeitura) return
    if (!consulta) return
    const pacienteId = consulta.expand?.paciente?.id
    if (!pacienteId) {
      toast({
        title: 'Paciente não identificado',
        description: 'Não foi possível abrir o prontuário desta consulta.',
        variant: 'destructive',
      })
      return
    }

    setStatusLoading(true)
    try {
      await consultasService.updateStatus(consulta.id, 'realizada')
      setStatusDialogOpen(false)
      setSelectedConsulta(null)
      toast({
        title: 'Atendimento iniciado',
        description: 'Consulta marcada como realizada. Registre no prontuário.',
      })
      navigate(`/pacientes/${pacienteId}/prontuario`)
    } catch (err: any) {
      toast({
        title: 'Erro ao registrar chegada',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setStatusLoading(false)
    }
  }

  const handleOpenWhatsApp = (c: Consulta) => {
    const pacNome = c.expand?.paciente?.nome || 'Paciente'
    const fone = c.expand?.paciente?.telefone || ''
    if (!fone) {
      toast({
        title: 'Sem telefone',
        description: 'Paciente não possui número de WhatsApp cadastrado.',
        variant: 'destructive',
      })
      return
    }
    // Nome da clínica vem da configuração (antes era fixo "na Odontomari").
    const nomeClinica = config?.nome_clinica || 'Consultório Odontomari'
    const msg = `Olá ${pacNome}, confirmamos sua consulta no ${nomeClinica} no dia ${formatDateBr(c.data)} às ${c.hora_inicio}. Para confirmar ou remarcar, responda esta mensagem.`
    window.open(createWhatsAppUrl(fone, msg), '_blank')
  }

  const handleNovoAgendamento = (data: string, hora?: string) => {
    navigate(`/novo-agendamento?data=${data}${hora ? `&hora=${hora}` : ''}`)
  }

  /**
   * Soltou uma consulta arrastada na grade — o MESMO efeito do diálogo
   * Remarcar: update de data/hora na consulta que já existe (mesmo id, mesmo
   * status), com a MESMA lib de avisos (agendaAvisos). Sobreposição, dia
   * bloqueado e fim de semana: aviso e grava de qualquer forma (regra de
   * 06/12/2026); o hook c3_c4_agenda registra no log de auditoria.
   */
  const handleArrastarSoltar = async (
    consulta: Consulta,
    slot: { diaIndex: number; hora: string },
  ) => {
    if (isLeitura) return
    const novaData = weekDays[slot.diaIndex]
    if (!novaData) return
    const novaHora = slot.hora
    const duracao = consulta.duracao_minutos || 30
    const horaFim = addMinutesToTime(novaHora, duracao)
    const igualAoLugar =
      (consulta.data || '').slice(0, 10) === novaData && consulta.hora_inicio === novaHora
    if (igualAoLugar) return

    // Avisos pela MESMA lib do diálogo (fonte única)
    const avisos = [
      ...avisosDaData(bloqueios, config, novaData, novaHora, horaFim),
      ...(sobreposicoesDaConsulta(consultas, novaData, novaHora, horaFim, consulta.id).length > 0
        ? [`Sobreposição de horário: já existe atendimento no intervalo ${novaHora}–${horaFim}.`]
        : []),
    ]

    try {
      // Otimista em memória ANTES da rede: a grade muda na hora (mesmo
      // formato de data que o diálogo usa).
      setConsultas((prev) =>
        prev.map((c) =>
          c.id === consulta.id
            ? { ...c, data: `${novaData} 00:00:00.000Z`, hora_inicio: novaHora, hora_fim: horaFim }
            : c,
        ),
      )
      const atualizada = await consultasService.update(consulta.id, {
        data: `${novaData} 00:00:00.000Z`,
        hora_inicio: novaHora,
        hora_fim: horaFim,
      })
      if (avisos.length > 0) {
        toast({
          title: 'Consulta movida (com aviso de agenda)',
          description: `${formatDateBr(novaData)} ${novaHora}–${horaFim}. O aviso ficou registrado no log de auditoria.`,
        })
      } else {
        toast({
          title: 'Consulta movida',
          description: `${formatDateBr(novaData)} ${novaHora}–${horaFim}.`,
        })
      }
      // Atualiza a consulta selecionada se for a mesma (grade reflete o novo lugar)
      setSelectedConsulta((prev) =>
        prev && prev.id === atualizada.id
          ? { ...prev, data: atualizada.data, hora_inicio: novaHora, hora_fim: horaFim }
          : prev,
      )
      recarregarAgenda()
    } catch (err: any) {
      // Desfaz o otimista: a consulta volta para o lugar original na grade
      setConsultas((prev) =>
        prev.map((c) =>
          c.id === consulta.id
            ? {
                ...c,
                data: consulta.data,
                hora_inicio: consulta.hora_inicio,
                hora_fim: consulta.hora_fim,
              }
            : c,
        ),
      )
      toast({
        title: 'Não foi possível mover a consulta',
        description: getErrorMessage(err),
        variant: 'destructive',
      })
    }
  }

  // Botão "Novo Agendamento" do topo: hoje se estiver na semana exibida, senão a segunda
  const dataNovoAgendamento = weekDays.includes(hoje) ? hoje : weekStart

  // Informação de cada dia para a grade
  const diasGrade: AgendaDiaInfo[] = useMemo(
    () =>
      weekDays.map((dia) => {
        const st = getDiaStatus(dia)
        return {
          data: dia,
          isHoje: dia === hoje,
          consultas: consultasPorDia[dia] || [],
          bloqueado: st.bloqueado,
          isFds: st.isFds,
          desbloqueadoFds: Boolean(st.weekendUnlocked),
          motivoBloqueio: st.dayBlockRecord?.motivo,
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [weekDays, consultasPorDia, bloqueiosPorDia, weekendDefaultBlocked, hoje],
  )

  const selectedPac = selectedConsulta?.expand?.paciente

  /**
   * Consultas marcadas por volta de 5 dias antes do aniversário do paciente
   * (janela 3–7): a recepção aproveita a consulta que já vai acontecer para
   * parabenizar. Cobre a semana exibida e a seguinte, para o aviso aparecer
   * mesmo que o aniversário caia fora da semana na tela.
   */
  const consultasComAvisoAniversario = useMemo(() => {
    const agora = new Date()
    return consultas.filter((c) => aniversarioAvisoParaConsulta(c, agora) !== null)
  }, [consultas])

  const avisoConsultaSelecionada = useMemo(
    () => (selectedConsulta ? aniversarioAvisoParaConsulta(selectedConsulta, new Date()) : null),
    [selectedConsulta],
  )

  /**
   * Aniversariantes numa janela de 5 dias para trás e 5 para frente.
   * Quem fez aniversário ontem ainda dá tempo de parabenizar; quem faz na
   * semana que vem dá tempo de preparar. Ficam separados em três faixas.
   */
  const aniversariantes = useMemo(() => {
    const itens = pacientes
      .map((p) => ({ p, janela: aniversarioNaJanela(p.data_nascimento, new Date(), 5, 5) }))
      .filter((x): x is { p: Paciente; janela: NonNullable<typeof x.janela> } => x.janela !== null)
      .sort((a, b) => a.janela.offset - b.janela.offset)

    return {
      recentes: itens.filter((x) => x.janela.offset < 0),
      hoje: itens.filter((x) => x.janela.offset === 0),
      proximos: itens.filter((x) => x.janela.offset > 0),
      total: itens.length,
    }
  }, [pacientes])

  return (
    <div className="space-y-6 pb-16 md:pb-8">
      {/* Header controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <div data-tour="ag-titulo">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
            <CalendarIcon className="w-6 h-6 text-marca-vermelho" />
            Agenda da Semana
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            {formatDateBr(weekStart)} a {formatDateBr(weekEnd)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            data-tour="ag-setas"
            className="flex items-center bg-slate-100 rounded-lg p-1 border border-slate-200"
          >
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setDiaRef(addDaysToDate(diaRef, -7))}
              title="Semana anterior"
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            {/* Calendário em português: o campo nativo do navegador insiste
                no formato americano (mm/dd), então a data é escolhida aqui.
                O dia tocado vira a referência; a semana é a que o contém. */}
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2 text-xs sm:text-sm font-semibold text-slate-700 whitespace-nowrap"
                  title="Escolher o dia pelo calendário"
                >
                  <CalendarIcon className="w-3.5 h-3.5 mr-1.5 text-marca-vermelho" />
                  {formatDateBr(diaRef)}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="center">
                <Calendar
                  mode="single"
                  locale={ptBR}
                  selected={dataDeChave(diaRef)}
                  defaultMonth={dataDeChave(diaRef)}
                  onSelect={(d) => {
                    if (d) setDiaRef(chaveDeData(d))
                  }}
                  autoFocus
                />
              </PopoverContent>
            </Popover>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setDiaRef(addDaysToDate(diaRef, 7))}
              title="Próxima semana"
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setDiaRef(hoje)}
            className="text-xs h-9"
          >
            Semana atual
          </Button>

          {!isLeitura && (
            <Button
              data-tour="ag-novo"
              size="sm"
              className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white h-9 text-xs"
              onClick={() => handleNovoAgendamento(dataNovoAgendamento)}
            >
              <Plus className="w-4 h-4 mr-1" />
              Novo Agendamento
            </Button>
          )}
        </div>
      </div>

      {/* Painel de aniversariantes: últimos 5 dias, hoje e próximos 5 dias */}
      {aniversariantes.total > 0 && (
        <div className="rounded-xl border border-pink-200 bg-pink-50 px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-pink-100 text-pink-600 flex items-center justify-center shrink-0">
              <Cake className="w-4 h-4" />
            </div>
            <p className="text-sm font-bold text-pink-900">Aniversariantes</p>
            <span className="text-[11px] text-pink-600">
              de {formatDateBr(addDaysToDate(hoje, -5))} a {formatDateBr(addDaysToDate(hoje, 5))}
            </span>
            {aniversariantes.hoje.length > 0 && <BadgeAniversarianteHoje className="ml-auto" />}
          </div>

          <div className="mt-2.5 space-y-2">
            <FaixaAniversario
              titulo="Já passaram (últimos 5 dias)"
              cor="text-slate-600"
              itens={aniversariantes.recentes}
              onAbrir={(id) => navigate(`/pacientes/${id}/prontuario`)}
              enviados={idsEnviadosAniversario}
              onEnviar={isLeitura ? undefined : enviarParabens}
              onDesfazerEnvio={isLeitura ? undefined : desfazerParabens}
            />
            <FaixaAniversario
              titulo="Hoje"
              cor="text-pink-700"
              itens={aniversariantes.hoje}
              onAbrir={(id) => navigate(`/pacientes/${id}/prontuario`)}
              enviados={idsEnviadosAniversario}
              onEnviar={isLeitura ? undefined : enviarParabens}
              onDesfazerEnvio={isLeitura ? undefined : desfazerParabens}
            />
            <FaixaAniversario
              titulo="Próximos 5 dias"
              cor="text-pink-700"
              itens={aniversariantes.proximos}
              onAbrir={(id) => navigate(`/pacientes/${id}/prontuario`)}
              enviados={idsEnviadosAniversario}
              onEnviar={isLeitura ? undefined : enviarParabens}
              onDesfazerEnvio={isLeitura ? undefined : desfazerParabens}
            />
          </div>

          {/* Aviso: consultas marcadas ~5 dias antes do aniversário do paciente */}
          <AvisosConsultaAniversario
            consultas={consultasComAvisoAniversario}
            onAbrirConsulta={(c) => {
              setSelectedConsulta(c)
              setStatusDialogOpen(true)
            }}
          />
        </div>
      )}

      {/* Grade semanal de horários (estilo calendário) */}
      {loading ? (
        <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
          <div className="w-8 h-8 border-3 border-marca-vermelho border-t-transparent rounded-full animate-spin mx-auto mb-2" />
          <p className="text-xs text-slate-500">Carregando agenda...</p>
        </div>
      ) : (
        <AgendaGrade
          dias={diasGrade}
          horarioInicio={config?.horario_inicio || '08:00'}
          horarioFim={config?.horario_fim || '18:00'}
          intervaloMinutos={config?.intervalo_minutos || 30}
          onOpenConsulta={(c) => {
            setSelectedConsulta(c)
            setStatusDialogOpen(true)
          }}
          onNovoAgendamento={handleNovoAgendamento}
          onToggleBloqueio={setBlockTarget}
          somenteLeitura={isLeitura}
          onArrastarSoltar={handleArrastarSoltar}
        />
      )}

      {/*
        Legenda da agenda: cada item mostra o MESMO desenho do bloco real
        (fundo + borda da cor do status em AgendaGrade/blockStyle), para a cor
        da legenda não voltar a divergir da cor do bloco na grade.
      */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-slate-500">
        <span className="flex items-center gap-1">
          <Clock className="w-3.5 h-3.5 text-marca-vermelho" />
          Horário da clínica: {config?.horario_inicio || '08:00'} às{' '}
          {config?.horario_fim || '18:00'}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 h-2.5 rounded-sm border bg-amber-50 border-amber-400 inline-block" />
          Agendada
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 h-2.5 rounded-sm border bg-emerald-50 border-emerald-400 inline-block" />
          Confirmada
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 h-2.5 rounded-sm border bg-blue-50 border-blue-400 inline-block" />
          Realizada
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 h-2.5 rounded-sm border bg-rose-50 border-rose-400 inline-block" />
          Faltou
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-3.5 h-2.5 rounded-sm border bg-slate-50 border-slate-200 inline-block" />
          Cancelada
        </span>
        <span className="flex items-center gap-1">
          <span className="w-3.5 h-2.5 rounded-sm bg-slate-100 inline-block" />
          Dia bloqueado
        </span>
      </div>

      {/* Block Day Dialog */}
      <Dialog open={blockTarget !== null} onOpenChange={(o) => !o && setBlockTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {alvoStatus?.bloqueado ? 'Desbloquear Dia' : 'Bloquear Dia Inteiro'}
            </DialogTitle>
            <DialogDescription>
              {alvoStatus?.bloqueado
                ? `Deseja liberar o dia ${formatDateBr(blockTarget || '')} para novos agendamentos de consultas?`
                : `Ao bloquear o dia ${formatDateBr(blockTarget || '')}, os novos agendamentos desse dia vão aparecer com aviso.`}
            </DialogDescription>
          </DialogHeader>

          {!alvoStatus?.bloqueado && (
            <div className="space-y-3 py-2">
              <label className="text-xs font-medium text-slate-700">Motivo do Bloqueio:</label>
              <Input
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder="Ex.: Feriado municipal, curso do dentista, folga"
              />
            </div>
          )}

          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setBlockTarget(null)} disabled={blockLoading}>
              Cancelar
            </Button>
            <Button
              className={
                alvoStatus?.bloqueado
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-amber-600 hover:bg-amber-700 text-white'
              }
              onClick={handleToggleBlockDay}
              disabled={blockLoading}
            >
              {blockLoading
                ? 'Processando...'
                : alvoStatus?.bloqueado
                  ? 'Confirmar Desbloqueio'
                  : 'Confirmar Bloqueio do Dia'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Consulta details / status Dialog */}
      <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Consulta</DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-1">
                <p className="font-medium text-slate-900">
                  {selectedPac?.nome || 'Paciente não identificado'}
                </p>
                {selectedConsulta && (
                  <p className="text-xs text-slate-500">
                    {formatDateBr(selectedConsulta.data)} · {selectedConsulta.hora_inicio} às{' '}
                    {selectedConsulta.hora_fim} ·{' '}
                    {nomesTiposAtendimento(selectedConsulta) || 'Procedimento odontológico'}
                  </p>
                )}
                {selectedConsulta && <StatusConsultaBadge status={selectedConsulta.status} />}
              </div>
            </DialogDescription>
          </DialogHeader>

          {/* Aviso de aniversário ~5 dias depois da consulta */}
          {avisoConsultaSelecionada && (
            <AvisoConsultaAniversarioLinha
              diasAntes={avisoConsultaSelecionada.diasAntes}
              dataAniversario={avisoConsultaSelecionada.dataAniversario}
            />
          )}

          {selectedConsulta && (selectedPac?.telefone || selectedPac?.id) && (
            <div className="flex flex-wrap gap-2">
              {!isLeitura && selectedPac?.telefone && (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                  onClick={() => handleOpenWhatsApp(selectedConsulta)}
                >
                  <MessageCircle className="w-3.5 h-3.5 mr-1" />
                  WhatsApp
                </Button>
              )}
              {selectedPac?.telefone && (
                <span className="text-xs text-slate-500 flex items-center gap-1 self-center">
                  <Phone className="w-3 h-3 text-slate-400" />
                  {selectedPac.telefone}
                </span>
              )}
              {selectedPac?.id && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="text-xs bg-slate-100 hover:bg-slate-200"
                  onClick={() => navigate(`/pacientes/${selectedPac.id}/prontuario`)}
                >
                  <FileEdit className="w-3.5 h-3.5 mr-1 text-slate-600" />
                  Prontuário
                </Button>
              )}
              {!isLeitura && selectedPac?.id && (
                <Button
                  variant="secondary"
                  size="sm"
                  className="text-xs bg-slate-100 hover:bg-slate-200"
                  onClick={() => {
                    const pacienteAtual = pacientes.find((p) => p.id === selectedPac.id) || null
                    setPacienteEdicao(pacienteAtual)
                    setPacienteEdicaoOpen(true)
                  }}
                >
                  <UserCog className="w-3.5 h-3.5 mr-1 text-slate-600" />
                  Dados do paciente
                </Button>
              )}
              {!isLeitura && (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="text-xs bg-slate-100 hover:bg-slate-200"
                    onClick={() => {
                      setStatusDialogOpen(false)
                      setEditarOpen(true)
                    }}
                  >
                    <Pencil className="w-3.5 h-3.5 mr-1 text-slate-600" />
                    Editar consulta
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="text-xs bg-slate-100 hover:bg-slate-200"
                    onClick={() => {
                      setStatusDialogOpen(false)
                      setRemarcarOpen(true)
                    }}
                  >
                    <CalendarClock className="w-3.5 h-3.5 mr-1 text-slate-600" />
                    Remarcar
                  </Button>
                </>
              )}
            </div>
          )}

          {/* Ação principal: o paciente chegou. Marca como realizada e já abre
              o prontuário para registrar odontograma, evolução e receita. */}
          {isLeitura && (
            <p className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              Perfil somente leitura: os status da consulta não podem ser alterados.
            </p>
          )}
          {!isLeitura && (
            <>
              <Button
                className="w-full justify-start bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white h-11"
                disabled={statusLoading}
                onClick={() => handleClienteVeio(selectedConsulta)}
              >
                <UserCheck className="w-4 h-4 mr-2" />
                <span className="text-left leading-tight">
                  Paciente veio — abrir prontuário
                  <span className="block text-[10px] font-normal opacity-80">
                    Marca como realizada e vai direto para o atendimento
                  </span>
                </span>
              </Button>

              <p className="text-xs font-medium text-slate-600">Alterar status</p>
              <div className="grid grid-cols-1 gap-2">
                <Button
                  variant="outline"
                  className="justify-start border-emerald-200 text-emerald-800 hover:bg-emerald-50"
                  onClick={() => handleUpdateStatus('confirmada')}
                >
                  <CheckCircle2 className="w-4 h-4 mr-2 text-emerald-600" />
                  Confirmada
                </Button>
                <Button
                  variant="outline"
                  className="justify-start border-blue-200 text-blue-800 hover:bg-blue-50"
                  onClick={() => handleUpdateStatus('realizada')}
                >
                  <CheckCircle2 className="w-4 h-4 mr-2 text-blue-600" />
                  Realizada (Concluída)
                </Button>
                <Button
                  variant="outline"
                  className="justify-start border-slate-200 text-slate-700 hover:bg-slate-50"
                  onClick={() => handleUpdateStatus('agendada')}
                >
                  <Clock className="w-4 h-4 mr-2 text-slate-500" />
                  Agendada (Pendente)
                </Button>
                <Button
                  variant="outline"
                  className="justify-start border-amber-200 text-amber-800 hover:bg-amber-50"
                  onClick={() => handleUpdateStatus('faltou')}
                >
                  <AlertTriangle className="w-4 h-4 mr-2 text-amber-600" />
                  Paciente Faltou
                </Button>
                <Button
                  variant="outline"
                  className="justify-start border-red-200 text-red-800 hover:bg-red-50"
                  onClick={() => handleUpdateStatus('cancelada')}
                >
                  <XCircle className="w-4 h-4 mr-2 text-red-600" />
                  Cancelada
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* C3 — Remarcar consulta: nova data/hora, mesmo id e status.
          RÁPIDO: recebe as consultas e os bloqueios da semana já em memória —
          o diálogo calcula os avisos localmente, sem tocar no backend. */}
      <DialogRemarcar
        open={remarcarOpen}
        consulta={selectedConsulta}
        config={config}
        consultasSemana={consultas}
        bloqueiosSemana={bloqueios}
        onOpenChange={setRemarcarOpen}
        onSucesso={(atualizada, comAviso) => {
          setRemarcarOpen(false)
          toast({
            title: comAviso
              ? 'Consulta remarcada (com aviso de agenda)'
              : 'Consulta remarcada com sucesso!',
            description: comAviso ? 'O aviso ficou registrado no log de auditoria.' : undefined,
          })
          // Atualização otimista: a grade mostra o novo horário NA HORA, sem
          // esperar a recarga da semana. selectedConsulta também, para o
          // diálogo de detalhes não mostrar o horário velho se reabrir.
          setConsultas((prev) =>
            prev.map((c) =>
              c.id === atualizada.id
                ? {
                    ...c,
                    data: atualizada.data,
                    hora_inicio: atualizada.hora_inicio,
                    hora_fim: atualizada.hora_fim,
                  }
                : c,
            ),
          )
          setSelectedConsulta((prev) =>
            prev && prev.id === atualizada.id
              ? {
                  ...prev,
                  data: atualizada.data,
                  hora_inicio: atualizada.hora_inicio,
                  hora_fim: atualizada.hora_fim,
                }
              : prev,
          )
          recarregarAgenda()
        }}
      />

      {/* Edição da consulta — tela única de "mudar o agendamento": procedimento,
          duração, data e horário. Mesmo id e status (não vira falta), aviso
          nunca recusa (regra 06/12), toast único aqui na página. A recepção
          também pode editar — a permissão é da tela, não do cargo. */}
      <DialogEditarConsulta
        open={editarOpen}
        consulta={selectedConsulta}
        config={config}
        tipos={tiposAtendimento}
        consultasSemana={consultas}
        bloqueiosSemana={bloqueios}
        onOpenChange={setEditarOpen}
        onSucesso={(atualizada, comAviso) => {
          setEditarOpen(false)
          toast({
            title: comAviso
              ? 'Consulta editada (com aviso de agenda)'
              : 'Consulta editada com sucesso!',
            description: comAviso ? 'O aviso ficou registrado no log de auditoria.' : undefined,
          })
          // Atualização otimista: procedimento, duração e horário novos NA HORA
          // na grade, sem esperar a recarga da semana.
          setConsultas((prev) =>
            prev.map((c) =>
              c.id === atualizada.id
                ? {
                    ...c,
                    tipo_atendimento: atualizada.tipo_atendimento,
                    data: atualizada.data,
                    hora_inicio: atualizada.hora_inicio,
                    hora_fim: atualizada.hora_fim,
                    duracao_minutos: atualizada.duracao_minutos,
                  }
                : c,
            ),
          )
          setSelectedConsulta((prev) =>
            prev && prev.id === atualizada.id
              ? {
                  ...prev,
                  tipo_atendimento: atualizada.tipo_atendimento,
                  data: atualizada.data,
                  hora_inicio: atualizada.hora_inicio,
                  hora_fim: atualizada.hora_fim,
                  duracao_minutos: atualizada.duracao_minutos,
                }
              : prev,
          )
          recarregarAgenda()
        }}
      />

      {/* Edição dos DADOS DO PACIENTE a partir da consulta — o mesmo diálogo
          da tela Pacientes. Toast único aqui na página; a grade e o diálogo
          de detalhes mostram o telefone novo sem recarregar a página. */}
      <DialogPaciente
        open={pacienteEdicaoOpen}
        paciente={pacienteEdicao}
        onOpenChange={setPacienteEdicaoOpen}
        onSalvo={(salvo) => {
          setPacienteEdicaoOpen(false)
          toast({
            title: 'Dados do paciente atualizados!',
            description: salvo.nome,
          })
          // Atualização leve: o paciente novo entra na lista em memória (a
          // grade usa expand.paciente dela) e o diálogo de detalhes passa a
          // mostrar telefone/endereço novos imediatamente.
          setPacientes((prev) =>
            prev.some((p) => p.id === salvo.id)
              ? prev.map((p) => (p.id === salvo.id ? salvo : p))
              : [...prev, salvo],
          )
          // A grade e o tooltip leem expand.paciente de cada consulta.
          setConsultas((prev) =>
            prev.map((c) =>
              c.expand?.paciente?.id === salvo.id
                ? { ...c, expand: { ...c.expand, paciente: salvo } }
                : c,
            ),
          )
          setSelectedConsulta((prev) =>
            prev && prev.expand?.paciente?.id === salvo.id
              ? {
                  ...prev,
                  expand: { ...prev.expand, paciente: salvo },
                }
              : prev,
          )
        }}
        onErro={(title, description) => toast({ title, description, variant: 'destructive' })}
      />

      {/* Pós-realização: abrir prontuário ou deixar para depois (só dentista/admin) */}
      <Dialog
        open={posRealizada !== null}
        onOpenChange={(o) => {
          if (!o) setPosRealizada(null)
        }}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-marca-vermelho" />
              Registrar atendimento
            </DialogTitle>
            <DialogDescription>
              Consulta marcada como realizada. Quer registrar agora a evolução/procedimentos no
              prontuário do paciente?
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setPosRealizada(null)}>
              Depois
            </Button>
            <Button
              className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
              onClick={() => {
                const destino = posRealizada?.navigateTo
                setPosRealizada(null)
                if (destino) navigate(destino)
              }}
            >
              <FileEdit className="w-4 h-4 mr-1" />
              Abrir prontuário
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Passo a passo guiado (1ª visita abre sozinho; "?" reabre sempre) */}
      <TourGuiado tela="agenda" rotulo="da agenda" pronto={!loading} passos={PASSOS_AGENDA} />
    </div>
  )
}
