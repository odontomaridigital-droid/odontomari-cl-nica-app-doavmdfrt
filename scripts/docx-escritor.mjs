// Escritor mínimo de arquivos .docx (OOXML em ZIP) sem dependências externas.
// Usa zlib.deflateRawSync e monta o ZIP (cabeçalhos locais, diretório central, EOCD).
import { deflateRawSync } from 'node:zlib'

const TABELA_CRC = (() => {
  const t = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c
  }
  return t
})()

function crc32(buf) {
  let c = -1
  for (let i = 0; i < buf.length; i++) c = TABELA_CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ -1) >>> 0
}

// 2026-01-01 12:00 em formato MS-DOS (data fixa para o zip ser determinístico)
const DOS_HORA = ((12 << 11) | (0 << 5) | 0) & 0xffff
const DOS_DATA = (((2026 - 1980) << 9) | (1 << 5) | 1) & 0xffff

function esc(s) {
  return String(s)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

const ESTILO_POR_TIPO = {
  titulo: 'Title',
  subtitulo: 'Subtitle',
  h1: 'Heading1',
  h2: 'Heading2',
  p: 'BodyText',
  li: 'ListParagraph',
}

function paragrafo(item) {
  const estilo = ESTILO_POR_TIPO[item.t] || 'BodyText'
  const negrito = item.n ? '<w:rPr><w:b/></w:rPr>' : ''
  return `<w:p><w:pPr><w:pStyle w:val="${estilo}"/></w:pPr><w:r>${negrito}<w:t xml:space="preserve">${esc(item.x)}</w:t></w:r></w:p>`
}

function documentXml(paragrafos) {
  const corpo = paragrafos.map(paragrafo).join('')
  return (
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
    '<w:body>' +
    corpo +
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>' +
    '<w:pgMar w:top="1418" w:right="1418" w:bottom="1418" w:left="1418"/></w:sectPr>' +
    '</w:body></w:document>'
  )
}

const CONTENT_TYPES =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
  '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
  '<Default Extension="xml" ContentType="application/xml"/>' +
  '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
  '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
  '</Types>'

const RELS_RAIZ =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
  '</Relationships>'

const RELS_DOCUMENTO =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
  '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
  '</Relationships>'

const STYLES_XML =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
  '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">' +
  '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/>' +
  '<w:sz w:val="22"/></w:rPr></w:rPrDefault></w:docDefaults>' +
  '<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:pPr><w:spacing w:after="200"/></w:pPr>' +
  '<w:rPr><w:b/><w:sz w:val="44"/><w:color w:val="8B1A1A"/></w:rPr></w:style>' +
  '<w:style w:type="paragraph" w:styleId="Subtitle"><w:name w:val="Subtitle"/><w:pPr><w:spacing w:after="300"/></w:pPr>' +
  '<w:rPr><w:i/><w:sz w:val="24"/><w:color w:val="555555"/></w:rPr></w:style>' +
  '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:pPr><w:keepNext/><w:spacing w:before="320" w:after="120"/></w:pPr>' +
  '<w:rPr><w:b/><w:sz w:val="30"/><w:color w:val="8B1A1A"/></w:rPr></w:style>' +
  '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/></w:pPr>' +
  '<w:rPr><w:b/><w:sz w:val="25"/><w:color w:val="333333"/></w:rPr></w:style>' +
  '<w:style w:type="paragraph" w:styleId="BodyText"><w:name w:val="Body Text"/><w:pPr><w:spacing w:after="100"/></w:pPr></w:style>' +
  '<w:style w:type="paragraph" w:styleId="ListParagraph"><w:name w:val="List Paragraph"/>' +
  '<w:pPr><w:ind w:left="567"/><w:spacing w:after="80"/></w:pPr></w:style>' +
  '</w:styles>'

function montarZip(arquivos) {
  const partes = []
  const central = []
  let offset = 0

  for (const [nome, conteudo] of arquivos) {
    const nomeBuf = Buffer.from(nome, 'utf8')
    const dados = Buffer.from(conteudo, 'utf8')
    const comprimido = deflateRawSync(dados, { level: 9 })
    const crc = crc32(dados)

    const local = Buffer.alloc(30)
    local.writeUInt32LE(0x04034b50, 0)
    local.writeUInt16LE(20, 4)
    local.writeUInt16LE(0, 6)
    local.writeUInt16LE(8, 8)
    local.writeUInt16LE(DOS_HORA, 10)
    local.writeUInt16LE(DOS_DATA, 12)
    local.writeUInt32LE(crc, 14)
    local.writeUInt32LE(comprimido.length, 18)
    local.writeUInt32LE(dados.length, 22)
    local.writeUInt16LE(nomeBuf.length, 26)
    local.writeUInt16LE(0, 28)

    partes.push(local, nomeBuf, comprimido)

    const c = Buffer.alloc(46)
    c.writeUInt32LE(0x02014b50, 0)
    c.writeUInt16LE(20, 4)
    c.writeUInt16LE(20, 6)
    c.writeUInt16LE(0, 8)
    c.writeUInt16LE(8, 10)
    c.writeUInt16LE(DOS_HORA, 12)
    c.writeUInt16LE(DOS_DATA, 14)
    c.writeUInt32LE(crc, 16)
    c.writeUInt32LE(comprimido.length, 20)
    c.writeUInt32LE(dados.length, 24)
    c.writeUInt16LE(nomeBuf.length, 28)
    // restante zerado; offset do local:
    c.writeUInt32LE(offset, 42)
    central.push(Buffer.concat([c, nomeBuf]))

    offset += local.length + nomeBuf.length + comprimido.length
  }

  const dirCentral = Buffer.concat(central)
  const fim = Buffer.alloc(22)
  fim.writeUInt32LE(0x06054b50, 0)
  fim.writeUInt16LE(arquivos.length, 8)
  fim.writeUInt16LE(arquivos.length, 10)
  fim.writeUInt32LE(dirCentral.length, 12)
  fim.writeUInt32LE(offset, 16)

  return Buffer.concat([...partes, dirCentral, fim])
}

/** Gera um .docx (Buffer) a partir de uma lista de parágrafos tipados. */
export function gerarDocx(paragrafos) {
  const arquivos = [
    ['[Content_Types].xml', CONTENT_TYPES],
    ['_rels/.rels', RELS_RAIZ],
    ['word/document.xml', documentXml(paragrafos)],
    ['word/_rels/document.xml.rels', RELS_DOCUMENTO],
    ['word/styles.xml', STYLES_XML],
  ]
  return montarZip(arquivos)
}
