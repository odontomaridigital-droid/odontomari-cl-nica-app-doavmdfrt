// Roda a geração + a validação dos .docx de auditoria (usado no QA).
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url))

const passos = ['rodar-auditoria.mjs', 'validar-auditoria.mjs']
for (const passo of passos) {
  const r = spawnSync(process.execPath, [join(AQUI, passo)], { stdio: 'inherit' })
  if (r.status !== 0) {
    console.error(`Falhou: ${passo}`)
    process.exit(1)
  }
}
