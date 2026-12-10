import {
  Paciente,
  Consulta,
  Orcamento,
  Prontuario,
  MensagemAutomatica,
  ClinicaConfig,
  TipoAtendimento,
} from '@/types'
import { formatDateBr } from '@/lib/formatters'
import { idsTipoAtendimento } from '@/lib/tiposConsulta'
import { preencherMensagem } from '@/lib/mensagens'

// =================== OPORTUNIDADES ===================
// Painel de listas de trabalho da recepção, calculadas a partir do histórico
// de consultas e dos planejamentos de tratamento em aberto.

export type TipoOportunidade =
  | 'planejamento_aberto'
  | 'retorno_vencido'
  | 'faltou'
  | 'cancelou'
  | 'sem_voltar_6m'
  | 'sem_telefone'

export interface Oportunidade {
  tipo: TipoOportunidade
  pacienteId: string
  pacienteNome: string
  telefone: string
  /** Data de referência do evento (criação do planejamento ou última consulta) */
  dataReferencia: string | undefined
  /** Há quantos dias, arredondado para baixo */
  dias: number
  /** Valor total do planejamento, quando aplicável */
  valorTotal?: number
  /** Rótulo curto exibido na lista, ex.: "Faltou e não retornou" */
  titulo: string
}

const UM_DIA_MS = 24 * 60 * 60 * 1000

/** Janela da lista "Sem voltar há 6+ meses", em dias. */
export const LIMITE_SEM_VOLTAR_DIAS = 180

/**
 * O DIA da consulta em ms (meia-noite UTC), lido de "AAAA-MM-DD".
 *
 * As listas decidem o que já aconteceu por DIA, não por horário: a hora do
 * registro não muda o dia do atendimento, e a importação do Dentista
 * Organizado gravou quase tudo com hora 00:00.
 */
export function diaDaConsulta(valor?: string): number | null {
  if (!valor) return null
  const m = String(valor).match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!m) return null
  return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
}

/** Meia-noite (UTC) do dia de hoje, no fuso do navegador. */
export function diaDeHoje(): number {
  const agora = new Date()
  return Date.UTC(agora.getFullYear(), agora.getMonth(), agora.getDate())
}

export function diasDesde(valor?: string): number | null {
  const dia = diaDaConsulta(valor)
  if (dia === null) return null
  return Math.max(0, Math.floor((diaDeHoje() - dia) / UM_DIA_MS))
}

export function textoTempoDesde(valor?: string): string {
  const dias = diasDesde(valor)
  if (dias === null) return ''
  if (dias === 0) return 'hoje'
  if (dias === 1) return 'há 1 dia'
  if (dias < 30) return `há ${dias} dias`
  const meses = Math.floor(dias / 30)
  if (meses === 1) return 'há 1 mês'
  if (meses < 12) return `há ${meses} meses`
  const anos = Math.floor(dias / 365)
  return anos === 1 ? 'há 1 ano' : `há ${anos} anos`
}

export function tituloLista(tipo: TipoOportunidade): string {
  switch (tipo) {
    case 'planejamento_aberto':
      return 'Planejamentos em aberto'
    case 'retorno_vencido':
      return 'Retornos vencidos'
    case 'faltou':
      return 'Faltaram e não retornaram'
    case 'cancelou':
      return 'Cancelaram e não remarcaram'
    case 'sem_voltar_6m':
      return 'Sem voltar há 6+ meses'
    case 'sem_telefone':
      return 'Sem telefone cadastrado'
  }
}

export function descricaoLista(tipo: TipoOportunidade): string {
  switch (tipo) {
    case 'planejamento_aberto':
      return 'Planejamentos de Tratamento aguardando decisão do paciente'
    case 'retorno_vencido':
      return 'Pacientes que já passaram da data de retorno indicada pelo dentista'
    case 'faltou':
      return 'Última consulta com falta e nenhuma consulta depois dela'
    case 'cancelou':
      return 'Última consulta cancelada e nenhuma remarcada depois'
    case 'sem_voltar_6m':
      return 'Última consulta há 6 meses ou mais, sem nada marcado depois'
    case 'sem_telefone':
      return 'Cadastre um telefone ou WhatsApp para conseguir contactar'
  }
}

