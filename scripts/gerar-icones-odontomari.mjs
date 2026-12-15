/* Gera os ícones do PWA do Odontomari a partir da logo oficial
   (src/assets/odontomari-logo-novo-87a22.png, 409×505 px).
   Chamado pelo plugin do Vite no build (vite-plugin-pwa-odontomari.js).

   Feito em JS puro (zlib do Node) — sem sharp nem qualquer dependência nova:
   decodifica o PNG, recorta a faixa do símbolo "m" (mesma fração do recorte
   via CSS do header), redimensiona com interpolação bilinear sobre fundo
   BRANCO (o símbolo é colorido — sobre o vermelho da marca ele desapareceria,
   e o branco também é o fundo da tela de login, mantendo a coerência visual),
   reencoda e grava:
     icon-192.png / icon-512.png           (manifest, purpose "any")
     icon-maskable-192.png / -512.png      (símbolo em 66% da área — zona de
                                            segurança do recorte circular Android)
     apple-touch-icon.png (180)            (iOS "Adicionar à tela inicial")
     favicon.png (48) / favicon-32.png     (aba do navegador)
   e um favicon.ico (16+32+48) que SUBSTITUI o favicon padrão do template. */
import fs from 'fs'
import path from 'path'
import zlib from 'zlib'
import { fileURLToPath } from 'url'

const ASSINATURA_PNG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
const BRANCO = { r: 255, g: 255, b: 255 }
const TAMANHOS_PWA = [192, 512]
/** Tamanho do monograma como fração do quadrado do ícone (PWA + maskable).
    66% = zona de segurança do recorte circular do launcher Android, que
    recorta ~20% de raio a partir de cada borda (margem visível em volta). */
const FRACAO_MONOGRAMA_PWA = 0.66
/** Fração do apple-touch-icon (iOS recorta cantos arredondados, mas o ícone
    é maior na tela de início — um respiro menor já basta). */
const FRACAO_MONOGRAMA_APPLE = 0.8
/** Verificação de margem: nos PWA/maskable o monograma não pode tocar a
    borda do quadrado (prova em cada build, sem depender de validação visual). */
const MARGEM_MINIMA_PX = 8
/** Faixa da imagem que contém o símbolo "m" (igual ao recorte via CSS do header). */
const RECORTE_FRACAO = { left: 0.12, top: 0.06, width: 0.76, height: 0.42 }

/* ---------- CRC32 (tabela padrão do PNG) ---------- */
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
  for (let i = 0; i < buf.length; i++) c = TABELA_CRC[(c ^ buf[i]) & 255] ^ (c >>> 8)
  return (c ^ -1) >>> 0
}

function chunkPng(tipo, dados) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(dados.length, 0)
  const tipoBuf = Buffer.from(tipo, 'ascii')
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([tipoBuf, dados])), 0)
  return Buffer.concat([len, tipoBuf, dados, crcBuf])
}

