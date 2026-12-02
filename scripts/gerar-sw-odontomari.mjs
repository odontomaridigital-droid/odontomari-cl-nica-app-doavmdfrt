/* Gera o service worker do PWA Odontomari, versionado pela versão do
   package.json — publicar versão nova muda a chave do cache e o SW novo
   assume com skipWaiting + clients.claim, sem Ctrl+Shift+R (contrato do
   src/lib/pwa.ts, que registra /sw.js e envia PULAR_ESPERA).

   Regras do SW:
   - network-first para navegações, manifest.json, /assets/ e /icons/;
   - cache-first para /fonts/ (se existir) e para o offline.html;
   - tudo que não é do app (API do PocketBase, goskip.dev) não é interceptado.
   Chamado pelo tailwind.config.ts no build (o vite.config é gerenciado pela
   plataforma), gravando em public/, dev-dist/ e dist/. */
import fs from 'fs'
import path from 'path'

const ROTAS_REDE_PRIMEIRO = [
  '/^\\/$',
  '/^\\/index\\.html$/',
  '/^\\/manifest\\.json$/',
  '/^\\/assets\\//',
  '/^\\/icons\\//',
]
const ROTAS_CACHE_PRIMEIRO = ['/^\\/offline\\.html$/', '/^\\/fonts\\//']

function codigoSw(versao) {
  return `/* Service worker do Odontomari — GERADO no build (scripts/gerar-sw-odontomari.mjs), não editar à mão. v${versao} */
const CACHE_APP = 'odontomari-app-v${versao}'
const OFFLINE_URL = '/offline.html'
const ROTAS_REDE_PRIMEIRO = [${ROTAS_REDE_PRIMEIRO.join(', ')}]
const ROTAS_CACHE_PRIMEIRO = [${ROTAS_CACHE_PRIMEIRO.join(', ')}]

function ehRotaApp(url) {
  if (url.origin !== self.location.origin) return false
  const caminho = url.pathname
  if (caminho === '/sw.js') return false
  return ROTAS_REDE_PRIMEIRO.some((re) => re.test(caminho)) || ROTAS_CACHE_PRIMEIRO.some((re) => re.test(caminho))
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_APP)
      await cache.add(new Request(OFFLINE_URL, { cache: 'reload' })).catch(() => {})
      await self.skipWaiting()
    })()
  )
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const chaves = await caches.keys()
      await Promise.all(chaves.filter((k) => k !== CACHE_APP).map((k) => caches.delete(k)))
      await self.clients.claim()
    })()
  )
})

self.addEventListener('message', (event) => {
  if (event.data === 'PULAR_ESPERA') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (!ehRotaApp(url)) return

  // Cache-first (offline.html e fontes): responde do cache; rede como fallback.
  if (ROTAS_CACHE_PRIMEIRO.some((re) => re.test(url.pathname))) {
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
      })()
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
    })()
  )
})
`
}

/**
 * Grava o sw.js nos diretórios indicados.
 * @param versao   versão do package.json (chave do cache)
 * @param destinos caminhos completos dos sw.js a gravar (public/, dev-dist/, dist/)
 */
export function gerarSW(versao, destinos) {
  const codigo = codigoSw(versao)
  for (const destino of destinos) {
    fs.mkdirSync(path.dirname(destino), { recursive: true })
    fs.writeFileSync(destino, codigo)
  }
  console.log(`odontomari-pwa: sw.js gerado (cache odontomari-app-v${versao})`)
}