/** Nome usado quando a configuração da clínica vem vazia (nunca o nome antigo). */
export const NOME_CLINICA_PADRAO = 'Consultório Odontomari'

/** As seis listas, na ordem em que aparecem na tela. */
export const TIPOS_OPORTUNIDADE: TipoOportunidade[] = [
  'planejamento_aberto',
  'retorno_vencido',
  'faltou',
  'cancelou',
  'sem_voltar_6m',
  'sem_telefone',
]

/**
 * Mensagens de contato: NADA de texto fixo no código. Cada lista usa a
 * mensagem da sua finalidade, gravada em `mensagens_automaticas` e editável
 * pela própria tela de Oportunidades. Se a clínica não tiver a mensagem, o
 * texto vem vazio e a tela avisa em vez de mandar ao paciente um texto que
 * ninguém aprovou.
 */
export type MensagensPorFinalidade = Partial<Record<TipoOportunidade, MensagemAutomatica | null>>

/** A mensagem em uso de cada lista (a marcada como ativa ganha). */
export function mensagensDasOportunidades(todas: MensagemAutomatica[]): MensagensPorFinalidade {
  const mapa: MensagensPorFinalidade = {}
  for (const m of todas) {
    const tipo = m.finalidade as TipoOportunidade
    if (!TIPOS_OPORTUNIDADE.includes(tipo)) continue
    const atual = mapa[tipo]
    if (!atual || (!atual.ativo && m.ativo)) {
      mapa[tipo] = m
    }
  }
  return mapa
}

/**
 * Texto pronto para o WhatsApp, com as variáveis já trocadas pelos dados.
 * `dataReferencia` alimenta {mes_ano} ("sem voltar há 6 meses").
 */
export function textoDaOportunidade(
  tipo: TipoOportunidade,
  pacienteNome: string,
  mensagens: MensagensPorFinalidade,
  config?: ClinicaConfig | null,
  dataReferencia?: string,
): string {
  const modelo = mensagens[tipo]
  if (!modelo || !(modelo.texto || '').trim()) return ''
  return preencherMensagem(modelo.texto, {
    pacienteNome,
    clinica: config?.nome_clinica,
    dentista: config?.dentista_nome,
    telefone: config?.telefone_clinica,
    dataReferencia,
  })
}

interface Agrupado {
  pacienteId: string
  maisAntiga: Oportunidade
}

/** Agrupa oportunidades do mesmo tipo/paciente, mantendo a mais antiga (mais urgente) */
function agruparPorPaciente(lista: Oportunidade[]): Oportunidade[] {
  const mapa = new Map<string, Agrupado>()
  for (const op of lista) {
    const key = `${op.tipo}:${op.pacienteId}`
    const existente = mapa.get(key)
    if (!existente || op.dias > existente.maisAntiga.dias) {
      mapa.set(key, { pacienteId: op.pacienteId, maisAntiga: op })
    }
  }
  return [...mapa.values()].map((g) => g.maisAntiga)
}

function ordenarMaisAntigoPrimeiro(lista: Oportunidade[]): Oportunidade[] {
  return [...lista].sort((a, b) => {
    if (b.dias !== a.dias) return b.dias - a.dias
    return a.pacienteNome.localeCompare(b.pacienteNome, 'pt-BR')
  })
}

/**
 * Calcula as listas de oportunidades a partir do histórico de consultas e dos
 * planejamentos em aberto. Um paciente pode aparecer em mais de uma lista.
 */
