import { jsPDF } from 'jspdf'
import logoUrl from '@/assets/odontomari-logo-novo-87a22.png'
import type { ExamePedido } from '@/lib/examesRadiografia'
import { TIPOS_EXAME } from '@/lib/examesRadiografia'
import { formatDateBr } from '@/lib/formatters'
import type { PedidoExame } from '@/services/pedidosExame'

/**
 * PDF do Pedido de Exame Radiográfico — MESMO gabarito do receituário
 * (src/lib/receitaPdf.ts): mesmas cores, mesma margem, mesma logo recortada
 * (fração do slogan), mesmos helpers de quebra de texto e o mesmo bloco de
 * assinatura (imagem do punho quando cadastrada, linha em branco quando não).
 *
 * Diferenças para o exame:
 *  - título "Solicitação de Exame Radiográfico", com número do pedido e data;
 *  - UM BLOCO POR EXAME (ex.: "radiografia periapical — dentes 26 e 27"), já
 *    que o pedido não tem "tipo": cada item da lista `exames` leva os PRÓPRIOS
 *    dentes e/ou região;
 *  - urgência destacada em vermelho quando o pedido é urgente;
 *  - título do dentista vindo de configuracoes.dentista_titulo (NUNCA "Dr."
 *    fixo) antes do nome, e CRO por extenso.
 */

const VERMELHO: [number, number, number] = [200, 32, 46] // marca-vermelho #C8202E
const VERMELHO_ESCURO: [number, number, number] = [163, 26, 38] // #A31A26
const VERMELHO_CLARO: [number, number, number] = [251, 233, 235] // #FBE9EB
const GRAFITE: [number, number, number] = [43, 47, 51] // #2B2F33
const CINZA: [number, number, number] = [75, 79, 84] // #4B4F54
const CINZA_CLARO: [number, number, number] = [148, 152, 158]

const MARGEM = 16
const LARGURA_UTIL = 210 - MARGEM * 2

/** Nome amigável do arquivo: Exame-NomePaciente-AAAA-MM-DD.pdf */
export function nomeArquivoExame(pacienteNome: string, data?: string): string {
  const slug = (pacienteNome || 'Paciente')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const dia = (data || '').split(' ')[0].split('T')[0] || 'sem-data'
  return `Exame-${slug}-${dia}.pdf`
}

/** "radiografia periapical — dentes 26 e 27" / "tomografia — região: seio maxilar" */
export function resumoExame(exame: ExamePedido): string {
  const tipo = TIPOS_EXAME[exame?.exame] || 'Exame'
  const dentes = Array.isArray(exame?.dentes) ? exame.dentes.filter(Boolean) : []
  const regiao = (exame?.regiao || '').trim()
  if (dentes.length > 0 && regiao)
    return `${tipo.toLowerCase()} — dentes ${dentes.join(', ')}; região: ${regiao}`
  if (dentes.length > 0) return `${tipo.toLowerCase()} — dentes ${dentes.join(', ')}`
  if (regiao) return `${tipo.toLowerCase()} — região: ${regiao}`
  return tipo.toLowerCase()
}

function quebrarPalavra(doc: jsPDF, texto: string, largura: number): string[] {
  const linhas: string[] = []
  for (const bruta of texto.split(/\r?\n/)) {
    let atual = ''
    for (const palavra of bruta.split(/\s+/).filter(Boolean)) {
      const tentativa = atual ? `${atual} ${palavra}` : palavra
      if (doc.getTextWidth(tentativa) <= largura) {
        atual = tentativa
      } else if (atual) {
        linhas.push(atual)
        atual = palavra
      } else {
        // palavra maior que a linha: corta caractere a caractere
        let pedaco = ''
        for (const ch of palavra) {
          if (doc.getTextWidth(pedaco + ch) <= largura) {
            pedaco += ch
          } else {
            linhas.push(pedaco)
            pedaco = ch
          }
        }
        atual = pedaco
      }
    }
    linhas.push(atual)
  }
  return linhas
}

/** Desenha o texto respeitando a largura útil; devolve o y depois da última linha. */
function desenharParagrafo(
  doc: jsPDF,
  texto: string,
  x: number,
  y: number,
  largura: number,
  alturaLinha: number,
): number {
  let yy = y
  for (const linha of quebrarPalavra(doc, texto, largura)) {
    doc.text(linha, x, yy)
    yy += alturaLinha
  }
  return yy
}

export interface DadosPdfExame {
  pedido: Pick<PedidoExame, 'id' | 'exames' | 'hipotese' | 'urgencia' | 'created'> & {
    created?: string
  }
  pacienteNome: string
  config?: {
    nome_clinica?: string
    dentista_nome?: string
    dentista_cro?: string
    dentista_titulo?: string
    dentista_cro_uf?: string
  }
  /** URL da assinatura do USUÁRIO emissor (users.assinatura) — '' = linha em branco */
  assinatura_url?: string
}