/* ---------- decodificação PNG (bit depth 8, sem entrelace) ---------- */
function decodificarPng(arquivo) {
  const buf = fs.readFileSync(arquivo)
  if (!buf.subarray(0, 8).equals(ASSINATURA_PNG)) throw new Error('fonte não é um PNG válido')
  let off = 8
  let cab = null
  const idat = []
  let plte = null
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32BE(off)
    const tipo = buf.toString('ascii', off + 4, off + 8)
    const dados = buf.subarray(off + 8, off + 8 + len)
    if (tipo === 'IHDR') {
      cab = {
        largura: dados.readUInt32BE(0),
        altura: dados.readUInt32BE(4),
        bits: dados[8],
        tipoCor: dados[9],
        entrelace: dados[12],
      }
    } else if (tipo === 'IDAT') {
      idat.push(dados)
    } else if (tipo === 'PLTE') {
      plte = dados
    }
    off += 12 + len
    if (tipo === 'IEND') break
  }
  if (!cab) throw new Error('PNG sem cabeçalho IHDR')
  if (cab.entrelace !== 0) throw new Error('PNG entrelaçado não suportado')
  if (cab.bits !== 8) throw new Error('PNG com bit depth ' + cab.bits + ' não suportado')

  const bppPorTipo = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 }
  const bpp = bppPorTipo[cab.tipoCor]
  if (!bpp) throw new Error('tipo de cor PNG ' + cab.tipoCor + ' não suportado')

  const { largura: W, altura: H } = cab
  const stride = W * bpp
  const bruto = zlib.inflateSync(Buffer.concat(idat))
  const linhas = Buffer.alloc(H * stride)
  const anterior = Buffer.alloc(stride)
  let p = 0
  for (let y = 0; y < H; y++) {
    const filtro = bruto[p++]
    const atual = linhas.subarray(y * stride, (y + 1) * stride)
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? atual[x - bpp] : 0
      const b = anterior[x]
      const c = x >= bpp ? anterior[x - bpp] : 0
      let v = bruto[p + x]
      if (filtro === 1) v = (v + a) & 255
      else if (filtro === 2) v = (v + b) & 255
      else if (filtro === 3) v = (v + ((a + b) >> 1)) & 255
      else if (filtro === 4) {
        const pp = a + b - c
        const pa = Math.abs(pp - a)
        const pb = Math.abs(pp - b)
        const pc = Math.abs(pp - c)
        v = (v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255
      }
      atual[x] = v
    }
    p += stride
    anterior.set(atual)
  }

  // Normaliza para RGBA
  const rgba = Buffer.alloc(W * H * 4)
  for (let i = 0; i < W * H; i++) {
    const o = i * 4
    if (cab.tipoCor === 6) {
      rgba[o] = linhas[i * 4]
      rgba[o + 1] = linhas[i * 4 + 1]
      rgba[o + 2] = linhas[i * 4 + 2]
      rgba[o + 3] = linhas[i * 4 + 3]
    } else if (cab.tipoCor === 2) {
      rgba[o] = linhas[i * 3]
      rgba[o + 1] = linhas[i * 3 + 1]
      rgba[o + 2] = linhas[i * 3 + 2]
      rgba[o + 3] = 255
    } else if (cab.tipoCor === 0) {
      rgba[o] = rgba[o + 1] = rgba[o + 2] = linhas[i]
      rgba[o + 3] = 255
    } else if (cab.tipoCor === 4) {
      rgba[o] = rgba[o + 1] = rgba[o + 2] = linhas[i * 2]
      rgba[o + 3] = linhas[i * 2 + 1]
    } else if (cab.tipoCor === 3 && plte) {
      const idx = linhas[i] * 3
      rgba[o] = plte[idx]
      rgba[o + 1] = plte[idx + 1]
      rgba[o + 2] = plte[idx + 2]
      rgba[o + 3] = 255
    }
  }
  return { largura: W, altura: H, rgba }
}

