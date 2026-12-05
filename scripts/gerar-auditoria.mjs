// Gera os .docx da auditoria a partir do conteúdo em auditoria/modulo*.mjs,
// escrevendo em public/auditoria/. Chamado pelo plugin no vite.config.ts (build/dev)
// e executável à mão: node scripts/gerar-auditoria.mjs
import { mkdirSync, writeFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gerarDocx } from './docx-escritor.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const DESTINO = join(RAIZ, 'public', 'auditoria')

function paragrafosDoModulo(doc) {
  const ps = [
    { t: 'titulo', x: doc.titulo },
    {
      t: 'subtitulo',
      x: 'Odontomari — Documento de auditoria funcional (versão 0.0.202) — gerado em 06/12/2026',
    },
  ]
  for (const secao of doc.secoes) {
    ps.push({ t: 'h1', x: secao.titulo })
    for (const p of secao.paragrafos || []) ps.push({ t: 'p', x: p })
    for (const lista of secao.listas || []) {
      if (lista.titulo) ps.push({ t: 'h2', x: lista.titulo })
      lista.itens.forEach((item, i) => {
        ps.push({ t: 'li', x: `${i + 1}. ${item}` })
      })
    }
  }
  return ps
}

export async function gerarAuditoria() {
  mkdirSync(DESTINO, { recursive: true })
  const arquivos = readdirSync(join(RAIZ, 'scripts', 'auditoria'))
    .filter((f) => /^modulo\d+\.mjs$/.test(f))
    .sort()
  for (const arq of arquivos) {
    const { doc } = await import(join(RAIZ, 'scripts', 'auditoria', arq))
    const buf = gerarDocx(paragrafosDoModulo(doc))
    const caminho = join(DESTINO, `${doc.mod}.docx`)
    writeFileSync(caminho, buf)
    console.log('auditoria: gerado', relative(RAIZ, caminho), buf.length, 'bytes')
  }
}

const executadoDireto =
  process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('gerar-auditoria.mjs')
if (executadoDireto) {
  gerarAuditoria().catch((e) => {
    console.error(e)
    process.exit(1)
  })
}
