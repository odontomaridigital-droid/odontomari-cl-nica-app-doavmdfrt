/**
 * Textos das mensagens enviadas ao paciente pelo WhatsApp.
 *
 * FONTE DA VERDADE DOS TEXTOS:
 *  - as 6 mensagens das listas de /oportunidades e a de aniversário moram em
 *    `mensagens_automaticas` e são editadas pela tela;
 *  - o lembrete de consulta mora em `configuracoes.mensagem_lembrete_padrao`.
 * As constantes abaixo são o texto APROVADO (Fernando, 24/11/2026) e servem de
 * semente e de último recurso quando a clínica ainda não tem o registro.
 *
 * Regras do texto aprovado: sem emoji, sem apelo, e o nome da clínica SEMPRE
 * pela variável {clinica} (lida de `nome_clinica`), nunca escrito à mão.
 *
 * Este módulo não importa nada de propósito: é o mesmo texto usado na tela,
 * no serviço e nas migrações de semente.
 */

export const NOME_CLINICA_PADRAO = 'Consultório Odontomari'

/** As seis listas de trabalho da tela /oportunidades */
export type ChaveMensagemOportunidade =
  | 'planejamento_aberto'
  | 'retorno_vencido'
  | 'faltou'
  | 'cancelou'
  | 'sem_voltar_6m'
  | 'sem_telefone'

/** Toda finalidade de mensagem do app: aniversário, histórico, as 6 listas e faltas recorrentes. */
export type FinalidadeMensagem =
  | 'aniversario'
  | 'retorno'
  | 'pos_operatorio'
  | 'outro'
  | ChaveMensagemOportunidade
  | 'faltas_recorrentes'
  /** Pedido de exame radiográfico — modelo normal e urgente (Configurações → Mensagens) */
  | 'pedido_exame'
  | 'pedido_exame_urgente'

export const TIPOS_OPORTUNIDADE_MENSAGEM: ChaveMensagemOportunidade[] = [
  'planejamento_aberto',
  'retorno_vencido',
  'faltou',
  'cancelou',
  'sem_voltar_6m',
  'sem_telefone',
]

/**
 * Texto aprovado de cada lista de /oportunidades.
 * {mes_ano} é trocado pela data da última consulta (ex.: "março/2025").
 */
export const TEXTO_OPORTUNIDADE: Record<ChaveMensagemOportunidade, string> = {
  retorno_vencido:
    'Olá {primeiro_nome}. Aqui é do {clinica}. O retorno que ficou combinado já passou. Quer marcar? Pode responder por aqui.',
  faltou:
    'Olá {primeiro_nome}. Aqui é do {clinica}. Você tinha consulta marcada e não conseguiu vir. Quer marcar outro dia? Pode responder por aqui.',
  cancelou:
    'Olá {primeiro_nome}. Aqui é do {clinica}. Sua consulta foi cancelada e não ficou remarcada. Quer marcar outro dia? Pode responder por aqui.',
  planejamento_aberto:
    'Olá {primeiro_nome}. Aqui é do {clinica}. Você fez sua avaliação e o orçamento ficou em aberto. Se quiser, a gente revê o plano com calma — sem compromisso de fechar nada. Pode responder por aqui.',
  sem_voltar_6m:
    'Olá {primeiro_nome}. Aqui é do {clinica}. Sua última consulta aqui foi em {mes_ano}. Não é cobrança nem propaganda: queria saber se você está bem e se quer retomar de onde paramos. Pode responder por aqui.',
  sem_telefone:
    'Olá! Aqui é do {clinica}. Estamos atualizando o cadastro e o seu telefone não está completo. Pode confirmar seu número de WhatsApp, por favor?',
}

/** Nome do registro semeado em mensagens_automaticas, por lista. */
export const NOME_OPORTUNIDADE: Record<ChaveMensagemOportunidade, string> = {
  planejamento_aberto: 'Contato — Planejamento em aberto',
  retorno_vencido: 'Contato — Retorno vencido',
  faltou: 'Contato — Faltou',
  cancelou: 'Contato — Cancelou',
  sem_voltar_6m: 'Contato — Sem voltar há 6 meses',
  sem_telefone: 'Contato — Sem telefone',
}

/**
 * Mensagem de reativação da lista "Faltas e desmarcações repetidas".
 * {faltas_total} vira o número de faltas/desmarcações no período (preenchido
 * pela tela de Oportunidades); texto aprovado: sem emoji e sem apelo.
 */
export const TEXTO_FALTAS_RECORRENTES_PADRAO =
  'Olá {primeiro_nome}. Aqui é do {clinica}. Sentimos sua falta nas últimas visitas e queremos cuidar do seu sorriso. Quer que a gente encontre um dia e horário melhores para você? Pode responder por aqui.'