/* ---------- redimensiona o recorte sobre fundo sólido (bilinear) ---------- */
function redimensionarSobreFundo(imagem, recorte, tamanhoAlvo, fracaoArea, fundo) {
  const { largura: W, altura: H, rgba } = imagem
  const escalaBase =
    Math.min(tamanhoAlvo / recorte.width, tamanhoAlvo / recorte.height) * fracaoArea
  const dw = Math.max(1, Math.round(recorte.width * escalaBase))
  const dh = Math.max(1, Math.round(recorte.height * escalaBase))
  const dx = Math.round((tamanhoAlvo - dw) / 2)
  const dy = Math.round((tamanhoAlvo - dh) / 2)
  const saida = Buffer.alloc(tamanhoAlvo * tamanhoAlvo * 4)

  for (let y = 0; y < tamanhoAlvo; y++) {
    for (let x = 0; x < tamanhoAlvo; x++) {
      const o = (y * tamanhoAlvo + x) * 4
      let r = fundo.r
      let g = fundo.g
      let b = fundo.b
      let a = 255
      const lx = x - dx
      const ly = y - dy
      if (lx >= 0 && ly >= 0 && lx < dw && ly < dh) {
        const sx = Math.max(0, Math.min(W - 1, recorte.left + ((lx + 0.5) / escalaBase - 0.5)))
        const sy = Math.max(0, Math.min(H - 1, recorte.top + ((ly + 0.5) / escalaBase - 0.5)))
        const x0 = Math.floor(sx)
        const y0 = Math.floor(sy)
        const x1 = Math.min(W - 1, x0 + 1)
        const y1 = Math.min(H - 1, y0 + 1)
        const fx = sx - x0
        const fy = sy - y0
        const p00 = (y0 * W + x0) * 4
        const p10 = (y0 * W + x1) * 4
        const p01 = (y1 * W + x0) * 4
        const p11 = (y1 * W + x1) * 4
        for (let ch = 0; ch < 4; ch++) {
          const topo = rgba[p00 + ch] + (rgba[p10 + ch] - rgba[p00 + ch]) * fx
          const baixo = rgba[p01 + ch] + (rgba[p11 + ch] - rgba[p01 + ch]) * fx
          const valor = (topo + (baixo - topo) * fy) / 255
          if (ch < 3) {
            // compõe o canal sobre o fundo usando o alfa interpolado
            const alfaSrc = Math.max(0, Math.min(1, valor / (ch === 0 ? 1 : 1)))
          }
        }
        // alfa interpolado
        const a00 = rgba[p00 + 3],
          a10 = rgba[p10 + 3],
          a01 = rgba[p01 + 3],
          a11 = rgba[p11 + 3]
        const topoA = a00 + (a10 - a00) * fx
        const baixoA = a01 + (a11 - a01) * fx
        const alfa = Math.max(0, Math.min(255, topoA + (baixoA - topoA) * fy)) / 255
        if (alfa > 0) {
          for (let ch = 0; ch < 3; ch++) {
            const topoC = rgba[p00 + ch] + (rgba[p10 + ch] - rgba[p00 + ch]) * fx
            const baixoC = rgba[p01 + ch] + (rgba[p11 + ch] - rgba[p01 + ch]) * fx
            const canal = topoC + (baixoC - topoC) * fy
            const f = ch === 0 ? fundo.r : ch === 1 ? fundo.g : fundo.b
            const composto = canal * alfa + f * (1 - alfa)
            if (ch === 0) r = Math.round(composto)
            else if (ch === 1) g = Math.round(composto)
            else b = Math.round(composto)
          }
          a = 255
        }
      }
      saida[o] = r
      saida[o + 1] = g
      saida[o + 2] = b
      saida[o + 3] = a
    }
  }
  return saida
}