export function calcularOportunidades(
  pacientes: Paciente[],
  consultas: Consulta[],
  orcamentos: Orcamento[],
  prontuarios: Prontuario[] = [],
): Record<TipoOportunidade, Oportunidade[]> {
  // -------- Consultas por paciente, ordenadas da mais antiga para a mais recente
  const consultasPorPaciente = new Map<string, Consulta[]>()
  for (const c of consultas) {
    const arr = consultasPorPaciente.get(c.paciente) || []
    arr.push(c)
    consultasPorPaciente.set(c.paciente, arr)
  }
  // Ordem cronológica do histórico: DIA e, no mesmo dia, a HORA. É o que
  // define quem é "a última consulta" do paciente.
  for (const arr of consultasPorPaciente.values()) {
    arr.sort((a, b) => {
      const da = diaDaConsulta(a.data) ?? 0
      const db = diaDaConsulta(b.data) ?? 0
      if (da !== db) return da - db
      return (a.hora_inicio || '').localeCompare(b.hora_inicio || '')
    })
  }

  const resultado: Record<TipoOportunidade, Oportunidade[]> = {
    planejamento_aberto: [],
    retorno_vencido: [],
    faltou: [],
    cancelou: [],
    sem_voltar_6m: [],
    sem_telefone: [],
  }

  // Índice O(1): com milhares de oportunidades, find() por lista era O(n²).
  const pacientesPorId = new Map<string, Paciente>()
  for (const p of pacientes) pacientesPorId.set(p.id, p)
  const nomeDe = (id: string) => pacientesPorId.get(id)?.nome || ''
  // Trim: a lista "Sem telefone" é montada por trim(), então um telefone só de
  // espaços entra nela — e aqui precisa sair vazio também, para a tela mostrar
  // o aviso em vez de um botão de WhatsApp sem número.
  const telefoneDe = (id: string) => (pacientesPorId.get(id)?.telefone || '').trim()

  const adicionar = (
    tipo: TipoOportunidade,
    pacienteId: string,
    dataReferencia: string | undefined,
    valorTotal?: number,
  ) => {
    const nome = nomeDe(pacienteId) || 'Paciente'
    resultado[tipo].push({
      tipo,
      pacienteId,
      pacienteNome: nome,
      telefone: telefoneDe(pacienteId),
      dataReferencia,
      dias: diasDesde(dataReferencia) ?? 0,
      valorTotal,
      titulo: tituloLista(tipo),
    })
  }

  // -------- Funil de venda: planejamentos em aberto
  //
  // Um paciente com três orçamentos abertos é UM paciente para a recepção
  // ligar, não três: agrupa por paciente e soma o que está em aberto.
  const abertosPorPaciente = new Map<string, { data?: string; valor: number }>()
  for (const orc of orcamentos) {
    if (orc.status !== 'aberto') continue
    const valorCalculado = Array.isArray(orc.itens)
      ? orc.itens.reduce((soma, it) => soma + (Number(it?.valor) || 0), 0)
      : 0
    const valor = valorCalculado > 0 ? valorCalculado : orc.valor_total || 0
    const referencia = orc.data || orc.created
    const atual = abertosPorPaciente.get(orc.paciente)
    if (!atual) {
      abertosPorPaciente.set(orc.paciente, { data: referencia, valor })
      continue
    }
    atual.valor += valor
    // A data da lista é a do planejamento mais antigo em aberto (mais parado).
    if (referencia && (diaDaConsulta(referencia) ?? 0) < (diaDaConsulta(atual.data) ?? Infinity)) {
      atual.data = referencia
    }
  }
  for (const [pacienteId, info] of abertosPorPaciente) {
    adicionar('planejamento_aberto', pacienteId, info.data, info.valor)
  }

  // -------- Funil de agendamento: histórico de consultas
  //
  // A REGRA DAS LISTAS É A DATA, NUNCA O STATUS.
  // A importação do Dentista Organizado trouxe 2.537 consultas como `agendada`
  // e 754 como `confirmada` (só 3 como `realizada`): uma regra que dependa de
  // `status = realizada` responde "0 pacientes" para uma clínica com 12 anos de
  // histórico. O que já aconteceu é o que tem DATA até hoje; o que está por vir
  // é o que tem data depois de hoje.
  const hojeDia = diaDeHoje()

  for (const [pacienteId, lista] of consultasPorPaciente) {
    if (lista.length === 0) continue

    const passadas = lista.filter((c) => {
      const d = diaDaConsulta(c.data)
      return d !== null && d <= hojeDia
    })
    const temFutura = lista.some((c) => {
      const d = diaDaConsulta(c.data)
      return d !== null && d > hojeDia
    })
    if (passadas.length === 0) continue

    const ultima = passadas[passadas.length - 1]
    const dataUltima = ultima.data

    // Faltou e não retornou: a última consulta (a mais recente que já
    // aconteceu) foi falta, e não há nada marcado depois dela.
    if (!temFutura && ultima.status === 'faltou') {
      adicionar('faltou', pacienteId, dataUltima)
    }

    // Cancelou e não remarcou: mesma coisa, com a consulta cancelada.
    if (!temFutura && ultima.status === 'cancelada') {
      adicionar('cancelou', pacienteId, dataUltima)
    }

    // Sem voltar há 6+ meses: a última consulta que já aconteceu passou de
    // 180 dias e o paciente não tem nada marcado para frente.
    const diasUltima = diasDesde(dataUltima)
    if (!temFutura && diasUltima !== null && diasUltima >= LIMITE_SEM_VOLTAR_DIAS) {
      adicionar('sem_voltar_6m', pacienteId, dataUltima)
    }
  }

  // -------- Retorno vencido: prontuário com retorno_data no passado e não cumprido
  const ultimaVisitaPorData = new Map<string, number>()
  for (const [pacienteId, lista] of consultasPorPaciente) {
    const passadas = lista.filter((c) => {
      const d = diaDaConsulta(c.data)
      return d !== null && d <= hojeDia
    })
    if (passadas.length > 0) {
      const d = diaDaConsulta(passadas[passadas.length - 1].data)
      if (d !== null) ultimaVisitaPorData.set(pacienteId, d)
    }
  }

  for (const pront of prontuarios) {
    if (pront.retorno_cumprido) continue
    const dataRetorno = diaDaConsulta(pront.retorno_data)
    if (dataRetorno === null) continue
    if (dataRetorno > hojeDia) continue // ainda não venceu

    // Se o paciente já voltou depois da data marcada, o retorno está cumprido.
    const ultimaVisita = ultimaVisitaPorData.get(pront.paciente)
    if (ultimaVisita !== undefined && ultimaVisita > dataRetorno) continue

    adicionar('retorno_vencido', pront.paciente, pront.retorno_data)
  }

  // -------- Pacientes sem telefone cadastrado
  for (const p of pacientes) {
    if (!(p.telefone || '').trim()) {
      adicionar('sem_telefone', p.id, undefined)
    }
  }

  return {
    planejamento_aberto: ordenarMaisAntigoPrimeiro(resultado.planejamento_aberto),
    retorno_vencido: ordenarMaisAntigoPrimeiro(agruparPorPaciente(resultado.retorno_vencido)),
    faltou: ordenarMaisAntigoPrimeiro(agruparPorPaciente(resultado.faltou)),
    cancelou: ordenarMaisAntigoPrimeiro(agruparPorPaciente(resultado.cancelou)),
    sem_voltar_6m: ordenarMaisAntigoPrimeiro(agruparPorPaciente(resultado.sem_voltar_6m)),
    sem_telefone: ordenarMaisAntigoPrimeiro(resultado.sem_telefone),
  }
}

