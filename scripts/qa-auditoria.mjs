// Verifica se os 4 .docx da auditoria existem; se não, gera (via rodar-auditoria.mjs).
import { spawnSync } from 'node:child_process'
import { readdirSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url))
const DESTINO = join(AQUI, '..', 'public', 'auditoria')

let docs = existsSync(DESTINO) ? readdirSync(DESTINO).filter((f) => f.endsWith('.docx')) : []
if (docs.length < 4) {
  const g = spawnSync(process.execPath, [join(AQUI, 'rodar-auditoria.mjs')], { encoding: 'utf8' })
  if (g.status !== 0) {
    console.error('qa-auditoria: falha ao gerar:', g.stderr)
    process.exit(1)
  }
  docs = readdirSync(DESTINO).filter((f) => f.endsWith('.docx'))
}

if (docs.length !== 4) {
  console.error(`qa-auditoria: ${docs.length} .docx encontrados (esperava 4)`)
  process.exit(1)
}
console.log('qa-auditoria: OK, 4 .docx em public/auditoria/')
