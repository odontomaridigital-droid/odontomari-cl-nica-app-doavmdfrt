/* Plugin do Vite para o PWA Odontomari.
   - Copia o manifest, offline.html e ícones da marca para o build.
   - Gera os ícones (192/512/maskable/favicon/apple-touch) a partir da logo
     oficial via scripts/gerar-icones-odontomari.mjs (JS puro, sem sharp).
   - Emite public/sw.js: service worker network-first para navegações/entry
     assets, skipWaiting + clients.claim, cache versionado pela versão do
     package.json — publicar versão nova atualiza sozinho. */
import fs from 'fs'
import path from 'path'
import { createRequire } from 'module'
import { fileURLToPath } from 'url'

const require = createRequire(import.meta.url)
const __dirname = path.dirname(fileURLToPath(import.meta.url))

/* URLs pré-cacheadas no activate (além do offline e dos ícones, cacheadas
   na instalação). Entry assets (js/css) são cacheados network-first no fetch. */
const OFFLINE_URL = '/offline.html'
const ICONE_CACHE = '/icons/icon-192.png'

function versaoPacote() {
  try {
    return require('./package.json').version || '0.0.0'
  } catch {
    return '0.0.0'
  }
}

function codigoSw(versao) {
  const CACHE_APP = `odontomari-app-v${versao}`
  const URLS_PRE = [OFFLINE_URL, ICONE_CACHE]
  const rotasApp = [/^\/$/, /^\/index\.html$/, /^\/manifest\.json$/, /^\/assets\//, /^\/icons\//]
  return /* js */ `
const CACHE_APP = ${JSON.stringify(CACHE_APP)}
const OFFLINE_URL = '/offline.html'
const ROTAS_APP = ${JSON.stringify(rotasApp)}
const URLS_PRECACHE = ${JSON.stringify(URLS_PRE)}

function ehRotaApp(url) {
  if (url.origin !== self.location.origin) return false
  const caminho = url.pathname
  if (caminho === '/sw.js' || caminho === '/manifest.json') return false
  return ROTAS_APP.some((re) => re.test(caminho)) || caminho.startsWith('/assets/')
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_APP)
      await cache.add(new Request(OFFLINE_URL, { cache: 'reload' })).catch(() => {})
      await Promise.allSettled(URLS_PRECACHE.map((url) => cache.add(new Request(url, { cache: 'reload' }))))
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
  if (url.origin !== self.location.origin) return
  if (!ehRotaApp(url)) return

  // Network-first: tenta a rede, cai pro cache e por fim pro offline.html.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_APP)
      try {
        const resposta = await fetch(request)
        if (resposta && resposta.ok) cache.put(request, resposta.clone())
        return resposta
      } catch (erro) {
        const doCache = await cache.match(request, { ignoreSearch: true })
        if (doCache) return doCache
        if (request.mode === 'navigate') {
          const offline = await cache.match(OFFLINE_URL)
          if (offline) return offline
        }
        throw erro
      }
    })()
  )
})
`
}

function pwaOdontomari() {
  let config = null
  return {
    name: 'odontomari-pwa',
    apply: 'build',
    enforce: 'post',
    configResolved(resolvida) {
      config = resolvida
    },
    async closeBundle() {
      const raiz = config ? config.root : __dirname
      const outDir = config
        ? path.resolve(raiz, config.build.outDir)
        : path.resolve(__dirname, 'dist')
      const pub = path.resolve(raiz, 'public')

      fs.mkdirSync(outDir, { recursive: true })

      // 1. Ícones da marca (gerados de src/assets, JS puro).
      try {
        const modulo = await import(path.join(__dirname, 'scripts', 'gerar-icones-odontomari.mjs'))
        await modulo.gerarIcones(
          path.resolve(__dirname, 'src', 'assets', 'odontomari-logo-novo-87a22.png'),
          path.join(outDir, 'icons'),
        )
      } catch (erro) {
        this.warn(`odontomari-pwa: falhou gerar ícones: ${erro?.message || erro}`)
      }

      // 2. Copia manifest.json e offline.html (com favicon atualizado) do public/.
      for (const nome of ['manifest.json', 'offline.html']) {
        const origem = path.join(pub, nome)
        if (fs.existsSync(origem)) fs.copyFileSync(origem, path.join(outDir, nome))
      }

      // 3. Service worker versionado pela versão do package.json.
      fs.writeFileSync(path.join(outDir, 'sw.js'), codigoSw(versaoPacote()))
    },
  }
}

export default pwaOdontomari
