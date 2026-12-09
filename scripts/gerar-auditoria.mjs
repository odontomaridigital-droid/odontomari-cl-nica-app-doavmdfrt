// Gera os .docx da auditoria a partir do conteúdo em auditoria/modulo*.mjs,
// escrevendo em public/auditoria/. Chamado pelo plugin no vite.config.ts (build/dev)
// e executável à mão: node scripts/gerar-auditoria.mjs
//
// ⚠ O QUE MUDOU EM 09/12/2026 (e por quê): o subtítulo era escrito à mão —
// "versão 0.0.202 — gerado em 06/12/2026" — e o app já estava na 0.0.289. Todo
// Word entregue a um auditor carregava uma versão ~87 publicações velha, sem
// ninguém notar. Agora a versão e a data vêm do package.json e do relógio do
// build; e cada documento recebe um bloco de VALIDADE dizendo em que versão o
// módulo foi revisado e quantas versões se passaram desde então.
import { mkdirSync, writeFileSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gerarDocx } from './docx-escritor.mjs'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const DESTINO = join(RAIZ, 'public', 'auditoria')

/** Versão real do app (a mesma que o rodapé mostra ao usuário). */
const VERSAO_REAL = JSON.parse(readFileSync(join(RAIZ, 'package.json'), 'utf8')).version

/** Distância em publicações entre duas versões (0.0.x → diferença no patch). */
function versoesDesde(revisadoEm, atual) {
  if (!revisadoEm) return null
  const a = revisadoEm.split('.').map((n) => parseInt(n, 10) || 0)
  const b = atual.split('.').map((n) => parseInt(n, 10) || 0)
  if (b[0] !== a[0] || b[1] !== a[1]) return 999
  return Math.max(0, (b[2] || 0) - (a[2] || 0))
}

function paragrafosDoModulo(doc, revisao) {
  const atras = versoesDesde(revisao?.revisadoEm, VERSAO_REAL)
  const hoje = new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })

  const situacao = !revisao?.revisadoEm
    ? 'SEM REGISTRO DE REVISÃO — o módulo não foi conferido contra esta versão do sistema. Trate o conteúdo abaixo como não verificado.'
    : atras === 0
      ? 'REVISADO NESTA VERSÃO — o conteúdo abaixo corresponde ao sistema na versão atual.'
      : `REVISADO NA VERSÃO ${revisao.revisadoEm} — ${atras} versão(ões) publicada(s) desde então. Confira se o que está descrito ainda é o que o sistema faz.`

  const ps = [
    { t: 'titulo', x: doc.titulo },
    {
      t: 'subtitulo',
      x: `Odontomari — Documento de auditoria funcional — versão ${VERSAO_REAL} do sistema — gerado em ${hoje}`,
    },
    // Bloco de validade: vem ANTES do conteúdo, porque é o que diz ao auditor
    // se pode confiar no que vai ler.
    { t: 'h1', x: 'Validade deste documento' },
    { t: 'p', x: situacao },
    {
      t: 'p',
      x: `Versão do sistema no momento da geração: ${VERSAO_REAL}. Versão da última revisão deste módulo: ${
        revisao?.revisadoEm ? revisao.revisadoEm : 'não registrada'
      }.`,
    },
  ]
  if (revisao?.nota) ps.push({ t: 'p', x: `O que mudou na última revisão: ${revisao.nota}` })
  ps.push({
    t: 'p',
    x: 'Este documento é um retrato do sistema na versão acima. Mudança publicada depois desta data não está descrita aqui.',
  })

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

/**
 * Lê o registro de revisões do módulo de validade (fonte única: src/lib/auditoria/revisao.ts).
 * Parse por expressão regular de propósito: o Node não importa TypeScript aqui e
 * manter uma segunda cópia dos dados seria justamente o tipo de duplicação que
 * desatualiza documento.
 */
function lerRevisoes() {
  const fonte = readFileSync(join(RAIZ, 'src', 'lib', 'auditoria', 'revisao.ts'), 'utf8')
  const mapa = new Map()
  const bloco =
    /id:\s*'([^']+)',\s*\n?\s*revisadoEm:\s*(null|'([^']+)')(?:,\s*\n?\s*nota:\s*\n?\s*'((?:[^'\\]|\\.)*)')?/g
  let m
  while ((m = bloco.exec(fonte)) !== null) {
    mapa.set(m[1], {
      revisadoEm: m[2] === 'null' ? null : m[3],
      nota: m[4] ? m[4].replace(/\\'/g, "'") : undefined,
    })
  }
  return mapa
}

export async function gerarAuditoria() {
  mkdirSync(DESTINO, { recursive: true })
  const revisoes = lerRevisoes()
  const arquivos = readdirSync(join(RAIZ, 'scripts', 'auditoria'))
    .filter((f) => /^modulo\d+\.mjs$/.test(f))
    .sort()
  for (const arq of arquivos) {
    const { doc } = await import(join(RAIZ, 'scripts', 'auditoria', arq))
    const buf = gerarDocx(paragrafosDoModulo(doc, revisoes.get(doc.mod)))
    const caminho = join(DESTINO, `${doc.mod}.docx`)
    writeFileSync(caminho, buf)
    const rev = revisoes.get(doc.mod)
    console.log(
      'auditoria: gerado',
      relative(RAIZ, caminho),
      buf.length,
      'bytes',
      '| versao',
      VERSAO_REAL,
      '| revisado em',
      rev?.revisadoEm ?? 'NAO REGISTRADO',
    )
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
