/**
 * Textos das mensagens enviadas ao paciente pelo WhatsApp.
 *
 * Textos aprovados pelo Fernando em 24/11/2026 — sem emoji. O nome da clínica
 * NÃO fica escrito no texto: entra pela variável {clinica}, que é preenchida
 * com o nome configurado em Configurações (chave nome_clinica).
 *
 * Este módulo não importa nada de propósito: é o mesmo texto usado na tela e
 * pode ser testado sozinho.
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

/** Mensagem de aniversário gravada em mensagens_automaticas */
export const TEXTO_ANIVERSARIO_PADRAO =
  'Olá {primeiro_nome}! A equipe do {clinica} deseja um feliz aniversário, com muita saúde e motivos para sorrir. Parabéns!'

/** Lembrete de consulta gravado em configuracoes (chave mensagem_lembrete_padrao) */
export const TEXTO_LEMBRETE_PADRAO =
  'Olá {paciente}, confirmamos sua consulta no {clinica} no dia {data} às {hora}. Para confirmar ou remarcar, responda esta mensagem.'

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
 * Devolve '' quando a data não é legível.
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
  /** Data de referência do evento; usada para o mês/ano em sem_voltar_6m */
  dataReferencia?: string
  idade?: number | null
  dentista?: string
  telefone?: string
  data?: string
  hora?: string
  tipo?: string
}

/**
 * Troca as variáveis pelos dados reais. Variável sem dado correspondente vira
 * texto vazio — nunca fica "{clinica}" na mensagem do paciente.
 */
export function preencherTexto(texto: string, dados: DadosMensagem = {}): string {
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

/** Mensagem pronta de uma lista de oportunidades, com os dados preenchidos. */
export function textoOportunidade(
  tipo: ChaveMensagemOportunidade,
  pacienteNome: string,
  opcoes: { clinica?: string; dataReferencia?: string } = {},
): string {
  return preencherTexto(TEXTO_OPORTUNIDADE[tipo] || '', {
    pacienteNome,
    clinica: opcoes.clinica,
    dataReferencia: opcoes.dataReferencia,
  })
}

/**
 * Nomes usados pelo resto do app (services/clinica, Lembretes, Agenda).
 * `preencherMensagem` é o mesmo `preencherTexto`; existe com este nome porque
 * quem já importava de `@/services/clinica` continua funcionando.
 */
export const VARIAVEIS_MENSAGEM: { tag: string; descricao: string }[] = [
  { tag: '{primeiro_nome}', descricao: 'Primeiro nome do paciente' },
  { tag: '{paciente}', descricao: 'Nome completo do paciente' },
  { tag: '{idade}', descricao: 'Idade que ele está completando' },
  { tag: '{clinica}', descricao: 'Nome da clínica' },
  { tag: '{dentista}', descricao: 'Nome da dentista' },
  { tag: '{telefone}', descricao: 'Telefone da clínica' },
]

export function preencherMensagem(texto: string, dados: DadosMensagem = {}): string {
  return preencherTexto(texto, dados)
}