/** Total de oportunidades — usado no resumo do topo */
export function totalOportunidades(funis: Record<TipoOportunidade, Oportunidade[]>): number {
  return (
    funis.planejamento_aberto.length +
    funis.retorno_vencido.length +
    funis.faltou.length +
    funis.cancelou.length +
    funis.sem_voltar_6m.length +
    funis.sem_telefone.length
  )
}

// =================== ORIGEM DOS PACIENTES ===================

/** Linha do relatório de origem: uma origem + quantos pacientes chegaram por ela. */
export interface OportunidadeOrigem {
  /** Origem como está no cadastro; vazio vira "Não informado" */
  origem: string
  /** Pacientes desta origem, em ordem alfabética */
  pacientes: { pacienteId: string; pacienteNome: string }[]
  /** % sobre o total de pacientes da clínica (arredondado) */
  percentual: number
}

/** Rótulo da linha dos pacientes sem origem preenchida. */
export const ORIGEM_NAO_INFORMADO = 'Não informado'

/**
 * Relatório de origem dos pacientes: para cada origem do cadastro ("como
 * chegou"), o total de pacientes e a % sobre o total da clínica, ordenado do
 * maior para o menor. Calculado só a partir dos pacientes (sem migração);
 * paciente sem origem preenchida entra como "Não informado".
 */
