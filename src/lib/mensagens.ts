/**
 * Mensagens ao paciente: quais finalidades existem, quais variáveis podem ser
 * usadas e como trocá-las pelos dados reais.
 *
 * As finalidades são as mesmas gravadas no select `finalidade` da coleção
 * `mensagens_automaticas` (migration 0034). Nada aqui define o TEXTO que o
 * paciente recebe: o texto vive no banco e é editável pela tela.
 */

/** Finalidades do select `mensagens_automaticas.finalidade`. */
export type FinalidadeMensagem =
  | 'aniversario'
  | 'retorno'
  | 'pos_operatorio'
  | 'outro'
  | 'planejamento_aberto'
  | 'retorno_vencido'
  | 'faltou'
  | 'cancelou'
  | 'sem_voltar_6m'
  | 'sem_telefone'

export const FINALIDADES_MENSAGEM: { valor: FinalidadeMensagem; label: string }[] = [
  { valor: 'aniversario', label: 'Aniversário' },
  { valor: 'planejamento_aberto', label: 'Planejamento em aberto' },
  { valor: 'retorno_vencido', label: 'Retorno vencido' },
  { valor: 'faltou', label: 'Faltou à consulta' },
  { valor: 'cancelou', label: 'Cancelou e não remarcou' },
  { valor: 'sem_voltar_6m', label: 'Sem voltar há 6+ meses' },
  { valor: 'sem_telefone', label: 'Sem telefone cadastrado' },
  { valor: 'retorno', label: 'Retorno (uso geral)' },
  { valor: 'pos_operatorio', label: 'Pós-operatório' },
  { valor: 'outro', label: 'Outro' },
]

export function labelFinalidade(valor: string): string {
  return FINALIDADES_MENSAGEM.find((f) => f.valor === valor)?.label || valor
}

/**
 * Variáveis fixas que podem ser usadas no texto da mensagem.
 * Qualquer outra coisa entre chaves aparece literalmente na mensagem.
 */
export const VARIAVEIS_MENSAGEM: { tag: string; descricao: string }[] = [
  { tag: '{primeiro_nome}', descricao: 'Primeiro nome do paciente' },
  { tag: '{paciente}', descricao: 'Nome completo do paciente' },
  { tag: '{idade}', descricao: 'Idade que ele está completando' },
  { tag: '{clinica}', descricao: 'Nome da clínica (Configurações)' },
  { tag: '{dentista}', descricao: 'Nome da dentista (Configurações)' },
  { tag: '{telefone}', descricao: 'Telefone da clínica (Configurações)' },
]

export interface DadosMensagem {
  pacienteNome: string
  idade?: number | null
  clinica?: string
  dentista?: string
  telefone?: string
}

/** Troca as variáveis pelos dados reais do paciente. */
export function preencherMensagem(texto: string, dados: DadosMensagem): string {
  const primeiro = (dados.pacienteNome || '').trim().split(/\s+/)[0] || ''
  return String(texto || '')
    .replace(/\{primeiro_nome\}/g, primeiro)
    .replace(/\{paciente\}/g, dados.pacienteNome || '')
    .replace(/\{idade\}/g, dados.idade != null ? String(dados.idade) : '')
    .replace(/\{clinica\}/g, dados.clinica || 'Consultório Odontomari')
    .replace(/\{dentista\}/g, dados.dentista || '')
    .replace(/\{telefone\}/g, dados.telefone || '')
}
