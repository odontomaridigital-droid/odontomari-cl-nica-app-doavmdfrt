import type { ModuloAuditoria } from './tipos'
import { REVISOES, VERSAO_ATUAL, versoesDesde } from './revisao'

// ---------- CRC32 ----------
const TABELA_CRC32: number[] = (() => {
  const tabela = new Array<number>(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    tabela[n] = c >>> 0
  }
  return tabela
})()

function crc32(bytes: Uint8Array<ArrayBuffer>): number {
  let crc = 0xffffffff
  for (let i = 0; i < bytes.length; i++) {
    crc = TABELA_CRC32[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

// ---------- utilitários de bytes ----------
function utf8(texto: string): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(texto) as Uint8Array<ArrayBuffer>
}

function concat(...partes: Uint8Array<ArrayBuffer>[]): Uint8Array<ArrayBuffer> {
  const total = partes.reduce((s, p) => s + p.length, 0)
  const out = new Uint8Array(new ArrayBuffer(total))
  let pos = 0
  for (const p of partes) {
    out.set(p, pos)
    pos += p.length
  }
  return out
}

function u32(valor: number): Uint8Array<ArrayBuffer> {
  const b = new Uint8Array(new ArrayBuffer(4))
  const dv = new DataView(b.buffer)
  dv.setInt32(0, valor | 0, true)
  return b
}

function u16(valor: number): Uint8Array<ArrayBuffer> {
  const b = new Uint8Array(new ArrayBuffer(2))
  b[0] = valor & 0xff
  b[1] = (valor >>> 8) & 0xff
  return b
}

interface EntradaZip {
  nome: string
  bytes: Uint8Array<ArrayBuffer>
}

function entradaLocal(e: EntradaZip): Uint8Array<ArrayBuffer> {
  const crc = crc32(e.bytes)
  const nome = utf8(e.nome)
  return concat(
    u32(0x04034b50),
    u16(20),
    u16(0),
    u16(0),
    u16(0),
    u16(0),
    u32(crc),
    u32(e.bytes.length),
    u32(e.bytes.length),
    u16(nome.length),
    u16(0),
    nome,
    e.bytes,
  )
}

function diretorioCentral(e: EntradaZip, offset: number): Uint8Array<ArrayBuffer> {
  const crc = crc32(e.bytes)
  const nome = utf8(e.nome)
  return concat(
    u32(0x02014b50),
    u16(20),
    u16(20),
    u16(0),
    u16(0),
    u16(0),
    u16(0),
    u32(crc),
    u32(e.bytes.length),
    u32(e.bytes.length),
    u16(nome.length),
    u16(0),
    u16(0),
    u16(0),
    u16(0),
    u32(0),
    u32(offset),
    nome,
  )
}

function montarZip(entradas: EntradaZip[]): Blob {
  const locais: Uint8Array<ArrayBuffer>[] = []
  const centrais: Uint8Array<ArrayBuffer>[] = []
  let offset = 0
  for (const e of entradas) {
    const local = entradaLocal(e)
    locais.push(local)
    centrais.push(diretorioCentral(e, offset))
    offset += local.length
  }
  const central = concat(...centrais)
  const fim = concat(
    u32(0x06054b50),
    u16(0),
    u16(0),
    u16(entradas.length),
    u16(entradas.length),
    u32(central.length),
    u32(offset),
    u16(0),
  )
  return new Blob([concat(...locais, central, fim) as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  })
}

function esc(t: string): string {
  return t
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

const FONTE = 'Calibri'
const COR_TEXTO = '1F2937'
const COR_VERMELHA = 'B91C1C'
const COR_CINZA = '4B5563'

function paragrafo(
  texto: string,
  opts: {
    negrito?: boolean
    tamanho?: number
    cor?: string
    espacoAntes?: number
    corFundo?: string
  } = {},
): string {
  const runProps = `<w:rPr>${opts.corFundo ? `<w:shd w:val="clear" w:color="auto" w:fill="${opts.corFundo}"/>` : ''}<w:rFonts w:ascii="${FONTE}" w:hAnsi="${FONTE}"/>${opts.negrito ? '<w:b/>' : ''}<w:color w:val="${opts.cor ?? COR_TEXTO}"/><w:sz w:val="${(opts.tamanho ?? 11) * 2}"/></w:rPr>`
  const pProps = `<w:pPr>${opts.corFundo ? `<w:shd w:val="clear" w:color="auto" w:fill="${opts.corFundo}"/>` : ''}${opts.espacoAntes ? `<w:spacing w:before="${opts.espacoAntes}"/>` : ''}</w:pPr>`
  return `<w:p>${pProps}<w:r>${runProps}<w:t xml:space="preserve">${esc(texto)}</w:t></w:r></w:p>`
}

function itemLista(texto: string): string {
  const runProps = `<w:rPr><w:rFonts w:ascii="${FONTE}" w:hAnsi="${FONTE}"/><w:color w:val="${COR_TEXTO}"/><w:sz w:val="22"/></w:rPr>`
  return `<w:p><w:pPr><w:ind w:left="720" w:hanging="360"/></w:pPr><w:r>${runProps}<w:t xml:space="preserve">•  ${esc(texto)}</w:t></w:r></w:p>`
}

/**
 * Bloco de validade que abre o documento.
 *
 * POR QUÊ: até 09/12/2026 o Word saía com um subtítulo escrito à mão
 * ("versão 0.0.202 — gerado em 06/12/2026") enquanto o app estava na 0.0.289.
 * O auditor recebia um retrato ~87 publicações velho sem saber. Agora o
 * documento declara a versão real e em que versão este módulo foi revisado —
 * e diz, em texto, quantas publicações se passaram desde então.
 */
function blocoValidade(modulo: ModuloAuditoria): string[] {
  const revisao = REVISOES.find((r) => r.id === modulo.mod)
  const atras = revisao?.revisadoEm ? versoesDesde(revisao.revisadoEm, VERSAO_ATUAL) : null
  const hoje = new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })

  const situacao = !revisao?.revisadoEm
    ? 'SEM REGISTRO DE REVISÃO — este módulo não foi conferido contra a versão atual do sistema. Trate o conteúdo abaixo como NÃO VERIFICADO.'
    : atras === 0
      ? 'REVISADO NESTA VERSÃO — o conteúdo abaixo corresponde ao sistema na versão atual.'
      : `REVISADO NA VERSÃO ${revisao.revisadoEm} — ${atras} versão(ões) publicada(s) desde então. Confirme se o que está descrito ainda é o que o sistema faz.`

  const linhas = [
    'Validade deste documento',
    situacao,
    `Versão do sistema no momento da geração: ${VERSAO_ATUAL}. Última revisão deste módulo: ${revisao?.revisadoEm ?? 'não registrada'}.`,
  ]
  if (revisao?.nota) linhas.push(`O que mudou na última revisão: ${revisao.nota}`)
  linhas.push(
    'Este documento é um retrato do sistema na versão acima. Mudança publicada depois desta data não está descrita aqui.',
  )
  linhas.push(`Gerado em ${hoje}.`)
  return linhas
}

export function gerarDocx(modulo: ModuloAuditoria): Blob {
  const partes: string[] = []
  const hoje = new Date().toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })

  partes.push(
    paragrafo(modulo.titulo, { negrito: true, tamanho: 18, cor: COR_VERMELHA, espacoAntes: 0 }),
  )
  partes.push(
    paragrafo(
      `Auditoria funcional do sistema — Odontomari — versão ${VERSAO_ATUAL} — gerado em ${hoje}`,
      { tamanho: 10, cor: COR_CINZA, espacoAntes: 60 },
    ),
  )

  // Validade vem ANTES do conteúdo: é o que diz ao auditor se pode confiar no que lê.
  const validade = blocoValidade(modulo)
  partes.push(
    paragrafo(validade[0], { negrito: true, tamanho: 13, cor: COR_VERMELHA, espacoAntes: 240 }),
  )
  for (const linha of validade.slice(1)) {
    partes.push(paragrafo(linha, { tamanho: 10, cor: COR_CINZA }))
  }

  for (const secao of modulo.secoes) {
    partes.push(
      paragrafo(secao.titulo, { negrito: true, tamanho: 13, cor: COR_VERMELHA, espacoAntes: 240 }),
    )
    for (const p of secao.paragrafos) {
      partes.push(paragrafo(p))
    }
    for (const lista of secao.listas ?? []) {
      partes.push(paragrafo(lista.titulo, { negrito: true, tamanho: 11, espacoAntes: 120 }))
      for (const item of lista.itens) {
        partes.push(itemLista(item))
      }
    }
  }

  const corpo = partes.join('')

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>${corpo}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134"/></w:sectPr></w:body>
</w:document>`

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${FONTE}" w:hAnsi="${FONTE}"/><w:color w:val="${COR_TEXTO}"/><w:sz w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults>
</w:styles>`

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`

  const wordRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`

  return montarZip([
    { nome: '[Content_Types].xml', bytes: utf8(contentTypesXml) },
    { nome: '_rels/.rels', bytes: utf8(rootRelsXml) },
    { nome: 'word/document.xml', bytes: utf8(documentXml) },
    { nome: 'word/styles.xml', bytes: utf8(stylesXml) },
    { nome: 'word/_rels/document.xml.rels', bytes: utf8(wordRelsXml) },
  ])
}

/** Dispara o download do .docx no navegador com o nome do arquivo do módulo. */
export function baixarDocx(blob: Blob, nomeArquivo: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${nomeArquivo}.docx`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