/**
 * Gera o PDF do pedido de exame e devolve o arquivo em memória (o chamador
 * guarda em `pedidos_exame.pdf` — arquivo protegido — com pedidosExameService.
 * arquivarPdf, igual ao fluxo de receitas.pdf_assinado).
 */
export async function gerarPdfExame(
  dados: DadosPdfExame,
): Promise<{ blob: Blob; nomeArquivo: string }> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const exames: ExamePedido[] = Array.isArray(dados.pedido.exames) ? dados.pedido.exames : []

  // ===== logo (asset da marca) — idêntico ao receituário =====
  const FRACAO_SLOGAN = 0.18
  const ALTURA_LOGO = 20
  const yLogo = MARGEM - 4
  let logoDesenhada = false
  try {
    const img = new Image()
    img.src = logoUrl
    await new Promise<void>((resolve) => {
      img.onload = () => resolve()
      img.onerror = () => resolve() // segue sem logo em vez de falhar
    })
    if (img.complete && img.naturalWidth > 0) {
      const alturaDesenhada = ALTURA_LOGO / (1 - FRACAO_SLOGAN)
      const larguraLogo = alturaDesenhada * (img.naturalWidth / img.naturalHeight)
      const pixelRatio = img.naturalHeight * FRACAO_SLOGAN
      const alturaPx = Math.max(1, Math.round(img.naturalHeight - pixelRatio))
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = alturaPx
      const ctx = canvas.getContext('2d')
      if (ctx) {
        ctx.drawImage(img, 0, 0, img.naturalWidth, alturaPx, 0, 0, img.naturalWidth, alturaPx)
        const recortada = canvas.toDataURL('image/png')
        doc.addImage(recortada, 'PNG', MARGEM, yLogo, larguraLogo, ALTURA_LOGO)
        logoDesenhada = true
      }
    }
  } catch {
    // sem logo, o cabeçalho cai para o texto da marca
  }

  // ===== cabeçalho =====
  let ySlogan: number
  if (logoDesenhada) {
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(9.5)
    doc.setTextColor(...VERMELHO)
    const larguraLogo = (ALTURA_LOGO / (1 - FRACAO_SLOGAN)) * (409 / 505)
    doc.text('semeando sorrisos', MARGEM + larguraLogo / 2, yLogo + ALTURA_LOGO + 4.5, {
      align: 'center',
    })
    ySlogan = yLogo + ALTURA_LOGO + 4.5
  } else {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(16)
    const larguraOdonto = doc.getStringUnitWidth('Odonto') * 16
    doc.setTextColor(...VERMELHO)
    doc.text('Odonto', MARGEM, MARGEM + 6)
    doc.setTextColor(...GRAFITE)
    doc.text('mari', MARGEM + larguraOdonto, MARGEM + 6)
    ySlogan = MARGEM + 12
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(9.5)
    doc.setTextColor(...VERMELHO)
    doc.text('semeando sorrisos', MARGEM, ySlogan)
  }

  // tipo de documento à direita
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...CINZA)
  doc.text('Solicitação de Exame', 210 - MARGEM, yLogo + 4, { align: 'right' })
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(...VERMELHO)
  doc.text('Exame Radiográfico', 210 - MARGEM, yLogo + 10, { align: 'right' })

  // faixa vermelha separadora
  const ySeparador = Math.max(ySlogan + 6, yLogo + 14) + 4
  doc.setDrawColor(...VERMELHO)
  doc.setLineWidth(0.8)
  doc.line(MARGEM, ySeparador, 210 - MARGEM, ySeparador)

  // ===== dados do paciente + número do pedido =====
  let y = ySeparador + 10
  doc.setFontSize(7)
  doc.setTextColor(...CINZA_CLARO)
  doc.setFont('helvetica', 'normal')
  doc.text('PACIENTE', MARGEM, y)
  doc.text('DATA DE EMISSÃO', 78, y)
  doc.text('Nº DO PEDIDO', 134, y)

  doc.setFontSize(10)
  doc.setTextColor(...GRAFITE)
  doc.setFont('helvetica', 'bold')
  doc.text(dados.pacienteNome || '—', MARGEM, y + 5)
  doc.text(formatDateBr(dados.pedido.created) || '—', 78, y + 5)
  const numero = (dados.pedido.id || '').slice(-8).toUpperCase()
  doc.text(numero, 134, y + 5)

  // ===== exames: UM BLOCO POR EXAME =====
  y += 14
  exames.forEach((exame, i) => {
    if (y > 262) {
      doc.addPage()
      y = MARGEM
    }

    // número dentro de círculo claro
    doc.setFillColor(...VERMELHO_CLARO)
    doc.circle(MARGEM + 2.2, y - 1.4, 2.2, 'F')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    doc.setTextColor(...VERMELHO_ESCURO)
    doc.text(String(i + 1), MARGEM + 2.2, y - 0.7, { align: 'center' })

    doc.setFontSize(11)
    doc.setTextColor(...GRAFITE)
    const linhasNome = textoSeguroDoc(doc, resumoExame(exame), LARGURA_UTIL - 8)
    doc.text(linhasNome[0], MARGEM + 6, y)
    y += 5.5
  })

  // ===== urgência destacada =====
  const urgente = dados.pedido.urgencia === 'urgente'
  if (urgente) {
    if (y > 252) {
      doc.addPage()
      y = MARGEM
    }
    y += 2
    doc.setFillColor(...VERMELHO_CLARO)
    doc.roundedRect(MARGEM, y - 4.5, LARGURA_UTIL, 9, 1.5, 1.5, 'F')
    doc.setDrawColor(...VERMELHO)
    doc.setLineWidth(0.4)
    doc.roundedRect(MARGEM, y - 4.5, LARGURA_UTIL, 9, 1.5, 1.5, 'S')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.5)
    doc.setTextColor(...VERMELHO_ESCURO)
    doc.text('URGÊNCIA — EXAME PARA REALIZAR O QUANTO ANTES', MARGEM + 3, y + 1)
    y += 9
  }

  // ===== hipótese clínica =====
  if (dados.pedido.hipotese?.trim()) {
    if (y > 250) {
      doc.addPage()
      y = MARGEM
    }
    y += 2
    doc.setDrawColor(226, 232, 240)
    doc.setLineWidth(0.3)
    doc.line(MARGEM, y, 210 - MARGEM, y)
    y += 6
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    doc.setTextColor(...CINZA_CLARO)
    doc.text('HIPÓTESE CLÍNICA / INDICAÇÃO', MARGEM, y)
    y += 5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.setTextColor(...CINZA)
    y = desenharParagrafo(doc, dados.pedido.hipotese.trim(), MARGEM, y, LARGURA_UTIL, 4.8)
  }

  // ===== assinatura (mesma regra do receituário) =====
  const titulo = (dados.config?.dentista_titulo || '').trim()
  const nomeDentista = dados.config?.dentista_nome || 'Dentista'
  const rotuloDentista = titulo ? `${titulo} ${nomeDentista}` : nomeDentista
  const cro = (dados.config?.dentista_cro || '').trim()
  const uf = (dados.config?.dentista_cro_uf || '').trim()
  const croTexto = cro
    ? uf && !cro.toUpperCase().includes(uf.toUpperCase())
      ? `${cro} - ${uf}`
      : cro
    : ''

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(...GRAFITE)
  const larguraLinha = 56
  const xLinha = 105 - larguraLinha / 2
  if (y > 255) {
    doc.addPage()
    y = MARGEM + 10
  }
  let assinaturaColada = false
  if (dados.assinatura_url) {
    try {
      const imgAssinatura = new Image()
      imgAssinatura.crossOrigin = 'anonymous'
      imgAssinatura.src = dados.assinatura_url
      await new Promise<void>((resolve) => {
        imgAssinatura.onload = () => resolve()
        imgAssinatura.onerror = () => resolve() // sem assinatura, linha em branco
      })
      if (imgAssinatura.complete && imgAssinatura.naturalWidth > 0) {
        const larguraMax = larguraLinha
        const alturaMax = 14
        const escala = Math.min(
          larguraMax / imgAssinatura.naturalWidth,
          alturaMax / imgAssinatura.naturalHeight,
        )
        const larguraImg = imgAssinatura.naturalWidth * escala
        const alturaImg = imgAssinatura.naturalHeight * escala
        doc.addImage(
          imgAssinatura,
          'PNG',
          105 - larguraImg / 2,
          y + 14 - alturaImg - 0.8,
          larguraImg,
          alturaImg,
          undefined,
          'FAST',
        )
        assinaturaColada = true
      }
    } catch {
      // falha ao carregar: mantém a linha em branco, não quebra o pedido
    }
  }
  doc.setDrawColor(120, 124, 130)
  doc.setLineWidth(0.3)
  doc.line(xLinha, y + 14, xLinha + larguraLinha, y + 14)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9.5)
  doc.text(rotuloDentista, 105, y + 19, { align: 'center' })
  if (croTexto) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...CINZA)
    doc.text(croTexto, 105, y + 24, { align: 'center' })
  }

  // rodapé
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(7.5)
  doc.setTextColor(...CINZA_CLARO)
  doc.text(
    `${dados.config?.nome_clinica || 'Consultório Odontomari'} — semeando sorrisos`,
    105,
    288,
    {
      align: 'center',
    },
  )

  const nomeArquivo = nomeArquivoExame(dados.pacienteNome, dados.pedido.created)
  const blob = doc.output('blob') as Blob
  return { blob, nomeArquivo }
}

/** wrapper para manter o gabarito do receituário (textoSeguro usa splitTextToSize) */
function textoSeguroDoc(doc: jsPDF, texto: string, largura: number): string[] {
  return quebrarPalavra(doc, texto, largura)
}
