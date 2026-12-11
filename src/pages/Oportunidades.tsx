import React, { useState, useEffect, useMemo } from 'react'
import {
  orcamentosService,
  pacientesService,
  consultasService,
  prontuariosService,
  mensagensAutomaticasService,
  configuracoesService,
  tiposAtendimentoService,
  procedimentosService,
} from '@/services/clinica'
import {
  agruparConsultasPorPaciente,
  agruparOrcamentosPorPaciente,
  dadosMensagemDe,
  textoOportunidadePreenchido,
  type IndiceMensagens,
} from '@/lib/mensagensPaciente'
import {
  preencherMensagem,
  TEXTO_ANIVERSARIO_PADRAO,
  TEXTO_FALTAS_RECORRENTES_PADRAO,
} from '@/lib/mensagens'
import {
  Paciente,
  Consulta,
  Orcamento,
  Prontuario,
  TipoAtendimento,
  Procedimento,
  MensagemAutomatica,
  ClinicaConfig,
} from '@/types'
import {
  calcularOportunidades,
  calcularFaltasRecorrentes,
  calcularOrigemPacientes,
  calcularRetornosAgendar,
  TipoOportunidade,
  tituloLista,
  descricaoLista,
  totalOportunidades,
  mensagensDasOportunidades,
  TIPOS_OPORTUNIDADE,
  type Oportunidade,
} from '@/lib/oportunidades'
import { ColunaFaltasRecorrentes } from '@/components/oportunidades/ColunaFaltasRecorrentes'
import { ColunaOrigemPacientes } from '@/components/oportunidades/ColunaOrigemPacientes'
import { ColunaRetornosAgendar } from '@/components/oportunidades/ColunaRetornosAgendar'
import { aniversarioDePaciente } from '@/lib/aniversario'
import { createWhatsAppUrl } from '@/lib/formatters'
import { Copy, MessageCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { OportunidadeColuna } from '@/components/oportunidades/OportunidadeColuna'
import { MensagensOportunidadesDialog } from '@/components/oportunidades/MensagensOportunidadesDialog'
import { PacienteAvatar } from '@/components/PacienteAvatar'
import { useAuth } from '@/contexts/AuthContext'
import {
  Target,
  CalendarX,
  UserX,
  Clock,
  Wallet,
  PhoneOff,
  Cake,
  RotateCcw,
  MessageSquare,
  ChevronRight,
  CalendarX2,
  Compass,
  CalendarClock,
} from 'lucide-react'
import { TourGuiado, PassoTour } from '@/components/tour/TourGuiado'
import { useToast } from '@/hooks/use-toast'

/**
 * Passos do tour das Oportunidades (texto final do dono, 11/12/2026).
 *
 * O passo do WhatsApp acontece DENTRO do painel da lista — no celular, onde a
 * lista vive sobreposta o tour abre o painel e trava o Radix. O passo de
 * mensagens aponta o botão que abre a edição do texto (só a equipe vê esse
 * botão; a conta `leitura` não pode gravar).
 */
const PASSOS_OPORTUNIDADES: PassoTour[] = [
  {
    alvo: 'op-listas',
    texto:
      'Cada lista é um motivo de contato: retorno vencido, faltou, sumiu há 6 meses, planejamento parado.',
  },
  {
    alvo: 'op-contador',
    texto: 'Quantos pacientes estão naquela situação hoje. Muda sozinho conforme o app atualiza.',
  },
  {
    alvo: 'op-whats',
    texto: 'Abre a conversa com a mensagem pronta daquela lista.',
    dentroDoDialogo: true,
  },
  {
    alvo: 'op-mensagens-botao',
    texto: 'Aqui você ajusta o texto de cada lista, o mesmo que vai para o paciente.',
    somenteEquipe: true,
  },
  {
    alvo: 'op-aniversariantes',
    texto: 'Lista separada, pronta para o dia.',
  },
]

/** Lista usada quando nenhuma tem paciente com telefone (o passo não fica no vazio). */
const LISTA_DO_TOUR: TipoOportunidade = 'planejamento_aberto'

const ICONE_POR_TIPO: Record<TipoOportunidade, React.ElementType> = {
  planejamento_aberto: Wallet,
  retorno_vencido: RotateCcw,
  faltou: UserX,
  cancelou: CalendarX,
  sem_voltar_6m: Clock,
  sem_telefone: PhoneOff,
}

/** Cartão de resumo de uma lista: no celular abre o painel da lista, no desktop rola até a coluna. */
const CardResumo: React.FC<{
  tipo: TipoOportunidade
  quantidade: number
  onAbrir: () => void
}> = ({ tipo, quantidade, onAbrir }) => {
  const Icone = ICONE_POR_TIPO[tipo]
  const rotulo = tituloLista(tipo)
  const corpo = (
    <Card className="border-slate-200 shadow-sm bg-white hover:border-marca-vermelho/50 transition-colors h-full">
      <CardContent className="p-4 flex items-center justify-between gap-2">
        <div className="min-w-0" data-tour="op-contador">
          <p className="text-[11px] leading-tight text-slate-500 font-medium">{rotulo}</p>
          <h3 className="text-xl font-bold text-slate-900 mt-0.5">{quantidade}</h3>
        </div>
        <div className="w-9 h-9 rounded-lg bg-marca-vermelho-claro flex items-center justify-center text-marca-vermelho shrink-0">
          <Icone className="w-5 h-5" />
        </div>
        <ChevronRight className="w-4 h-4 text-slate-400 lg:hidden" />
      </CardContent>
    </Card>
  )
  return (
    <>
      {/* Celular: abre o painel sobreposto com a lista de pacientes */}
      <button
        type="button"
        onClick={onAbrir}
        aria-label={`Abrir a lista ${rotulo} — ${quantidade} paciente${quantidade === 1 ? '' : 's'}`}
        className="w-full text-left lg:hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-vermelho"
      >
        {corpo}
      </button>
      {/* Desktop: rola até a coluna correspondente */}
      <a href={`#lista-${tipo}`} className="hidden lg:block" title={`Ir para a lista: ${rotulo}`}>
        {corpo}
      </a>
    </>
  )
}

export const OportunidadesPage: React.FC = () => {
  const { toast } = useToast()
  const { isLeitura } = useAuth()

  const [pacientes, setPacientes] = useState<Paciente[]>([])
  const [consultas, setConsultas] = useState<Consulta[]>([])
  const [orcamentos, setOrcamentos] = useState<Orcamento[]>([])
  const [prontuarios, setProntuarios] = useState<Prontuario[]>([])
  const [mensagens, setMensagens] = useState<MensagemAutomatica[]>([])
  const [config, setConfig] = useState<ClinicaConfig | null>(null)
  const [tipos, setTipos] = useState<TipoAtendimento[]>([])
  const [procedimentos, setProcedimentos] = useState<Procedimento[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [dialogAberto, setDialogAberto] = useState<boolean>(false)
  /** Lista aberta no painel sobreposto do celular (null = fechado) */
  const [tipoAberto, setTipoAberto] = useState<TipoOportunidade | null>(null)
  /** Painel de aniversariantes da semana (celular) */
  const [painelAniversariantes, setPainelAniversariantes] = useState<boolean>(false)
  /** Painel de faltas/desmarcações repetidas (celular) */
  const [painelFaltas, setPainelFaltas] = useState<boolean>(false)
  /** Painel de origem dos pacientes (celular) */
  const [painelOrigem, setPainelOrigem] = useState<boolean>(false)
  /** Painel de retornos a agendar (celular) */
  const [painelRetornos, setPainelRetornos] = useState<boolean>(false)
  /**
   * Painel preso pelo tour: enquanto o passo acontece dentro do painel da
   * lista (o do celular), quem fecha e abre é o tour — sem isso o toque fora
   * ou o Esc fecham o painel e o recorte fica apontando para o vazio.
   */
  const [painelTravado, setPainelTravado] = useState<boolean>(false)

  const carregarDados = async () => {
    // Carga enxuta: só os campos que as listas usam, sem expand (os nomes saem
    // de pacientes/tipos/procedimentos já carregados aqui ao lado).
    const [pacs, cons, orcs, pronts, tps, procs] = await Promise.all([
      pacientesService.getAllParaOportunidades(),
      consultasService.getAllParaOportunidades(),
      orcamentosService.getAllParaOportunidades(),
      prontuariosService.getAllParaOportunidades(),
      tiposAtendimentoService.getAll(),
      procedimentosService.getAll(),
    ])
    setPacientes(pacs)
    setConsultas(cons)
    setOrcamentos(orcs)
    setProntuarios(pronts)
    setTipos(tps)
    setProcedimentos(procs)
  }

  /** Mensagens de contato e configuração: de onde saem {clinica}, {dentista}, {telefone}. */
  const carregarMensagens = async () => {
    const [msgs, cfg] = await Promise.all([
      mensagensAutomaticasService.getAll(),
      configuracoesService.getConfigs(),
    ])
    setMensagens(msgs)
    setConfig(cfg)
  }

  useEffect(() => {
    let alive = true
    const load = async () => {
      setLoading(true)
      try {
        await Promise.all([carregarDados(), carregarMensagens()])
      } catch (err: any) {
        if (!alive) return
        toast({
          title: 'Erro ao carregar oportunidades',
          description: err?.message || 'Tente novamente.',
          variant: 'destructive',
        })
      } finally {
        if (alive) setLoading(false)
      }
    }
    load()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const funis = React.useMemo(
    () => calcularOportunidades(pacientes, consultas, orcamentos, prontuarios),
    [pacientes, consultas, orcamentos, prontuarios],
  )
  // Faltas/desmarcações repetidas: 3 ou mais nos últimos 12 meses (calculada
  // direto das consultas, sem migração, visível a admin e recepção).
  const faltasRecorrentes = React.useMemo(
    () => calcularFaltasRecorrentes(consultas, pacientes),
    [consultas, pacientes],
  )
  // Origem dos pacientes: contagem por "como chegou", a partir dos pacientes
  // (sem migração, visível a admin e recepção).
  const origens = React.useMemo(() => calcularOrigemPacientes(pacientes), [pacientes])
  // Retornos a agendar: última consulta de um tipo com intervalo configurado
  // (retorno_dias_padrao) passou desse intervalo e nada desse tipo marcado à frente.
  const retornosAgendar = React.useMemo(
    () => calcularRetornosAgendar(consultas, pacientes, tipos),
    [consultas, pacientes, tipos],
  )
  const total = totalOportunidades(funis) + faltasRecorrentes.length
  const tiposOrdenados = TIPOS_OPORTUNIDADE

  /** Mensagem em uso de cada lista, lida da coleção. */
  const mensagensPorTipo = React.useMemo(() => mensagensDasOportunidades(mensagens), [mensagens])

  /** Índices O(1) uma vez por tela: dados das variáveis novas sem N+1. */
  const indiceMensagens = React.useMemo<IndiceMensagens>(() => {
    const { passadasPorPaciente, futurasPorPaciente } = agruparConsultasPorPaciente(consultas)
    const tiposPorId = new Map(tipos.map((t) => [t.id, t.nome]))
    return {
      passadasPorPaciente,
      futurasPorPaciente,
      orcamentosPorPaciente: agruparOrcamentosPorPaciente(orcamentos),
      tiposPorId,
      procedimentosPorId: new Map(procedimentos.map((p) => [p.id, p.nome])),
      idadeDe: (p) => aniversarioDePaciente(p.data_nascimento)?.idade ?? null,
    }
  }, [consultas, orcamentos, tipos, procedimentos])

  const pacientesPorId = React.useMemo(() => {
    const mapa = new Map<string, Paciente>()
    for (const p of pacientes) mapa.set(p.id, p)
    return mapa
  }, [pacientes])

  /** Clínica/dentista/CRO/telefone: de onde saem {clinica}, {dentista}, {dentista_cro}, {telefone}. */
  const extrasMensagem = React.useMemo(
    () => ({
      clinica: config?.nome_clinica,
      dentista: config?.dentista_nome,
      dentistaCro: config?.dentista_cro,
      telefone: config?.telefone_clinica,
    }),
    [config],
  )

  /** Paciente real para a prévia do diálogo de edição (o 1º de Planejamentos em aberto). */
  const pacienteExemplo = React.useMemo(() => {
    for (const tipo of TIPOS_OPORTUNIDADE) {
      const id = funis[tipo][0]?.pacienteId
      if (id) return pacientesPorId.get(id) || null
    }
    return null
  }, [funis, pacientesPorId])

  /**
   * Texto de cada oportunidade com TODAS as variáveis preenchidas — o mesmo
   * caminho da prévia do diálogo (dadosMensagemDe), agora também no envio real
   * (WhatsApp e copiar) e na mensagem de exemplo do cabeçalho da coluna.
   */
  const textosPreenchidos = React.useMemo(() => {
    const porTipo: Record<TipoOportunidade, Map<string, string>> = {
      planejamento_aberto: new Map(),
      retorno_vencido: new Map(),
      faltou: new Map(),
      cancelou: new Map(),
      sem_voltar_6m: new Map(),
      sem_telefone: new Map(),
    }
    for (const tipo of TIPOS_OPORTUNIDADE) {
      const modelo = mensagensPorTipo[tipo]
      if (!modelo || !(modelo.texto || '').trim()) continue
      for (const op of funis[tipo]) {
        porTipo[tipo].set(
          op.pacienteId,
          textoOportunidadePreenchido(
            op,
            modelo.texto,
            pacientesPorId,
            indiceMensagens,
            extrasMensagem,
          ),
        )
      }
    }
    return porTipo
  }, [funis, mensagensPorTipo, pacientesPorId, indiceMensagens, extrasMensagem])

  /**
   * Faltas recorrentes: mensagem em uso (a ativa de mensagens_automaticas, ou o
   * texto aprovado) e o texto de cada paciente com {faltas_total} preenchido.
   */
  const mensagemFaltas = React.useMemo(() => {
    const ativa = mensagens.find((m) => m.finalidade === 'faltas_recorrentes' && m.ativo)
    return ativa || null
  }, [mensagens])

  const textoFaltasEmUso = React.useMemo(() => {
    return (mensagemFaltas?.texto || '').trim() || TEXTO_FALTAS_RECORRENTES_PADRAO
  }, [mensagemFaltas])

  const textosFaltasPreenchidos = React.useMemo(() => {
    const mapa = new Map<string, string>()
    if (!textoFaltasEmUso.trim()) return mapa
    for (const f of faltasRecorrentes) {
      const paciente = pacientesPorId.get(f.pacienteId)
      const dados = paciente
        ? dadosMensagemDe(paciente, indiceMensagens, extrasMensagem)
        : { pacienteId: f.pacienteId, pacienteNome: f.pacienteNome, ...extrasMensagem }
      dados.faltasTotal = f.total
      mapa.set(f.pacienteId, preencherMensagem(textoFaltasEmUso, dados))
    }
    return mapa
  }, [faltasRecorrentes, textoFaltasEmUso, pacientesPorId, indiceMensagens, extrasMensagem])

  // Aniversariantes da semana (7 dias), mais próximos primeiro
  const aniversariantes = React.useMemo(
    () =>
      pacientes
        .map((p) => ({ p, aniv: aniversarioDePaciente(p.data_nascimento) }))
        .filter((x) => x.aniv !== null && x.aniv.diasAte <= 7)
        .sort((a, b) => a.aniv!.diasAte - b.aniv!.diasAte),
    [pacientes],
  )

  /** Mensagem de aniversário em uso (a ativa de mensagens_automaticas, ou o texto aprovado) */
  const textoAniversarioEmUso = React.useMemo(() => {
    const ativa = mensagens.find((m) => m.finalidade === 'aniversario' && m.ativo)
    return (ativa?.texto || '').trim() || TEXTO_ANIVERSARIO_PADRAO
  }, [mensagens])

  // Esqueleto: a tela fica usável na hora, as listas preenchem em seguida.
  if (loading) {
    return (
      <div className="space-y-6 pb-16 md:pb-8" aria-busy="true" aria-live="polite">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-200">
          <div>
            <div className="h-6 w-44 rounded bg-slate-200 animate-pulse" />
            <div className="h-3 w-72 mt-2 rounded bg-slate-100 animate-pulse" />
          </div>
          <div className="h-8 w-40 rounded bg-slate-100 animate-pulse" />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="h-3 w-24 rounded bg-slate-100 animate-pulse" />
              <div className="h-7 w-12 mt-2 rounded bg-slate-200 animate-pulse" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 items-start">
          {[0, 1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="hidden lg:block rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="h-3 w-32 rounded bg-slate-100 animate-pulse" />
              {[0, 1, 2].map((j) => (
                <div key={j} className="mt-3 h-16 rounded bg-slate-100 animate-pulse" />
              ))}
            </div>
          ))}
        </div>
        <p className="sr-only">Carregando oportunidades...</p>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-16 md:pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Target className="w-6 h-6 text-marca-vermelho" />
            Oportunidades
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Listas de pacientes para a recepção retomar o contato — cada lista com a sua mensagem
            pronta no WhatsApp
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {!isLeitura && (
            <Button
              data-tour="op-mensagens-botao"
              size="sm"
              variant="outline"
              className="text-xs h-8 border-slate-300"
              onClick={() => setDialogAberto(true)}
            >
              <MessageSquare className="w-3.5 h-3.5 mr-1" />
              Mensagens
            </Button>
          )}
          <Badge
            variant="outline"
            className="text-xs px-3 py-1 border-marca-vermelho/40 text-marca-vermelho bg-marca-vermelho-claro w-fit"
          >
            {total} oportunidade{total === 1 ? '' : 's'}
          </Badge>
        </div>
      </div>

      {/* Resumo — no celular cada cartão abre o painel da lista; no desktop rola até a coluna */}
      <div data-tour="op-listas" className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
        {tiposOrdenados.map((tipo) => {
          return (
            <CardResumo
              key={tipo}
              tipo={tipo}
              quantidade={funis[tipo].length}
              onAbrir={() => setTipoAberto(tipo)}
            />
          )
        })}
      </div>

      {/* Faltas e desmarcações repetidas — mesmo estilo das outras listas */}
      <button
        type="button"
        onClick={() => setPainelFaltas(true)}
        aria-label="Abrir a lista Faltas e desmarcações repetidas"
        className="w-full text-left lg:hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-vermelho"
      >
        <Card className="border-slate-200 shadow-sm bg-white hover:border-marca-vermelho/50 transition-colors">
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] leading-tight text-slate-500 font-medium">
                Faltas e desmarcações repetidas
              </p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">
                {faltasRecorrentes.length}
              </h3>
            </div>
            <div className="w-9 h-9 rounded-lg bg-marca-vermelho-claro flex items-center justify-center text-marca-vermelho shrink-0">
              <CalendarX2 className="w-5 h-5" />
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 lg:hidden" />
          </CardContent>
        </Card>
      </button>

      {/* Retornos a agendar — card do celular (desktop tem a coluna lá embaixo) */}
      <button
        type="button"
        onClick={() => setPainelRetornos(true)}
        aria-label="Abrir a lista Retornos a agendar"
        className="w-full text-left lg:hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-vermelho"
      >
        <Card className="border-slate-200 shadow-sm bg-white hover:border-marca-vermelho/50 transition-colors">
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] leading-tight text-slate-500 font-medium">
                Retornos a agendar
              </p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{retornosAgendar.length}</h3>
            </div>
            <div className="w-9 h-9 rounded-lg bg-sky-50 flex items-center justify-center text-sky-600 shrink-0">
              <CalendarClock className="w-5 h-5" />
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 lg:hidden" />
          </CardContent>
        </Card>
      </button>

      {/* Origem dos pacientes — relatório simples: contagem + % por origem */}
      <button
        type="button"
        onClick={() => setPainelOrigem(true)}
        aria-label="Abrir o relatório de origem dos pacientes"
        className="w-full text-left lg:hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-vermelho"
      >
        <Card className="border-slate-200 shadow-sm bg-white hover:border-marca-vermelho/50 transition-colors">
          <CardContent className="p-4 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] leading-tight text-slate-500 font-medium">
                Origem dos pacientes
              </p>
              <h3 className="text-xl font-bold text-slate-900 mt-0.5">{pacientes.length}</h3>
            </div>
            <div className="w-9 h-9 rounded-lg bg-marca-vermelho-claro flex items-center justify-center text-marca-vermelho shrink-0">
              <Compass className="w-5 h-5" />
            </div>
            <ChevronRight className="w-4 h-4 text-slate-400 lg:hidden" />
          </CardContent>
        </Card>
      </button>

      {/* Aniversariantes da semana — no celular, o cartão abre o painel com a lista */}
      {aniversariantes.length > 0 && (
        <>
          <button
            type="button"
            data-tour="op-aniversariantes"
            onClick={() => setPainelAniversariantes(true)}
            aria-label="Abrir a lista Aniversariantes da semana"
            className="w-full text-left lg:hidden rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-vermelho"
          >
            <Card className="border-pink-200 bg-pink-50/60 shadow-sm hover:border-pink-400 transition-colors">
              <CardContent className="p-4 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] leading-tight text-pink-700 font-medium">
                    Aniversariantes da semana
                  </p>
                  <h3 className="text-xl font-bold text-pink-900 mt-0.5">
                    {aniversariantes.length}
                  </h3>
                </div>
                <Cake className="w-5 h-5 text-pink-600 shrink-0" />
                <ChevronRight className="w-4 h-4 text-pink-400" />
              </CardContent>
            </Card>
          </button>

          <Card
            data-tour="op-aniversariantes"
            className="hidden lg:block border-pink-200 bg-pink-50/60 shadow-sm"
          >
            <CardContent className="p-4">
              <p className="text-sm font-bold text-pink-900 flex items-center gap-2">
                <Cake className="w-4 h-4 text-pink-600" />
                Aniversariantes da semana
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {aniversariantes.map(({ p, aniv }) => (
                  <a
                    key={p.id}
                    href={`/pacientes/${p.id}/prontuario`}
                    className="flex items-center gap-2 rounded-full bg-white border border-pink-200 pl-1 pr-3 py-1 hover:border-pink-400 transition-colors"
                    title={`Abrir prontuário de ${p.nome}`}
                  >
                    <PacienteAvatar paciente={p} className="w-6 h-6" textClassName="text-[9px]" />
                    <span className="text-xs font-semibold text-pink-900">{p.nome}</span>
                    <span className="text-[10px] text-pink-600">
                      {aniv!.ehHoje
                        ? 'hoje!'
                        : `em ${aniv!.diasAte} dia${aniv!.diasAte === 1 ? '' : 's'}`}
                    </span>
                  </a>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      )}

      {/* Desktop: colunas lado a lado */}
      <div className="hidden lg:grid grid-cols-2 xl:grid-cols-5 gap-4 items-start">
        {tiposOrdenados.map((tipo) => (
          <div key={tipo} id={`lista-${tipo}`} className="scroll-mt-6">
            <OportunidadeColuna
              tipo={tipo}
              titulo={tituloLista(tipo)}
              descricao={descricaoLista(tipo)}
              lista={funis[tipo]}
              mensagens={mensagensPorTipo}
              textosPreenchidos={textosPreenchidos[tipo]}
              podeEditar={!isLeitura}
              onEditarMensagem={() => setDialogAberto(true)}
            />
          </div>
        ))}
        <div id="lista-faltas-recorrentes" className="scroll-mt-6">
          <ColunaFaltasRecorrentes
            lista={faltasRecorrentes}
            mensagem={mensagemFaltas}
            textosPreenchidos={textosFaltasPreenchidos}
            podeEditar={!isLeitura}
            onEditarMensagem={() => setDialogAberto(true)}
          />
        </div>
        <div id="lista-origem-pacientes" className="scroll-mt-6">
          <ColunaOrigemPacientes
            lista={origens}
            totalPacientes={pacientes.length}
            pacientesPorId={pacientesPorId}
          />
        </div>
        <div id="lista-retornos-agendar" className="scroll-mt-6">
          <ColunaRetornosAgendar lista={retornosAgendar} />
        </div>
      </div>

      {/* Celular: painel sobreposto com a lista do card tocado */}
      <Sheet
        open={tipoAberto !== null}
        modal={!painelTravado}
        onOpenChange={(aberto) => {
          // Durante o passo do tour quem abre e fecha o painel é o tour.
          if (!aberto && painelTravado) return
          if (!aberto) setTipoAberto(null)
        }}
      >
        <SheetContent
          side="bottom"
          esconderOverlay={painelTravado}
          className="h-[88dvh] p-0 rounded-t-2xl flex flex-col"
          onInteractOutside={(e) => {
            if (painelTravado) e.preventDefault()
          }}
          onEscapeKeyDown={(e) => {
            if (painelTravado) e.preventDefault()
          }}
          onFocusOutside={(e) => {
            if (painelTravado) e.preventDefault()
          }}
        >
          {tipoAberto && (
            <div className="flex flex-col h-full min-h-0">
              <SheetTitle className="sr-only">{tituloLista(tipoAberto)}</SheetTitle>
              <SheetDescription className="sr-only">{descricaoLista(tipoAberto)}</SheetDescription>
              <div className="flex-1 min-h-0 overflow-y-auto p-3">
                <OportunidadeColuna
                  tipo={tipoAberto}
                  titulo={tituloLista(tipoAberto)}
                  descricao={descricaoLista(tipoAberto)}
                  lista={funis[tipoAberto]}
                  mensagens={mensagensPorTipo}
                  textosPreenchidos={textosPreenchidos[tipoAberto]}
                  podeEditar={!isLeitura}
                  onEditarMensagem={() => setDialogAberto(true)}
                />
              </div>
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Celular: painel dos aniversariantes da semana */}
      <Sheet open={painelAniversariantes} onOpenChange={setPainelAniversariantes}>
        <SheetContent side="bottom" className="h-[88dvh] p-0 rounded-t-2xl flex flex-col">
          <div className="flex flex-col h-full min-h-0">
            <SheetTitle className="sr-only">Aniversariantes da semana</SheetTitle>
            <SheetDescription className="sr-only">
              Pacientes que fazem aniversário nos próximos 7 dias
            </SheetDescription>
            <div className="px-4 pt-4 pb-3 border-b border-slate-100 bg-pink-50/70 rounded-t-2xl">
              <p className="text-sm font-bold text-pink-900 flex items-center gap-2">
                <Cake className="w-4 h-4 text-pink-600" />
                Aniversariantes da semana
              </p>
              <p className="text-[11px] text-pink-700/80 mt-0.5">
                Toque em um paciente para abrir o WhatsApp com a mensagem pronta
              </p>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto p-3">
              <div className="space-y-2">
                {aniversariantes.map(({ p, aniv }) => {
                  // Mesmo caminho da prévia: dados reais do paciente + idade que completa.
                  const dados = dadosMensagemDe(p, indiceMensagens, extrasMensagem)
                  dados.idade = aniv!.idade
                  const msg = preencherMensagem(textoAniversarioEmUso, dados)
                  const podeWhatsApp = p.telefone && msg.trim() !== ''
                  return (
                    <div
                      key={p.id}
                      className="rounded-xl border border-pink-100 bg-white p-3 space-y-2"
                    >
                      <div className="flex items-center gap-2.5">
                        <PacienteAvatar paciente={p} className="w-9 h-9" textClassName="text-xs" />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-slate-900 truncate">{p.nome}</p>
                          <p className="text-[11px] text-pink-600">
                            {aniv!.ehHoje
                              ? 'é hoje!'
                              : `em ${aniv!.diasAte} dia${aniv!.diasAte === 1 ? '' : 's'}`}
                          </p>
                        </div>
                      </div>
                      {podeWhatsApp ? (
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            className="h-8 flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                            onClick={() => {
                              window.open(
                                createWhatsAppUrl(p.telefone, msg),
                                '_blank',
                                'noopener,noreferrer',
                              )
                            }}
                            title="Abrir o WhatsApp com a mensagem pronta"
                          >
                            <MessageCircle className="w-3.5 h-3.5 mr-1" />
                            WhatsApp
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-8 text-[11px] text-slate-600 border-slate-200 px-2.5"
                            onClick={() => {
                              navigator.clipboard
                                .writeText(msg)
                                .then(() =>
                                  toast({
                                    title: 'Mensagem copiada!',
                                    description: `Mensagem de ${p.nome} copiada.`,
                                  }),
                                )
                                .catch(() =>
                                  toast({
                                    title: 'Não foi possível copiar',
                                    variant: 'destructive',
                                  }),
                                )
                            }}
                            title="Copiar mensagem pronta"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <a
                          href={`/pacientes/${p.id}/prontuario`}
                          className="flex items-center gap-1.5 text-[11px] text-slate-500 bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-2 hover:bg-slate-100 transition-colors"
                          title={`Abrir prontuário de ${p.nome}`}
                        >
                          <PhoneOff className="w-3.5 h-3.5 shrink-0" />
                          Sem telefone cadastrado — atualize no cadastro do paciente.
                        </a>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Celular: painel sobreposto com a lista de faltas/desmarcações repetidas */}
      <Sheet open={painelFaltas} onOpenChange={setPainelFaltas}>
        <SheetContent side="bottom" className="h-[88dvh] p-0 rounded-t-2xl flex flex-col">
          <div className="flex flex-col h-full min-h-0">
            <SheetTitle className="sr-only">Faltas e desmarcações repetidas</SheetTitle>
            <SheetDescription className="sr-only">
              Pacientes com 3 ou mais faltas ou desmarcações nos últimos 12 meses
            </SheetDescription>
            <div className="flex-1 min-h-0 overflow-y-auto p-3">
              <ColunaFaltasRecorrentes
                lista={faltasRecorrentes}
                mensagem={mensagemFaltas}
                textosPreenchidos={textosFaltasPreenchidos}
                podeEditar={!isLeitura}
                onEditarMensagem={() => {
                  setPainelFaltas(false)
                  setDialogAberto(true)
                }}
              />
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Celular: painel sobreposto com o relatório de origem dos pacientes */}
      <Sheet open={painelOrigem} onOpenChange={setPainelOrigem}>
        <SheetContent side="bottom" className="h-[88dvh] p-0 rounded-t-2xl flex flex-col">
          <div className="flex flex-col h-full min-h-0">
            <SheetTitle className="sr-only">Origem dos pacientes</SheetTitle>
            <SheetDescription className="sr-only">
              Quantos pacientes chegaram por cada origem e a porcentagem sobre o total
            </SheetDescription>
            <div className="flex-1 min-h-0 overflow-y-auto p-3">
              <ColunaOrigemPacientes
                lista={origens}
                totalPacientes={pacientes.length}
                pacientesPorId={pacientesPorId}
              />
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Celular: painel sobreposto com a lista de retornos a agendar */}
      <Sheet open={painelRetornos} onOpenChange={setPainelRetornos}>
        <SheetContent side="bottom" className="h-[88dvh] p-0 rounded-t-2xl flex flex-col">
          <div className="flex flex-col h-full min-h-0">
            <SheetTitle className="sr-only">Retornos a agendar</SheetTitle>
            <SheetDescription className="sr-only">
              Pacientes que passaram do intervalo de retorno do tipo de atendimento
            </SheetDescription>
            <div className="flex-1 min-h-0 overflow-y-auto p-3">
              <ColunaRetornosAgendar lista={retornosAgendar} />
            </div>
          </div>
        </SheetContent>
      </Sheet>

      {/* Edição das mensagens — lê e grava em mensagens_automaticas */}
      <MensagensOportunidadesDialog
        open={dialogAberto}
        onOpenChange={setDialogAberto}
        mensagens={mensagens}
        config={config}
        onSalvo={carregarMensagens}
        pacienteExemplo={pacienteExemplo}
        indice={indiceMensagens}
      />

      <TourGuiado
        tela="oportunidades"
        rotulo="das oportunidades"
        pronto={!loading}
        passos={PASSOS_OPORTUNIDADES}
        dialogo={{
          abrir: (passo) => {
            // Só o passo do WhatsApp precisa de painel — e só no celular, onde
            // a lista vive sobreposta (no desktop a coluna já está na tela).
            if (passo?.alvo !== 'op-whats') return
            if (!window.matchMedia('(max-width: 1023px)').matches) return
            // Abre a primeira lista que REALMENTE mostra o botão (com telefone
            // e com mensagem): lista vazia faria o passo ser pulado.
            const candidatas = TIPOS_OPORTUNIDADE.filter((t) => t !== 'sem_telefone')
            const comBotao = candidatas.find((t) =>
              funis[t].some(
                (op) => !!op.telefone && !!(textosPreenchidos[t]?.get(op.pacienteId) || '').trim(),
              ),
            )
            const comGente = candidatas.find((t) => funis[t].length > 0)
            setPainelTravado(true)
            setTipoAberto(comBotao || comGente || LISTA_DO_TOUR)
          },
          fechar: () => {
            setPainelTravado(false)
            setTipoAberto(null)
          },
          prender: (preso) => {
            // Em desktop não existe painel: não deixa a tela travada por um
            // passo que só acontece no celular.
            if (preso && !window.matchMedia('(max-width: 1023px)').matches) return
            setPainelTravado(preso)
          },
        }}
      />
    </div>
  )
}