/** Mensagem de aniversário (mensagens_automaticas, finalidade `aniversario`) */
export const TEXTO_ANIVERSARIO_PADRAO =
  'Olá {primeiro_nome}! A equipe do {clinica} deseja um feliz aniversário, com muita saúde e motivos para sorrir. Parabéns!'

/** Lembrete de consulta (configuracoes, chave `mensagem_lembrete_padrao`) */
export const TEXTO_LEMBRETE_PADRAO =
  'Olá {paciente}, confirmamos sua consulta no {clinica} no dia {data} às {hora}. Para confirmar ou remarcar, responda esta mensagem.'

/**
 * Variáveis que o app sabe trocar. Qualquer outra coisa entre chaves aparece
 * literalmente na mensagem — daí a lista ser mostrada na tela de edição (e o
 * botão "?" de ajuda abrir o catálogo com explicações e exemplos).
 */
export const VARIAVEIS_MENSAGEM: { tag: string; descricao: string; exemplo: string }[] = [
  { tag: '{primeiro_nome}', descricao: 'Primeiro nome do paciente', exemplo: 'Maria' },
  { tag: '{paciente}', descricao: 'Nome completo do paciente', exemplo: 'Maria Souza' },
  {
    tag: '{clinica}',
    descricao: 'Nome da clínica (Configurações)',
    exemplo: 'Consultório Odontomari',
  },
  { tag: '{mes_ano}', descricao: 'Mês e ano da última consulta', exemplo: 'março/2025' },
  { tag: '{idade}', descricao: 'Idade que ele está completando', exemplo: '42' },
  { tag: '{dentista}', descricao: 'Nome da dentista', exemplo: 'Dra. Marinalva Cordeiro' },
  {
    tag: '{dentista_cro}',
    descricao: 'Nome da dentista + CRO, como na assinatura da receita',
    exemplo: 'Dra. Marinalva Cordeiro · CRO-SP 12345',
  },
  { tag: '{telefone}', descricao: 'Telefone da clínica', exemplo: '(19) 97171-4344' },
  { tag: '{data}', descricao: 'Data da consulta (lembrete)', exemplo: '10/03/2025' },
  { tag: '{hora}', descricao: 'Hora da consulta (lembrete)', exemplo: '14:00' },
  {
    tag: '{tipo}',
    descricao: 'Tipo do atendimento da consulta/planejamento (ex.: Limpeza)',
    exemplo: 'Limpeza',
  },
  {
    tag: '{ultimo_tratamento}',
    descricao: 'Tipo de atendimento da última consulta realizada do paciente',
    exemplo: 'Restauração',
  },
  {
    tag: '{plano_procedimentos}',
    descricao: 'Procedimentos do planejamento em aberto, separados por vírgula',
    exemplo: 'Limpeza, Restauração em resina',
  },
  {
    tag: '{plano_valor}',
    descricao: 'Valor total do planejamento em aberto, formatado em reais',
    exemplo: 'R$ 1.250,00',
  },
  {
    tag: '{dias_sem_voltar}',
    descricao: 'Número de dias desde a última consulta realizada',
    exemplo: '193',
  },
  {
    tag: '{faltas_total}',
    descricao: 'Total de faltas/desmarcações nos últimos 12 meses (lista de faltas)',
    exemplo: '3',
  },
  {
    tag: '{aniversario_data}',
    descricao: 'Data do aniversário do paciente (dia/mês)',
    exemplo: '12/03',
  },
  {
    tag: '{proximo_dia}',
    descricao: 'Data da próxima consulta agendada do paciente (vazio se não houver)',
    exemplo: '15/04/2025',
  },
  {
    tag: '{proximo_horario}',
    descricao: 'Hora da próxima consulta agendada do paciente (vazio se não houver)',
    exemplo: '09:00',
  },
  {
    tag: '{titulo_dentista}',
    descricao: 'Título da dentista (Dr./Dra.), vazio quando não cadastrado',
    exemplo: 'Dra.',
  },
  {
    tag: '{lista_exames}',
    descricao: 'Exames do pedido, um por linha (pedido de exame)',
    exemplo: '• Radiografia panorâmica',
  },
  {
    tag: '{link_pedido}',
    descricao: 'Link do pedido de exame para o paciente abrir (pedido de exame)',
    exemplo: 'https://…/p/AbC123',
  },
]

const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]

/**
 * "2025-03-10" ou "2025-03-10 10:00:00.000Z" → "março/2025".
 * Devolve '' quando a data não é legível (nunca deixa {mes_ano} na mensagem).
 */
export function mesAno(valor?: string): string {
  if (!valor) return ''
  const m = String(valor).match(/^(\d{4})-(\d{2})/)
  if (!m) return ''
  const indice = Number(m[2]) - 1
  if (indice < 0 || indice > 11) return ''
  return `${MESES[indice]}/${m[1]}`
}

