// Geração dos documentos Word da auditoria funcional — teste local do pacote.
// Uso: node scripts/gerar-docx-teste.mjs (escreve os 4 .docx em /tmp).
import { execSync } from 'node:child_process'
import { writeFileSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const raiz = process.cwd()
const dirTmp = mkdtempSync(join(tmpdir(), 'auditoria-'))

// Compila os módulos TS para JS avaliável dentro do Node (esbuild, já presente via Vite).
const arquivos = ['tipos', 'modulo1', 'modulo2', 'modulo3', 'modulo4', 'modulos', 'docx']
const codigos = {}
for (const a of arquivos) {
  const js = execSync(
    `npx esbuild src/lib/auditoria/${a}.ts --bundle --format=esm --charset=utf8`,
    { cwd: raiz, encoding: 'utf8' },
  )
  // Converte o ESM em algo atribuível a um módulo de CommonJS para encadear imports.
  codigos[a] = js
    .replace(/import\s*\{([^}]*)\}\s*from\s*"[^"]*";/g, 'const {$1} = modulos["$1"];')
    .replace(/import\s+type\s*\{[^}]*\}\s*from\s*"[^"]*";/g, '')
    .replace(/export\s*\{([^}]*)\};?/g, '')
}

// Simples runtime de módulos em memória, respeitando a ordem de dependência.
const modulos = {}
const carregar = (nome, codigo) => {
  const fn = new Function('modulos', 'exports', `'use strict';${codigo}; return exports`)
  const exports = {}
  fn(modulos, exports)
  modulos[nome] = exports
}

// Em ordem de dependência: tipos -> modulo1..4 -> modulos -> docx.
carregar('tipos', codigos['tipos'])
carregar('modulo1', codigos['modulo1'])
carregar('modulo2', codigos['modulo2'])
carregar('modulo3', codigos['modulo3'])
carregar('modulo4', codigos['modulo4'])
carregar('modulos', codigos['modulos'])
carregar('docx', codigos['docx'])

const lista = modulos['modulos'].MODULOS_AUDITORIA
if (!lista || lista.length !== 4) {
  console.error('ERRO: esperados 4 módulos, obtidos:', lista ? lista.length : lista)
  process.exit(1)
}

let erros = 0
for (const m of lista) {
  const blob = modulos['docx'].gerarDocx(m.doc)
  const bytes = Buffer.from(await blob.arrayBuffer())
  const destino = join(dirTmp, `${m.nomeArquivo}.docx`)
  writeFileSync(destino, bytes)
  // Assinatura PK\x03\x04 e presença do document.xml
  const pk = bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04
  const temDoc = bytes.includes(Buffer.from('word/document.xml'))
  const ok = pk && temDoc && bytes.length > 2000
  if (!ok) erros++
  console.log(
    `${ok ? 'OK ' : 'ERRO'} ${m.doc.titulo} -> ${destino} (${bytes.length} bytes, PK:${pk}, document.xml:${temDoc})`,
  )
}

// Proibidos no texto: coleções, arquivos, código e os termos banidos.
const proibidos = [
  /\borcament/i,
  /\breceita/i,
  /cole\w*\s+pb_/i,
  /\.tsx?/i,
  /\.mjs/i,
  /PocketBase/i,
  /migration/i,
]
const textos = lista.map((m) => JSON.stringify(m.doc)).join('\n')
for (const p of proibidos) {
  if (p.test(textos)) {
    console.error('VIOLAÇÃO:', p)
    erros++
  }
}
console.log(erros === 0 ? 'TUDO OK' : `${erros} problema(s)`)
process.exit(erros === 0 ? 0 : 1)