export function calcularOrigemPacientes(pacientes: Paciente[]): OportunidadeOrigem[] {
  const total = pacientes.length
  const grupos = new Map<string, { pacienteId: string; pacienteNome: string }[]>()
  for (const p of pacientes) {
    // trim: origem só de espaços é a mesma coisa que não ter preenchido nada.
    const chave = (p.origem || '').trim() || ORIGEM_NAO_INFORMADO
    const lista = grupos.get(chave) || []
    lista.push({ pacienteId: p.id, pacienteNome: p.nome || 'Paciente' })
    grupos.set(chave, lista)
  }
  return [...grupos.entries()]
    .map(([origem, lista]) => ({
      origem,
      pacientes: lista.sort((a, b) => a.pacienteNome.localeCompare(b.pacienteNome, 'pt-BR')),
      // % sobre o total da clínica, incluindo os "Não informado"
      percentual: total ? Math.round((lista.length / total) * 100) : 0,
    }))
    .sort((a, b) => {
      if (b.pacientes.length !== a.pacientes.length) return b.pacientes.length - a.pacientes.length
      return a.origem.localeCompare(b.origem, 'pt-BR')
    })
}

// =================== FALTAS E DESMARCAÇÕES REPETIDAS ===================

/** Uma linha da lista de faltas/desmarcações repetidas: paciente + total no período. */
export interface OportunidadeFaltas {
  pacienteId: string
  pacienteNome: string
  telefone: string
  /** Faltas + desmarcações nos últimos 12 meses */
  total: number
  /** Data da falta/desmarcação mais recente no período */
  ultimaData: string | undefined
}

/** Mínimo de ocorrências para entrar na lista. */
export const MINIMO_FALTAS_LISTA = 3

/** Janela da lista, em dias (12 meses ~ 365 dias, dia a dia, nunca UTC). */
export const JANELA_FALTAS_DIAS = 365

/**
 * Pacientes com 3 ou mais faltas/desmarcações nos últimos 12 meses, sempre a
 * partir de consultas (nada de migração): faltou ou cancelou pelo paciente.
 *
 * A janela é por DIA (chave AAAA-MM-DD contra AAAA-MM-DD, padrão de
 * aniversarioAvisos) — nunca new Date('YYYY-MM-DD'), que cai em UTC.
 */
