// Valida os .docx de public/auditoria/ (assinatura ZIP + presença de document.xml e styles.xml).
import { readFileSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const DESTINO = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'auditoria')
const arquivos = readdirSync(DESTINO).filter((f) => f.endsWith('.docx'))
if (arquivos.length === 0) {
  console.error('Nenhum .docx encontrado em public/auditoria/')
  process.exit(1)
}
let ok = true
for (const nome of arquivos) {
  const b = readFileSync(join(DESTINO, nome))
  const assinatura = b.subarray(0, 2).toString('latin1') === 'PK'
  const fimOk = b.subarray(b.length - 22).readUInt32LE(0) === 0x06054b50
  const qtd = b.subarray(b.length - 22).readUInt16LE(10)
  const texto = b.toString('latin1')
  const temDocXml = texto.includes('word/document.xml')
  const temStyles = texto.includes('word/styles.xml')
  const passou = assinatura && fimOk && qtd >= 5 && temDocXml && temStyles
  console.log(
    `${passou ? 'OK  ' : 'ERRO'} ${nome}: ${b.length} bytes, entradas=${qtd}, assinatura=${assinatura}, document.xml=${temDocXml}, styles.xml=${temStyles}`,
  )
  if (!passou) ok = false
}
process.exit(ok ? 0 : 1)
