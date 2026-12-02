/* Gera o service worker do PWA Odontomari — public/sw.js (o Vite copia
   public/ para o dist no build, então o arquivo commitado já vai publicado).

   Por que ESTÁTICO e SEM build hook: as rodadas anteriores geravam este
   arquivo dentro do carregador do Tailwind (tailwind.config.ts), o que era
   frágil (jiti falhando quebrava o build inteiro) e uma vez produziu um
   sw.js com escapes de regex corrompidos (QA: "Invalid Unicode escape
   sequence"). Decisão atual: o sw.js é commitado e roda standalone via
     node scripts/gerar-sw-odontomari.mjs
   A versão do app NÃO entra no cache: o SW é network-first para navegação
   e /assets/ — o conteúdo sempre vem da rede quando há conexão, então não
   existe "versão velha servida", e o cache é só o fallback offline (e é
   regravado a cada resposta OK, logo nunca fica velho).

   Regras do SW (sem regex — prefixos de caminho, à prova de escaping):
   - network-first para /, /index.html, /manifest.json, /assets/ e /icons/;
   - cache-first para /fonts/ (se existir) e para o offline.html;
   - tudo que não é do app (API do PocketBase etc.) não é interceptado;
   - skipWaiting + clients.claim: publicado o SW novo, ele assume na hora
     (contrato do src/lib/pwa.ts, que registra /sw.js e envia PULAR_ESPERA). */
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const ROTAS_REDE_PRIMEIRO = ['/', '/index.html', '/manifest.json', '/assets/', '/icons/']
const ROTAS_CACHE_PRIMEIRO = ['/offline.html', '/fonts/']

function codigoSw() {
  return `/* Service worker do Odontomari — GERADO por scripts/gerar-sw-odontomari.mjs, não editar à mão. */
const CACHE_APP = 'odontomari-app'
const OFFLINE_URL = '/offline.html'
const ROTAS_REDE_PRIMEIRO = ${JSON.stringify(ROTAS_REDE_PRIMEIRO)}
const ROTAS_CACHE_PRIMEIRO = ${JSON.stringify(ROTAS_CACHE_PRIMEIRO)}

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
 * @param destinos caminhos completos dos sw.js a gravar (por padrão só public/)
 */
export function gerarSW(destinos = ['public/sw.js']) {
  const codigo = codigoSw()
  for (const destino of destinos) {
    fs.mkdirSync(path.dirname(destino), { recursive: true })
    fs.writeFileSync(destino, codigo)
  }
  console.log('odontomari-pwa: sw.js gravado (cache "odontomari-app", sem versão)')
}

// CLI: node scripts/gerar-sw-odontomari.mjs
const esteArquivo = fileURLToPath(import.meta.url)
const chamadoDireto = process.argv[1] && path.resolve(process.argv[1]) === esteArquivo
if (chamadoDireto) gerarSW()
