/**
 * C2 — traduções de erro do servidor para linguagem da clínica.
 *
 * O servidor (migração 0064 + hook c2_contas_receber.js) recusa com mensagens
 * técnicas; aqui elas viram texto claro, nunca erro cru na tela.
 */

/** Marca (sem acento, como vem do PocketBase) de tentativa de cobrar duas vezes. */
const MARCAS_DUPLICADO = ['ja existe recebimento', 'recebimento duplicado', 'duplic']

/** Marcas do recebível antigo (coleção contas_receber, congelada na migração 0064). */
const MARCAS_CONGELADO = ['contas_receber', 'congelada', 'sistema antigo']

/** Campos recusados por regra da coleção (0403 de update/create com regra null). */
const MARCAS_RECUSA_SERVIDOR = [
  'only admins',
  'não pode realizar',
  'não tem permissão',
  'forbidden',
]

export function mensagemAmigavelFinanceiro(err: unknown): string {
  const bruta = err instanceof Error ? err.message : String(err || '')
  const texto = bruta.toLowerCase()

  if (MARCAS_DUPLICADO.some((m) => texto.includes(m))) {
    return 'Este planejamento já tem recebimento gerado — não é possível cobrar em dobro. Use o recebimento existente no Contas a Receber.'
  }
  if (MARCAS_CONGELADO.some((m) => texto.includes(m))) {
    return 'O sistema antigo de contas está congelado: o recebimento precisa ser lançado na tela Financeiro (Contas a Receber).'
  }
  if (MARCAS_RECUSA_SERVIDOR.some((m) => texto.includes(m))) {
    return 'Você não tem permissão para lançar no financeiro. Peça ao administrador (ou à recepção com a flag "Pode lançar no financeiro").'
  }
  return bruta || 'Não foi possível gravar. Tente novamente.'
}