export function calcularFaltasRecorrentes(
  consultas: Consulta[],
  pacientes: Paciente[],
): OportunidadeFaltas[] {
  const limite = diaDeHoje() - JANELA_FALTAS_DIAS * UM_DIA_MS
  const contagem = new Map<
    string,
    { total: number; ultima: string | undefined; ultimaDia: number }
  >()
  for (const c of consultas) {
    if (c.status !== 'faltou' && c.status !== 'cancelada') continue
    const dia = diaDaConsulta(c.data)
    if (dia === null || dia < limite || dia > diaDeHoje()) continue
    const atual = contagem.get(c.paciente) || { total: 0, ultima: undefined, ultimaDia: -1 }
    atual.total += 1
    if (dia > atual.ultimaDia) {
      atual.ultimaDia = dia
      atual.ultima = c.data
    }
    contagem.set(c.paciente, atual)
  }

  const pacientesPorId = new Map<string, Paciente>()
  for (const p of pacientes) pacientesPorId.set(p.id, p)

  const lista: OportunidadeFaltas[] = []
  for (const [pacienteId, info] of contagem) {
    if (info.total < MINIMO_FALTAS_LISTA) continue
    const p = pacientesPorId.get(pacienteId)
    // Paciente excluído depois das consultas: sem nome, não tem como contactar
    if (!p) continue
    lista.push({
      pacienteId,
      pacienteNome: p.nome || 'Paciente',
      telefone: (p.telefone || '').trim(),
      total: info.total,
      ultimaData: info.ultima,
    })
  }
  // Mais faltas primeiro; empate vai para o nome (pt-BR)
  return lista.sort((a, b) => {
    if (b.total !== a.total) return b.total - a.total
    return a.pacienteNome.localeCompare(b.pacienteNome, 'pt-BR')
  })
}

/** Resumo textual curto para exibir junto ao nome, ex.: "12/03/2025 · há 8 dias" */
export function resumoReferencia(op: Oportunidade): string {
  const data = op.dataReferencia ? formatDateBr(op.dataReferencia) : ''
  const tempo = textoTempoDesde(op.dataReferencia)
  if (data && tempo) return `${data} · ${tempo}`
  return data || tempo || '—'
}

// =================== RETORNOS A AGENDAR ===================

/** Uma linha da lista "Retornos a agendar": paciente + procedimento + intervalo vencido. */
export interface OportunidadeRetorno {
  pacienteId: string
  pacienteNome: string
  telefone: string
  /** Nome do tipo de atendimento (procedimento) com retorno configurado */
  tipoNome: string
  /** Intervalo de retorno configurado no tipo, em dias */
  intervaloDias: number
  /** Data da última consulta desse tipo que já aconteceu */
  ultimaData: string | undefined
  /** Há quantos dias dessa última consulta */
  dias: number
}

/** Intervalo em texto para a tela: 180 dias vira "6 meses", 7 vira "7 dias". */
export function textoIntervaloRetorno(dias: number): string {
  if (!dias || dias <= 0) return ''
  if (dias % 30 === 0) {
    const meses = dias / 30
    return meses === 1 ? '1 mês' : `${meses} meses`
  }
  if (dias % 7 === 0) {
    const semanas = dias / 7
    return semanas === 1 ? '1 semana' : `${semanas} semanas`
  }
  return `${dias} dias`
}

/**
 * Retornos a agendar: para cada tipo de atendimento com `retorno_dias_padrao`
 * preenchido, pacientes cuja última consulta desse tipo já passou do intervalo
 * e não têm nenhuma desse tipo marcada para frente.
 *
 * Vale a REGRA DAS LISTAS: o que já aconteceu é o que tem DATA até hoje (a
 * importação veio quase toda como "agendada"), então entram consultas passadas
 * de qualquer status, EXCETO falta e cancelamento — essas têm listas próprias,
 * porque não foram atendidas. O campo `retorno_dias_padrao` já existia na
 * coleção (migração 0012): nada de migração aqui.
 */
