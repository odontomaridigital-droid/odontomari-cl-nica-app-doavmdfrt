/**
 * PONTO ÚNICO de "de qual clínica é este usuário".
 *
 * DECISÃO DO DONO (10/12/2026): cada clínica tem banco próprio. OU SEJA: não
 * existe coleção `clinicas` e não existe `clinica_id` em tabela nenhuma —
 * porque não há o que filtrar: o banco já é a clínica. Quem abrir este arquivo
 * daqui a seis meses não pode ter dúvida disso, e por isso este é o único
 * lugar do código que responde à pergunta.
 *
 * REGRA: nada no app escreve `instalacao_id` direto. Tudo chama
 * `clinicaDoUsuario()` — se um dia a instalação precisar ser identificada de
 * outra forma (um domínio, uma etiqueta, um código do contrato), muda aqui e
 * muda em todo lugar de uma vez.
 */

/** Identificação desta instalação (uma por banco/clínica). */
export interface ClinicaDaInstalacao {
  /**
   * Código estável da instalação, gravado em `configuracoes` com a chave
   * `instalacao_id` na primeira vez que a tela de configuração roda.
   */
  instalacaoId: string
  /** true quando o código veio do banco; false quando esta é uma instalação nova. */
  persistida: boolean
}

/**
 * Chave usada em `configuracoes`. Mantida aqui, e não espalhada pelo código,
 * pelo mesmo motivo de o resto do arquivo existir.
 */
export const CHAVE_INSTALACAO = 'instalacao_id'

/**
 * Gera o código da instalação no formato `odontomari-<aleatório>`.
 *
 * Por que não um UUID puro: quem lê o vínculo na Memed (ou num log) precisa
 * reconhecer de qual clínica se trata sem consultar tabela. O sufixo aleatório
 * evita que duas instalações da mesma clínica gerem o mesmo código.
 *
 * `crypto.randomUUID` não existe em navegador antigo; `getRandomValues` existe
 * desde sempre e é o que usamos. O resultado é sempre [a-z0-9] — vai virar
 * identificador em sistema de terceiro, então nada de acento, espaço ou
 * maiúscula.
 */
export function gerarInstalacaoId(slugClinica = 'odontomari'): string {
  const alfabeto = 'abcdefghijkmnpqrstuvwxyz23456789' // sem letras/números ambíguos
  const bytes = new Uint8Array(8)
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  let sufixo = ''
  for (let i = 0; i < bytes.length; i++) sufixo += alfabeto[bytes[i] % alfabeto.length]
  const base = (slugClinica || 'clinica')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return `${base || 'clinica'}-${sufixo}`
}

/**
 * A clínica do usuário (ou da instalação, quando não há usuário).
 *
 * Como o banco É a clínica, o resultado é o mesmo para todo mundo que usa este
 * app — o que muda é o `instalacaoId`, que é lido do banco. A função recebe o
 * usuário porque a assinatura existe para o dia em que houver mais de uma
 * origem no mesmo código; hoje ela não filtra nada por ele.
 *
 * Recebe o leitor pronto (`lerConfig`) para não acoplar ao serviço de
 * configurações nem ao PocketBase: assim dá para testar sem rede.
 */
export async function clinicaDoUsuario(
  _usuario?: { id?: string } | null,
  lerConfig?: (chave: string) => Promise<string | null>,
): Promise<ClinicaDaInstalacao> {
  const bruto = lerConfig ? await lerConfig(CHAVE_INSTALACAO) : null
  const existente = (bruto || '').trim()
  if (existente) {
    return { instalacaoId: existente, persistida: true }
  }
  return { instalacaoId: gerarInstalacaoId(), persistida: false }
}

/**
 * Garante que `configuracoes.instalacao_id` exista, gravando na primeira vez.
 *
 * Vive separada de `clinicaDoUsuario` porque gravar exige permissão de admin
 * (regra de `configuracoes`) e há telas que só precisam LER. Chamar esta da
 * tela de configuração é suficiente; não chamar no login, para não escrever no
 * banco a cada acesso.
 */
export async function garantirInstalacaoId(
  lerConfig: (chave: string) => Promise<string | null>,
  salvarConfig: (chave: string, valor: string) => Promise<void>,
  slugClinica = 'odontomari',
): Promise<string> {
  const atual = (await lerConfig(CHAVE_INSTALACAO)) || ''
  const limpo = atual.trim()
  if (limpo) return limpo
  const novo = gerarInstalacaoId(slugClinica)
  await salvarConfig(CHAVE_INSTALACAO, novo)
  return novo
}