export interface DadosMensagem {
  /** Nome completo do paciente — o primeiro nome é extraído daqui */
  pacienteNome?: string
  /** Nome da clínica (configuração nome_clinica) */
  clinica?: string
  /** Data de referência do evento; origem do {mes_ano} */
  dataReferencia?: string
  idade?: number | null
  dentista?: string
  telefone?: string
  /** Data já formatada (dd/mm/aaaa) do lembrete */
  data?: string
  hora?: string
  tipo?: string
  /** Tipo de atendimento da última consulta realizada ({ultimo_tratamento}) */
  ultimoTratamento?: string
  /** Procedimentos do planejamento em aberto, separados por vírgula */
  planoProcedimentos?: string
  /** Valor total do planejamento em aberto, formatado em reais */
  planoValor?: string
  /** Nome da dentista + CRO, o mesmo par da assinatura da receita */
  dentistaCro?: string
  /** Dias desde a última consulta realizada */
  diasSemVoltar?: number | string | null
  /** Total de faltas/desmarcações no período ({faltas_total}, lista de faltas) */
  faltasTotal?: number | string | null
  /** Data do aniversário do paciente (dd/mm) */
  aniversarioData?: string
  /** Data da próxima consulta agendada (vazio se não houver) */
  proximoDia?: string
  /** Hora da próxima consulta agendada */
  proximoHorario?: string
  /** Título da dentista ({titulo_dentista}) — vazio quando não cadastrado */
  tituloDentista?: string
  /** Lista de exames do pedido, um por linha ({lista_exames}) */
  listaExames?: string
  /** Link público do pedido de exame ({link_pedido}) */
  linkPedido?: string
}

/**
 * Troca as variáveis pelos dados reais. Variável sem dado correspondente vira
 * texto vazio — nunca fica "{clinica}" na mensagem do paciente.
 */
export function preencherMensagem(texto: string, dados: DadosMensagem = {}): string {
  const primeiro = (dados.pacienteNome || '').trim().split(/\s+/)[0] || ''
  return String(texto || '')
    .replace(/\{primeiro_nome\}/g, primeiro)
    .replace(/\{paciente\}/g, dados.pacienteNome || '')
    .replace(/\{clinica\}/g, dados.clinica || NOME_CLINICA_PADRAO)
    .replace(/\{mes_ano\}/g, mesAno(dados.dataReferencia))
    .replace(/\{idade\}/g, dados.idade != null ? String(dados.idade) : '')
    .replace(/\{dentista\}/g, dados.dentista || '')
    .replace(/\{telefone\}/g, dados.telefone || '')
    .replace(/\{data\}/g, dados.data || '')
    .replace(/\{hora\}/g, dados.hora || '')
    .replace(/\{tipo\}/g, dados.tipo || '')
    .replace(/\{ultimo_tratamento\}/g, dados.ultimoTratamento || '')
    .replace(/\{plano_procedimentos\}/g, dados.planoProcedimentos || '')
    .replace(/\{plano_valor\}/g, dados.planoValor || '')
    .replace(/\{dentista_cro\}/g, dados.dentistaCro || '')
    .replace(/\{dias_sem_voltar\}/g, dados.diasSemVoltar != null ? String(dados.diasSemVoltar) : '')
    .replace(/\{faltas_total\}/g, dados.faltasTotal != null ? String(dados.faltasTotal) : '')
    .replace(/\{aniversario_data\}/g, dados.aniversarioData || '')
    .replace(/\{proximo_dia\}/g, dados.proximoDia || '')
    .replace(/\{proximo_horario\}/g, dados.proximoHorario || '')
    .replace(/\{titulo_dentista\}/g, dados.tituloDentista || '')
    .replace(/\{lista_exames\}/g, dados.listaExames || '')
    .replace(/\{link_pedido\}/g, dados.linkPedido || '')
}

/** Nome antigo do preenchimento, mantido para quem já importava assim. */
export const preencherTexto = preencherMensagem

/** Mensagem pronta de uma lista de oportunidades, com os dados preenchidos. */
export function textoOportunidade(
  tipo: ChaveMensagemOportunidade,
  pacienteNome: string,
  opcoes: { clinica?: string; dataReferencia?: string } = {},
): string {
  return preencherMensagem(TEXTO_OPORTUNIDADE[tipo] || '', {
    pacienteNome,
    clinica: opcoes.clinica,
    dataReferencia: opcoes.dataReferencia,
  })
}

/** Um texto tem emoji? Usado no teste de aceite do texto aprovado. */
export function temEmoji(texto: string): boolean {
  return /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u.test(String(texto || ''))
}
