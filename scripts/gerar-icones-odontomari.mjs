/* Gera os ícones do PWA (192, 512, maskable) a partir do logo oficial.
   Chamado pelo plugin do Vite no build (não roda em `vite dev`).
   Usa sharp (a mesma dependência que o Vite já traz via Rolldown para
   otimizar imagens) para recortar o símbolo "m" da arte quadrada. */
import fs from 'fs'
import path from 'path'
import { createRequire } from 'module'
import { fileURLToPath } from 'url'

const require = createRequire(import.meta.url)
const __dirname = path.dirname(fileURLToPath(import.meta.url))

const TAMANHOS = [192, 512]
/** Faixa da imagem que contém o símbolo "m" (igual ao recorte via CSS do header). */
const TOPO = 0.06
const ALTURA_FAIXA = 0.42

export async function gerarIcones(fonte, dirSaida) {
  fs.mkdirSync(dirSaida, { recursive: true })
  let sharp
  try {
    sharp = require('sharp')
  } catch {
    console.warn('odontomari-pwa: sharp indisponível, ícones não gerados')
    return
  }

  const meta = await sharp(fonte).metadata()
  const largura = meta.width
  const alturaTotal = meta.height
  const alturaSlogan = Math.round(alturaTotal * 0.18)

  const recorte = {
    left: Math.round(largura * 0.12),
    top: Math.round(alturaTotal * TOPO),
    width: Math.round(largura * 0.76),
    height: Math.round(alturaTotal * ALTURA_FAIXA),
  }

  for (const tamanho of TAMANHOS) {
    const base = await sharp(fonte)
      .extract(recorte)
      .resize(tamanho, tamanho, { fit: 'contain', background: { r: 200, g: 32, b: 46, alpha: 1 } })
      .png()
      .toBuffer()

    fs.writeFileSync(path.join(dirSaida, `icon-${tamanho}.png`), base)

    // Maskable: símbolo em ~72% da área, sobre fundo vermelho da marca (zona de
    // segurança — Android recorta círculo).
    const areaUtil = Math.round(tamanho * 0.72)
    const simbolo = await sharp(fonte)
      .extract(recorte)
      .resize(areaUtil, areaUtil, {
        fit: 'contain',
        background: { r: 200, g: 32, b: 46, alpha: 1 },
      })
      .png()
      .toBuffer()
    const maskable = await sharp({
      create: {
        width: tamanho,
        height: tamanho,
        channels: 4,
        background: { r: 200, g: 32, b: 46, alpha: 1 },
      },
    })
      .composite([{ input: simbolo, gravity: 'center' }])
      .png()
      .toBuffer()
    fs.writeFileSync(path.join(dirSaida, `icon-maskable-${tamanho}.png`), maskable)
  }

  // Ícone 512 também vira favicon (favicon deve ser 32/48? navegadores aceitam 512).
  const favicon = await sharp(fonte)
    .extract(recorte)
    .resize(48, 48, { fit: 'contain', background: { r: 200, g: 32, b: 46, alpha: 1 } })
    .png()
    .toBuffer()
  fs.writeFileSync(path.join(dirSaida, 'favicon.png'), favicon)

  void alturaSlogan
  console.log(
    `odontomari-pwa: ícones gerados em ${dirSaida} (${TAMANHOS.join(', ')}, maskable, favicon 48)`,
  )
}