export function calcularRetornosAgendar(
  consultas: Consulta[],
  pacientes: Paciente[],
  tipos: TipoAtendimento[],
): OportunidadeRetorno[] {
  // Só tipos com intervalo de retorno preenchido (> 0).
  const tiposComRetorno = new Map<string, { nome: string; dias: number }>()
  for (const t of tipos) {
    const dias = Number(t.retorno_dias_padrao) || 0
    if (dias > 0) tiposComRetorno.set(t.id, { nome: t.nome, dias })
  }
  if (tiposComRetorno.size === 0) return []

  const hojeDia = diaDeHoje()

  // Por paciente + conjunto de tipos da consulta: a última que aconteceu e o
  // intervalo que vale (o MAIOR entre os tipos dela).
  const ultimaPorChave = new Map<
    string,
    { data: string; dia: number; tipoIds: string[]; intervaloDias: number }
  >()
  /** Pares paciente+tipo que já têm consulta marcada para frente. */
  const temFuturaPorTipo = new Set<string>()
  for (const c of consultas) {
    if (c.status === 'faltou' || c.status === 'cancelada') continue
    const dia = diaDaConsulta(c.data)
    if (dia === null) continue

    // Tipos desta consulta que têm retorno configurado (pode ser mais de um).
    const comRetorno: { id: string; nome: string; dias: number }[] = []
    for (const tipoId of idsTipoAtendimento(c.tipo_atendimento)) {
      const tipo = tiposComRetorno.get(tipoId)
      if (tipo) comRetorno.push({ id: tipoId, ...tipo })
    }
    if (comRetorno.length === 0) continue

    if (dia > hojeDia) {
      // Consulta futura: conta como retorno já marcado para TODOS os tipos dela.
      for (const t of comRetorno) temFuturaPorTipo.add(`${c.paciente}:${t.id}`)
      continue
    }

    const tipoIds = comRetorno.map((t) => t.id)
    // REGRA DO DONO (10/12/2026): com vários tipos vale o MAIOR retorno.
    const intervaloDias = comRetorno.reduce((maior, t) => Math.max(maior, t.dias), 0)
    const chave = `${c.paciente}:${[...tipoIds].sort().join('+')}`
    const atual = ultimaPorChave.get(chave)
    if (!atual || dia > atual.dia) {
      ultimaPorChave.set(chave, { data: c.data, dia, tipoIds, intervaloDias })
    }
  }

  const pacientesPorId = new Map<string, Paciente>()
  for (const p of pacientes) pacientesPorId.set(p.id, p)

  const lista: OportunidadeRetorno[] = []
  for (const [chave, info] of ultimaPorChave) {
    const [pacienteId] = chave.split(':')
    const paciente = pacientesPorId.get(pacienteId)
    if (!paciente) continue // paciente apagado depois da consulta

    // Retorno já marcado: basta UMA consulta futura com um dos tipos.
    if (info.tipoIds.some((id) => temFuturaPorTipo.has(`${pacienteId}:${id}`))) continue

    const dias = Math.floor((hojeDia - info.dia) / UM_DIA_MS)
    if (dias < 1) continue // ainda dentro do intervalo (ou hoje)
    if (dias < info.intervaloDias) continue // ainda não venceu o intervalo

    const nomes = info.tipoIds.map((id) => tiposComRetorno.get(id)?.nome || '').filter(Boolean)
    if (nomes.length === 0) continue // tipo apagado depois da consulta

    lista.push({
      pacienteId,
      pacienteNome: paciente.nome || 'Paciente',
      telefone: (paciente.telefone || '').trim(),
      tipoNome: nomes.join(', '),
      intervaloDias: info.intervaloDias,
      ultimaData: info.data,
      dias,
    })
  }

  // Mais tempo sem retorno primeiro; empate vai para o nome (pt-BR)
  return lista.sort((a, b) => {
    if (b.dias !== a.dias) return b.dias - a.dias
    return a.pacienteNome.localeCompare(b.pacienteNome, 'pt-BR')
  })
}

/** Ação sugerida da lista de retornos: com telefone, mensagem; sem, ligar. */
export function acaoSugeridaRetorno(r: OportunidadeRetorno): string {
  const intervalo = textoIntervaloRetorno(r.intervaloDias)
  const base = r.telefone
    ? 'Agendar o retorno — enviar mensagem'
    : 'Agendar o retorno — ligar (cadastrar telefone)'
  return intervalo ? base : 'Agendar o retorno'
}