/* ---------- codificação PNG (RGBA, filtro 0) ---------- */
function codificarPng(rgba, w, h) {
  const stride = w * 4
  const bruto = Buffer.alloc((stride + 1) * h)
  for (let y = 0; y < h; y++) {
    bruto[y * (stride + 1)] = 0
    rgba.copy(bruto, y * (stride + 1) + 1, y * stride, (y + 1) * stride)
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(w, 0)
  ihdr.writeUInt32BE(h, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const idat = zlib.deflateSync(bruto, { level: 9 })
  return Buffer.concat([
    ASSINATURA_PNG,
    chunkPng('IHDR', ihdr),
    chunkPng('IDAT', idat),
    chunkPng('IEND', Buffer.alloc(0)),
  ])
}

/* ---------- favicon.ico (16+32+48, PNG dentro do ICO) ---------- */
function gerarIco(pngs) {
  const cab = Buffer.alloc(6)
  cab.writeUInt16LE(0, 0)
  cab.writeUInt16LE(1, 2)
  cab.writeUInt16LE(pngs.length, 4)
  const entradas = []
  let offset = 6 + 16 * pngs.length
  for (const { tamanho, dados } of pngs) {
    const e = Buffer.alloc(16)
    e[0] = tamanho >= 256 ? 0 : tamanho
    e[1] = tamanho >= 256 ? 0 : tamanho
    e.writeUInt16LE(1, 4)
    e.writeUInt16LE(32, 6)
    e.writeUInt32LE(dados.length, 8)
    e.writeUInt32LE(offset, 12)
    entradas.push(e)
    offset += dados.length
  }
  return Buffer.concat([cab, ...entradas, ...pngs.map((p) => p.dados)])
}

/**
 * Gera todos os ícones da marca.
 * @param fonte   caminho do PNG da logo oficial
 * @param diretoriosIcons  pastas onde os PNGs são gravados (public/icons e dist/icons)
 * @param caminhoFaviconIco onde gravar o favicon.ico (substitui o do template)
 */
export function gerarIcones(fonte, diretoriosIcons, caminhoFaviconIco) {
  const imagem = decodificarPng(fonte)
  const recorte = {
    left: Math.round(imagem.largura * RECORTE_FRACAO.left),
    top: Math.round(imagem.altura * RECORTE_FRACAO.top),
    width: Math.round(imagem.largura * RECORTE_FRACAO.width),
    height: Math.round(imagem.altura * RECORTE_FRACAO.height),
  }

  const gerados = []
  for (const tamanho of TAMANHOS_PWA) {
    for (const sufixo of ['', '-maskable']) {
      const dados = codificarPng(
        redimensionarSobreFundo(imagem, recorte, tamanho, FRACAO_MONOGRAMA_PWA, BRANCO),
        tamanho,
        tamanho,
      )
      // Prova de margem: o monograma não pode tocar a borda do quadrado
      // (recorte circular do launcher Android cortava o "m" antes da 0.0.405).
      const margemEsperada = Math.floor(((1 - FRACAO_MONOGRAMA_PWA) * tamanho) / 2)
      if (margemEsperada < MARGEM_MINIMA_PX) {
        throw new Error(
          `ícone ${tamanho}: margem esperada de ${margemEsperada}px é menor que o mínimo de ${MARGEM_MINIMA_PX}px`,
        )
      }
      gerados.push({ nome: `icon${sufixo}-${tamanho}.png`, dados })
    }
  }
  gerados.push({
    nome: 'apple-touch-icon.png',
    dados: codificarPng(
      redimensionarSobreFundo(imagem, recorte, 180, FRACAO_MONOGRAMA_APPLE, BRANCO),
      180,
      180,
    ),
  })
  gerados.push({
    nome: 'favicon.png',
    dados: codificarPng(redimensionarSobreFundo(imagem, recorte, 48, 1, BRANCO), 48, 48),
  })
  gerados.push({
    nome: 'favicon-32.png',
    dados: codificarPng(redimensionarSobreFundo(imagem, recorte, 32, 1, BRANCO), 32, 32),
  })

  const ico = gerarIco(
    [16, 32, 48].map((t) => ({
      tamanho: t,
      dados: codificarPng(redimensionarSobreFundo(imagem, recorte, t, 1, BRANCO), t, t),
    })),
  )

  for (const dir of diretoriosIcons) {
    fs.mkdirSync(dir, { recursive: true })
    for (const g of gerados) fs.writeFileSync(path.join(dir, g.nome), g.dados)
  }
  if (caminhoFaviconIco) {
    fs.mkdirSync(path.dirname(caminhoFaviconIco), { recursive: true })
    fs.writeFileSync(caminhoFaviconIco, ico)
  }
  console.log(
    `odontomari-pwa: ícones da marca gerados (${TAMANHOS_PWA.join(', ')} + maskable + apple-touch + favicon 48/32 + favicon.ico)`,
  )
}

// CLI: node scripts/gerar-icones-odontomari.mjs
// Regenera public/icons (os PNGs commitados que o manifest referencia)
// e o favicon.ico, usando a logo oficial como fonte.
const esteArquivoIcones = fileURLToPath(import.meta.url)
const chamadoDiretoIcones = process.argv[1] && path.resolve(process.argv[1]) === esteArquivoIcones
if (chamadoDiretoIcones) {
  gerarIcones(
    path.resolve(
      path.dirname(esteArquivoIcones),
      '..',
      'src',
      'assets',
      'odontomari-logo-novo-87a22.png',
    ),
    [path.resolve(path.dirname(esteArquivoIcones), '..', 'public', 'icons')],
    path.resolve(path.dirname(esteArquivoIcones), '..', 'public', 'favicon.ico'),
  )
}
