/* Captura do beforeinstallprompt do PWA Odontomari.
   O app já é PWA completo (manifest, SW, offline), mas ninguém escutava o
   evento — então o Chrome nunca oferecia a instalação e a dentista não
   conseguia instalar. Este módulo captura o evento desde o carregamento do
   script (antes de qualquer componente React existir) e guarda o evento para
   o botão "Instalar aplicativo" disparar na hora que o usuário quiser.

   Regras:
   - O evento é "de uso único": depois de prompt() ele não serve de novo.
   - Instalado = display-mode standalone OU navigator.standalone (iOS).
   - No iOS NÃO existe beforeinstallprompt: lá o botão mostra um mini-guia
     (Compartilhar → Adicionar à Tela de Início) — ver BotaoInstalarApp. */

export interface EventoInstalacaoPwa extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>
}

export interface EstadoInstalacaoPwa {
  /** Chrome/Edge dispararam beforeinstallprompt: dá para abrir o prompt. */
  podeInstalar: boolean
  /** O app já está rodando instalado (standalone) — o botão some. */
  instalado: boolean
}

let eventoInstalacao: EventoInstalacaoPwa | null = null
let instalado = calcularInstalado()

const assinantes = new Set<(estado: EstadoInstalacaoPwa) => void>()

function calcularInstalado(): boolean {
  if (typeof window === 'undefined') return false
  const standalone = window.matchMedia?.('(display-mode: standalone)')?.matches ?? false
  // iOS Safari preenche navigator.standalone quando aberto pela Tela de Início.
  const standaloneIos =
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  return standalone || standaloneIos
}

function estadoAtual(): EstadoInstalacaoPwa {
  return { podeInstalar: eventoInstalacao !== null, instalado }
}

function notificar() {
  const estado = estadoAtual()
  assinantes.forEach((assinante) => {
    try {
      assinante(estado)
    } catch {
      /* um assinante quebrado não derruba os outros */
    }
  })
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (evento) => {
    evento.preventDefault()
    eventoInstalacao = evento as EventoInstalacaoPwa
    notificar()
  })

  window.addEventListener('appinstalled', () => {
    eventoInstalacao = null
    instalado = true
    notificar()
  })

  // Robustez: se o display-mode mudar sem passar por appinstalled
  // (ex.: "Instalar" pelo menu do Chrome), o botão também some.
  window.matchMedia?.('(display-mode: standalone)')?.addEventListener?.('change', (e) => {
    if (e.matches) {
      instalado = true
      notificar()
    }
  })
}

/** Assina mudanças de estado; chama o callback imediatamente com o estado atual. */
function observarInstalacao(callback: (estado: EstadoInstalacaoPwa) => void): () => void {
  callback(estadoAtual())
  assinantes.add(callback)
  return () => {
    assinantes.delete(callback)
  }
}

/**
 * Dispara o prompt nativo de instalação. Só funciona se o
 * beforeinstallprompt já chegou (evento é de uso único).
 */
async function dispararInstalacao(): Promise<'aceito' | 'dispensado' | 'indisponivel' | 'erro'> {
  if (!eventoInstalacao) return 'indisponivel'
  try {
    await eventoInstalacao.prompt()
    const escolha = await eventoInstalacao.userChoice
    eventoInstalacao = null
    if (escolha.outcome === 'accepted') instalado = true
    notificar()
    return escolha.outcome === 'accepted' ? 'aceito' : 'dispensado'
  } catch {
    // Evento vencido ou recusado pelo navegador: não serve mais.
    eventoInstalacao = null
    notificar()
    return 'erro'
  }
}

/** iPhone/iPad (inclusive iPadOS moderno, que se apresenta como Mac com toque). */
function ehIos(): boolean {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  const appleMovel = /iPad|iPhone|iPod/.test(ua)
  const ipadModerno = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
  return appleMovel || ipadModerno
}

export { observarInstalacao, dispararInstalacao, ehIos }
