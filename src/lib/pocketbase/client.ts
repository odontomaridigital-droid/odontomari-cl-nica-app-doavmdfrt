import PocketBase from 'pocketbase'

const pb = new PocketBase(import.meta.env.VITE_POCKETBASE_URL)
pb.autoCancellation(false)

// S6 — recusa limpa de 401 (sessão encerrada no servidor).
//
// Quando o servidor devolve 401 para uma requisição autenticada — por exemplo,
// a conta foi desativada com a sessão ainda aberta (middleware do S6) — a
// sessão local é apagada e um aviso é disparado para a interface. O login com
// senha errada é 400 (não 401), então a tela de entrada nunca dispara este
// aviso por engano; e o 401 que chega aqui SEM sessão local (token já limpo ou
// inexistente) também não avisa — é o estado natural de quem não está logado.
//
// O AuthContext escuta o evento e mostra o toast "Sua sessão foi encerrada.
// Faça login novamente." antes de voltar à tela de entrada.
export const EVENTO_SESSAO_ENCERRADA = 'odontomari:sessao-encerrada'

pb.afterSend = function (response, data) {
  if (response.status === 401 && pb.authStore.isValid) {
    pb.authStore.clear()
    window.dispatchEvent(new CustomEvent(EVENTO_SESSAO_ENCERRADA))
  }
  return data
}

export default pb
