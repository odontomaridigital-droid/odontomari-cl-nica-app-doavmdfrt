/* Service worker do Odontomari — GERADO por scripts/gerar-sw-odontomari.mjs, não editar à mão. */
const CACHE_APP = 'odontomari-app'
const OFFLINE_URL = '/offline.html'
const ROTAS_REDE_PRIMEIRO = ['/', '/index.html', '/manifest.json', '/assets/', '/icons/']
const ROTAS_CACHE_PRIMEIRO = ['/offline.html', '/fonts/']

function comecaCom(caminho, prefixo) {
  return caminho === prefixo || caminho.startsWith(prefixo)
}

function estrategia(url) {
  if (url.origin !== self.location.origin) return null
  const caminho = url.pathname
  if (caminho === '/sw.js') return null
  if (ROTAS_CACHE_PRIMEIRO.some((p) => comecaCom(caminho, p))) return 'cache'
  if (ROTAS_REDE_PRIMEIRO.some((p) => comecaCom(caminho, p))) return 'rede'
  return null
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_APP)
      await cache.add(new Request(OFFLINE_URL, { cache: 'reload' })).catch(() => {})
      await self.skipWaiting()
    })(),
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const chaves = await caches.keys()
      await Promise.all(chaves.filter((k) => k !== CACHE_APP).map((k) => caches.delete(k)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'PULAR_ESPERA') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  const modo = estrategia(url)
  if (!modo) return

  // Cache-first (offline.html e fontes): responde do cache; rede como fallback.
  if (modo === 'cache') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_APP)
        const doCache = await cache.match(request)
        if (doCache) return doCache
        try {
          const resposta = await fetch(request)
          if (resposta && resposta.ok) cache.put(request, resposta.clone())
          return resposta
        } catch {
          throw new Error('offline e sem cache para ' + url.pathname)
        }
      })(),
    )
    return
  }

  // Network-first (navegações, assets, ícones): rede primeiro, cache como
  // fallback e, para navegação sem rede, o offline.html.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_APP)
      try {
        const resposta = await fetch(request)
        if (resposta && resposta.ok) cache.put(request, resposta.clone())
        return resposta
      } catch {
        const doCache = await cache.match(request, { ignoreSearch: true })
        if (doCache) return doCache
        if (request.mode === 'navigate') {
          const offline = await cache.match(OFFLINE_URL)
          if (offline) return offline
        }
        throw new Error('offline e sem cache para ' + url.pathname)
      }
    })(),
  )
})
