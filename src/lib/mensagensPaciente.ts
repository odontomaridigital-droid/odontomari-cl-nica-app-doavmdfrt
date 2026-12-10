/**
 * Dados das variáveis novas de mensagem (por paciente), calculados a partir de
 * consultas + planejamentos já carregados na memória.
 *
 * Nada consulta o banco aqui: recebe as listas completas e devolve, para cada
 * paciente, o que as variáveis {ultimo_tratamento}, {plano_procedimentos},
 * {plano_valor}, {dias_sem_voltar}, {aniversario_data}, {proximo_dia} e
 * {proximo_horario} devem virar. Tudo em uma passada O(n) por coleção — o mesmo
 * padrão de src/lib/oportunidades.ts, sem N+1.
 */
import type { Consulta, Orcamento, Paciente } from '@/types'
import { aniversarioDePaciente } from '@/lib/aniversario'
import { formatCurrency } from '@/lib/formatters'
import { diaDaConsulta, diaDeHoje, type Oportunidade } from '@/lib/oportunidades'
import { preencherMensagem, type DadosMensagem } from '@/lib/mensagens'
import { idsTipoAtendimento } from '@/lib/tiposConsulta'

const MS_POR_DIA = 86400000

/** Próxima consulta futura de cada paciente: data e hora já resolvidas. */
export interface ProximaConsulta {
  data: string
  hora_inicio: string
}

/** Dados por paciente para preencher TODAS as variáveis (velhas e novas). */
export interface DadosPacienteMensagem extends DadosMensagem {
  pacienteId: string
}

/**
 * Consultas por paciente, ordenadas (dia e hora), separadas em passadas e
 * futuras. Uma passada O(n) só, reutilizável por várias listas.
 */
export function agruparConsultasPorPaciente(consultas: Consulta[]): {
  passadasPorPaciente: Map<string, Consulta[]>
  futurasPorPaciente: Map<string, Consulta[]>
} {
  const passadasPorPaciente = new Map<string, Consulta[]>()
  const futurasPorPaciente = new Map<string, Consulta[]>()
  const hojeDia = diaDeHoje()

  for (const c of consultas) {
    const d = diaDaConsulta(c.data)
    if (d === null) continue
    const alvo = d <= hojeDia ? passadasPorPaciente : futurasPorPaciente
    const arr = alvo.get(c.paciente)
    if (arr) arr.push(c)
    else alvo.set(c.paciente, [c])
  }
  // ordena cada lista uma vez (consulta futura = primeira; realizada = última)
  for (const arr of futurasPorPaciente.values()) {
    arr.sort(
      (a, b) =>
        (diaDaConsulta(a.data) ?? 0) - (diaDaConsulta(b.data) ?? 0) ||
        (a.hora_inicio || '').localeCompare(b.hora_inicio || ''),
    )
  }
  for (const arr of passadasPorPaciente.values()) {
    arr.sort(
      (a, b) =>
        (diaDaConsulta(a.data) ?? 0) - (diaDaConsulta(b.data) ?? 0) ||
        (a.hora_inicio || '').localeCompare(b.hora_inicio || ''),
    )
  }
  return { passadasPorPaciente, futurasPorPaciente }
}

/**
 * Nomes dos tipos de atendimento de uma consulta, lidos do mapa id → nome.
 *
 * VÁRIOS TIPOS (migração 0093): uma consulta pode ter mais de um procedimento,
 * e a mensagem ao paciente não pode mostrar só o primeiro. Os nomes saem
 * separados por vírgula ("Endodontia, Restauração"). Consulta antiga chega com
 * string única e produz exatamente o texto de antes.
 */
export function nomeTipoAtendimento(
  consulta: Consulta | undefined,
  tiposPorId: Map<string, string>,
): string {
  if (!consulta) return ''
  const nomes = idsTipoAtendimento(consulta.tipo_atendimento)
    .map((id) => tiposPorId.get(id) || '')
    .filter(Boolean)
  return nomes.join(', ')
}

/** Data do aniversário do paciente (dd/mm), vazio quando não há dia/mês. */
export function aniversarioDataDe(paciente?: Paciente): string {
  const aniv = aniversarioDePaciente(paciente?.data_nascimento)
  if (!aniv) return ''
  return `${String(aniv.dia).padStart(2, '0')}/${String(aniv.mes).padStart(2, '0')}`
}

/** Valor total e lista de procedimentos dos planejamentos EM ABERTO do paciente. */
export function planoDe(
  orcamentosPorPaciente: Map<string, Orcamento[]>,
  pacienteId: string,
  procedimentosPorId?: Map<string, string>,
): { valor: string; procedimentos: string } {
  const doPaciente = orcamentosPorPaciente.get(pacienteId)
  if (!doPaciente || doPaciente.length === 0) return { valor: '', procedimentos: '' }

  let valor = 0
  let temValor = false
  const procedimentos: string[] = []

  for (const orc of doPaciente) {
    if (orc.status !== 'aberto') continue
    if (Array.isArray(orc.itens) && orc.itens.length > 0) {
      for (const it of orc.itens) {
        const v = Number(it?.valor) || 0
        if (v > 0) {
          valor += v
          temValor = true
        }
        const nome = (it?.procedimento || '').trim()
        if (nome) {
          procedimentos.push(nome)
        } else if (it?.procedimento_id && procedimentosPorId) {
          // item escolhido do catálogo: nome vem do id quando o texto veio vazio
          const nomeCatalogo = procedimentosPorId.get(it.procedimento_id)
          if (nomeCatalogo) procedimentos.push(nomeCatalogo)
        }
      }
    } else if (Number(orc.valor_total) > 0) {
      valor += Number(orc.valor_total)
      temValor = true
    }
  }

  return {
    valor: temValor ? formatCurrency(valor) : '',
    procedimentos: [...new Set(procedimentos)].join(', '),
  }
}

