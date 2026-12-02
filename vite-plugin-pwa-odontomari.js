/* Plugin do Vite: gera o service worker do Odontomari já com a lista dos entry
   assets do build embutida, versão pelo package.json.
   Estratégia: network-first para navegações/entry assets, cache-first para
   assets imutáveis com hash, nunca cacheia API/PocketBase nem arquivos enviados.
   O plugin só escreve o SW e os ícones: o registro fica em src/lib/pwa.ts. */
import fs from 'fs'
import path from 'path'
import { createRequire } from 'module'
import { fileURLToPath } from 'url'

const require = createRequire(import.meta.url)
const __dirname = path.dirname(fileURLToPath(import.meta.url))

function lerVersao() {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'))
  return 'odontomari-v' + pkg.version
}

function gerarSW(versao, entryAssets) {
  const manifest = JSON.stringify(entryAssets)
  return `/* Service worker do Odontomari — gerado pelo build (vite-plugin-pwa-odontomari).
   Versão ${versao} — cada build troca o nome do cache, e caches antigos são apagados na ativação.

   Estratégias:
   - Navegações e entry assets: network-first — a rede SEMPRE vence quando existe,
     então publicar uma versão nova chega no aparelho na próxima visita (sem Ctrl+Shift+R).
   - Assets imutáveis com hash (assets/arquivo.hash.js): cache-first — um hash novo é uma URL nova.
   - API (backend PocketBase) e arquivos enviados: NUNCA cacheados.
   Offline: navegações sem rede caem no cache do app; sem cache nenhum,
   responde /offline.html ("Você está sem internet"). */
const VERSAO = ${JSON.stringify(versao)}
const CACHE_APP = 'odontomari-app-' + VERSAO
const OFFLINE_URL = '/offline.html'
const ENTRY_ASSETS = ${manifest}

// Navegação e entry assets (index.html, o JS/CSS principal sem hash no nome e o manifest):
// rede primeiro, cache como reserva. Se a rede responder, o cache é atualizado.
async function networkFirstComFallback(request, cacheName) {
  const cache = await caches.open(cacheName)
  try {
    const resposta = await fetch(request)
    if (resposta && resposta.ok) {
      cache.put(request, resposta.clone())
    }
    return resposta
  } catch (erro) {
    const doCache = await cache.match(request)
    if (doCache) return doCache
    if (request.mode === 'navigate') {
      const offline = await cache.match(OFFLINE_URL)
      if (offline) return offline
    }
    throw erro
  }
}

// Assets com hash no nome: URL muda a cada build, então cache-first é seguro.
async function cacheFirstImutavel(request) {
  const cache = await caches.open(CACHE_APP)
  const doCache = await cache.match(request)
  if (doCache) return doCache
  const resposta = await fetch(request)
  if (resposta && resposta.ok && resposta.type === 'basic') {
    cache.put(request, resposta.clone())
  }
  return resposta
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_APP)
    await cache.add(new Request(OFFLINE_URL, { cache: 'reload' })).catch(() => {})
    // Pré-cache leve do shell para o app abrir offline se já esteve aberto antes.
    await Promise.allSettled(ENTRY_ASSETS.map((url) => cache.add(new Request(url, { cache: 'reload' }))))
    await self.skipWaiting()
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const chaves = await caches.keys()
    await Promise.all(chaves.filter((k) => k !== CACHE_APP).map((k) => caches.delete(k)))
    await self.clients.claim()
  })())
})

self.addEventListener('message', (event) => {
  if (event.data === 'PULAR_ESPERA') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return

  const url = new URL(request.url)

  // Backend (PocketBase), arquivos enviados e qualquer outra origem: rede direto.
  if (url.origin !== self.location.origin) return
  if (url.pathname.startsWith('/api/')) return

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstComFallback(request, CACHE_APP))
    return
  }

  // Entry assets: JS/CSS raiz (sem hash no nome), manifest e ícones do app.
  const ehEntryAsset =
    url.pathname === '/manifest.json' ||
    url.pathname.startsWith('/icons/') ||
    (url.pathname.startsWith('/assets/') && !/-[A-Za-z0-9_-]{8,}\\.(js|css|woff2?|png|jpg|jpeg|webp|svg)$/.test(url.pathname))

  if (ehEntryAsset) {
    event.respondWith(networkFirstComFallback(request, CACHE_APP))
    return
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirstImutavel(request))
    return
  }

  // Demais rotas (ex.: arquivos estáticos soltos): rede primeiro, sem erro cru.
  event.respondWith(networkFirstComFallback(request, CACHE_APP))
})
`
}

export default function pwaOdontomariPlugin() {
  return {
    name: 'odontomari-pwa',
    apply: 'build',
    configResolved() {
      fs.mkdirSync(path.join(__dirname, 'public', 'icons'), { recursive: true })
    },
    generateBundle(options, bundle) {
      // Escreve o SW provisório durante o build (o Vite o copia de public/),
      // e o reescreve no writeBundle com a lista final de entry assets.
      void bundle
      fs.writeFileSync(path.join(__dirname, 'public', 'sw.js'), gerarSW(lerVersao(), []))
    },
    writeBundle(options, bundle) {
      const outDir = options.dir || 'dist'
      gerarIcones(this, outDir)
      const entry = Object.values(bundle)
        .filter((chunk) => chunk.type === 'chunk' && chunk.isEntry)
        .map((chunk) => '/' + chunk.fileName)
      const swFinal = gerarSW(lerVersao(), entry)
      fs.writeFileSync(path.join(outDir, 'sw.js'), swFinal)
      fs.writeFileSync(path.join(__dirname, 'public', 'sw.js'), swFinal)
    },
  }
}

function gerarIcones(ctx, outDir) {
  const fonte = path.join(__dirname, 'src', 'assets', 'odontomari-logo-novo-87a22.png')
  const dir = path.join(outDir, 'icons')
  fs.mkdirSync(dir, { recursive: true })
  if (!fs.existsSync(fonte)) {
    ctx.warn('odontomari-pwa: logo não encontrado, ícones do app não gerados')
    return
  }
  const modulo = require(path.join(__dirname, 'scripts', 'gerar-icones-odontomari.mjs'))
  modulo.gerarIcones(fonte, dir)
}
