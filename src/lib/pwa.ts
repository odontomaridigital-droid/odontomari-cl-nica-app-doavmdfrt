/* Registro do service worker e controle de atualização do PWA Odontomari.
   Regras (a usuária já sofreu com versão antiga persistindo):
   - O SW é network-first para navegações/entry assets, skipWaiting + clients.claim
     e cache versionado: publicar versão nova atualiza sozinho, sem Ctrl+Shift+R.
   - Ao detectar um SW novo em espera, envia PULAR_ESPERA e recarrega a página
     uma única vez (flag em sessionStorage evita loop). */

const ACAO_PULAR_ESPERA = 'PULAR_ESPERA'
const CHAVE_RECARREGOU = 'odontomari-sw-recarregou-para-atualizar'

function registraSW() {
  if (!('serviceWorker' in navigator)) return
  if (location.protocol !== 'https:' && location.hostname !== 'localhost') return

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((registro) => {
        // Um SW novo encontrado: ativa imediatamente (sem esperar abas fecharem).
        registro.addEventListener('updatefound', () => {
          const novo = registro.installing
          if (!novo) return
          novo.addEventListener('statechange', () => {
            if (novo.state === 'installed' && navigator.serviceWorker.controller) {
              novo.postMessage(ACAO_PULAR_ESPERA)
            }
          })
        })
      })
      .catch(() => {
        /* sem SW o app continua funcionando normalmente */
      })

    // Um SW em espera (instalado antes do load): ativa e recarrega uma vez.
    navigator.serviceWorker.ready.then((registro) => {
      if (registro.waiting && navigator.serviceWorker.controller) {
        registro.waiting.postMessage(ACAO_PULAR_ESPERA)
      }
    })

    // Quando o SW novo assume o controle, recarrega uma única vez.
    let atualizando = false
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (atualizando) return
      atualizando = true
      if (sessionStorage.getItem(CHAVE_RECARREGOU) === '1') return
      sessionStorage.setItem(CHAVE_RECARREGOU, '1')
      window.location.reload()
    })
  })
}

/** Observa conexão: chama `aoMudar(conectado)` a cada transição online/offline. */
function observaConexao(aoMudar: (conectado: boolean) => void) {
  const notificar = () => aoMudar(navigator.onLine)
  window.addEventListener('online', notificar)
  window.addEventListener('offline', notificar)
  notificar()
}

registraSW()

export { observaConexao }