/**
 * Monta os dados completos de UM paciente para preencher a mensagem.
 * `porPaciente` é o índice O(1) construído uma vez pela tela (useMemo).
 */
export function dadosMensagemDe(
  paciente: Paciente,
  porPaciente: IndiceMensagens,
  extras: { clinica?: string; dentista?: string; dentistaCro?: string; telefone?: string },
): DadosPacienteMensagem {
  const passadas = porPaciente.passadasPorPaciente.get(paciente.id)
  const ultima = passadas && passadas.length > 0 ? passadas[passadas.length - 1] : undefined
  const futuras = porPaciente.futurasPorPaciente.get(paciente.id)
  const proxima = futuras && futuras.length > 0 ? futuras[0] : undefined

  const diasSemVoltar = ultima ? diasDesde(ultima.data) : null
  const plano = planoDe(
    porPaciente.orcamentosPorPaciente,
    paciente.id,
    porPaciente.procedimentosPorId,
  )

  return {
    pacienteId: paciente.id,
    pacienteNome: paciente.nome,
    idade: porPaciente.idadeDe?.(paciente) ?? null,
    aniversarioData: aniversarioDataDe(paciente),
    ultimoTratamento: nomeTipoAtendimento(ultima, porPaciente.tiposPorId),
    // {tipo} = procedimento(s) da PRÓXIMA consulta; sem consulta futura, cai
    // para o da última (é o que a tela de lembretes espera encontrar).
    tipo: nomeTipoAtendimento(proxima || ultima, porPaciente.tiposPorId),
    diasSemVoltar,
    planoProcedimentos: plano.procedimentos,
    planoValor: plano.valor,
    proximoDia: proxima ? formatarDia(proxima.data) : '',
    proximoHorario: proxima ? proxima.hora_inicio || '' : '',
    clinica: extras.clinica || '',
    dentista: extras.dentista || '',
    dentistaCro: extras.dentistaCro || '',
    telefone: extras.telefone || '',
  }
}

/** Índices O(1) que a tela constrói uma vez (useMemo) e a mensagem consulta. */
export interface IndiceMensagens {
  passadasPorPaciente: Map<string, Consulta[]>
  futurasPorPaciente: Map<string, Consulta[]>
  orcamentosPorPaciente: Map<string, Orcamento[]>
  tiposPorId: Map<string, string>
  procedimentosPorId?: Map<string, string>
  /** Idade do paciente (pode variar conforme a data de referência) */
  idadeDe?: (p: Paciente) => number | null
}

/** Agrupa planejamentos por paciente (para o índice). */
export function agruparOrcamentosPorPaciente(orcamentos: Orcamento[]): Map<string, Orcamento[]> {
  const mapa = new Map<string, Orcamento[]>()
  for (const orc of orcamentos) {
    if (!orc.paciente) continue
    const arr = mapa.get(orc.paciente)
    if (arr) arr.push(orc)
    else mapa.set(orc.paciente, [orc])
  }
  return mapa
}

/**
 * Mensagem pronta de UMA oportunidade, com os dados reais do paciente.
 *
 * É aqui que o botão WhatsApp e o copiar das listas preenchem as variáveis:
 * {ultimo_tratamento}, {plano_procedimentos}, {plano_valor}, {dias_sem_voltar},
 * {aniversario_data}, {proximo_dia}, {proximo_horario} saem do índice em
 * memória (dadosMensagemDe), e {mes_ano} da data de referência da lista.
 * Variável sem dado vira texto vazio — nunca "{plano_valor}" cru na mensagem.
 */
export function textoOportunidadePreenchido(
  op: Oportunidade,
  textoModelo: string,
  pacientesPorId: Map<string, Paciente>,
  porPaciente: IndiceMensagens,
  extras: { clinica?: string; dentista?: string; dentistaCro?: string; telefone?: string },
): string {
  const paciente = pacientesPorId.get(op.pacienteId)
  if (!paciente) {
    // Paciente não veio no mapa (raríssimo): cai para nome + dados da clínica.
    return preencherMensagem(textoModelo, {
      pacienteNome: op.pacienteNome,
      dataReferencia: op.dataReferencia,
      ...extras,
    })
  }
  const dados = dadosMensagemDe(paciente, porPaciente, extras)
  dados.dataReferencia = op.dataReferencia
  return preencherMensagem(textoModelo, dados)
}

/** Dias inteiros desde uma data ISO/AAAA-MM-DD até hoje (negativo se futura). */
export function diasDesde(dataIso: string, hoje = new Date()): number {
  const d = diaDaConsulta(dataIso)
  if (d === null) return 0
  // mesmo cálculo de diaDeHoje() (meia-noite UTC), mas sobre a data passada
  const base = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())
  return Math.round((d - base) / MS_POR_DIA)
}

/** dd/mm/aaaa a partir de AAAA-MM-DD ou ISO completo. */
function formatarDia(data: string): string {
  const m = String(data).match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return data
  return `${m[3]}/${m[2]}/${m[1]}`
}
