import PocketBase from 'pocketbase'

const pb = new PocketBase(import.meta.env.VITE_POCKETBASE_URL)
pb.autoCancellation(false)

// C6 — erro de rede ≠ 401: sem internet NÃO desloga.
//
// Uma falha de rede (Wi-Fi caiu, 4G fora, servidor inalcançável) chega ao
// PocketBase JS como ClientResponseError com status 0 (fetch recusado/abortado)
// — ou, em alguns caminhos, como TypeError do próprio fetch / AbortError.
// Antes do S6 este estado não era distinguido: qualquer falha apagava a sessão.
// Agora `ehErroDeRede` classifica o erro, e o AuthContext decide:
//  - rede: mantém a sessão e mostra o aviso "Sem conexão. Tente novamente
//    quando a internet voltar." (a faixa do IndicadorOffline também aparece);
//  - 401 com sessão válida: conta inativa no servidor (middleware S6) — limpa
//    a sessão e dispara EVENTO_SESSAO_ENCERRADA, voltando ao login.
//
// O login com senha errada é 400 (não 401), então a tela de entrada nunca
// dispara o aviso de sessão encerrada por engano; e o 401 que chega aqui SEM
// sessão local (token já limpo ou inexistente) também não avisa — é o estado
// natural de quem não está logado.
export const EVENTO_SESSAO_ENCERRADA = 'odontomari:sessao-encerrada'

/** Este erro é falha de rede (e não resposta do servidor)? C6. */
export function ehErroDeRede(erro: unknown): boolean {
  if (!erro || typeof erro !== 'object') return false
  const e = erro as { status?: unknown; name?: unknown; message?: unknown }
  if (e.name === 'AbortError') return true
  // fetch recusado: "Failed to fetch" (Chrome), "Load failed" (Safari)…
  if (
    e instanceof TypeError &&
    typeof e.message === 'string' &&
    /fetch|network|load failed/i.test(e.message)
  ) {
    return true
  }
  // ClientResponseError do PocketBase: 0 = não houve resposta HTTP.
  return e.status === 0
}

export default pb

pb.afterSend = function (response, data) {
  if (response.status === 401 && pb.authStore.isValid) {
    pb.authStore.clear()
    window.dispatchEvent(new CustomEvent(EVENTO_SESSAO_ENCERRADA))
  }
  return data
}
