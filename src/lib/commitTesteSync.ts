/**
 * Commit de teste de sincronização com o GitHub (arquivo marcador).
 *
 * O package.json é gerenciado pela plataforma (a versão sobe sozinha a cada
 * commit), então o marcador de versão pedido vive aqui: a constante abaixo
 * registra a versão de teste e o rodapé do app passa a mostrá-la.
 */
export const VERSAO_TESTE_SYNC = 'v0.0.301'

if (import.meta.env.DEV) {
  console.debug('commit de teste de sincronização GitHub:', VERSAO_TESTE_SYNC)
}
