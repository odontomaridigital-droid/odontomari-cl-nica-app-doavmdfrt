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

/** Toda finalidade de mensagem do app: aniversário, histórico e as 6 listas. */
export type FinalidadeMensagem =
  | 'aniversario'
  | 'retorno'
  | 'pos_operatorio'
  | 'outro'
  | ChaveMensagemOportunidade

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

/** Mensagem de aniversário (mensagens_automaticas, finalidade `aniversario`) */
export const TEXTO_ANIVERSARIO_PADRAO =
  'Olá {primeiro_nome}! A equipe do {clinica} deseja um feliz aniversário, com muita saúde e motivos para sorrir. Parabéns!'

/** Lembrete de consulta (configuracoes, chave `mensagem_lembrete_padrao`) */
export const TEXTO_LEMBRETE_PADRAO =
  'Olá {paciente}, confirmamos sua consulta no {clinica} no dia {data} às {hora}. Para confirmar ou remarcar, responda esta mensagem.'

/**
 * Variáveis que o app sabe trocar. Qualquer outra coisa entre chaves aparece
 * literalmente na mensagem — daí a lista ser mostrada na tela de edição.
 */
export const VARIAVEIS_MENSAGEM: { tag: string; descricao: string }[] = [
  { tag: '{primeiro_nome}', descricao: 'Primeiro nome do paciente' },
  { tag: '{paciente}', descricao: 'Nome completo do paciente' },
  { tag: '{clinica}', descricao: 'Nome da clínica (Configurações)' },
  { tag: '{mes_ano}', descricao: 'Mês e ano da última consulta, ex.: março/2025' },
  { tag: '{idade}', descricao: 'Idade que ele está completando' },
  { tag: '{dentista}', descricao: 'Nome da dentista' },
  { tag: '{telefone}', descricao: 'Telefone da clínica' },
  { tag: '{data}', descricao: 'Data da consulta (lembrete)' },
  { tag: '{hora}', descricao: 'Hora da consulta (lembrete)' },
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
