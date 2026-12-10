import { jsPDF } from 'jspdf'
import logoUrl from '@/assets/odontomari-logo-novo-87a22.png'
import { Receita, ClinicaConfig } from '@/types'
import { formatDateBr } from '@/lib/formatters'
import { normalizarItensReceita } from '@/lib/receitas'

/**
 * Geração do PDF do receituário (jsPDF puro — texto nítido, download funciona
 * em desktop e mobile). O visual segue o ReceitaDocumento: cabeçalho com a logo
 * da clínica, dados do paciente, itens numerados, orientações e assinatura.
 */

const VERMELHO: [number, number, number] = [200, 32, 46] // marca-vermelho #C8202E
const VERMELHO_ESCURO: [number, number, number] = [163, 26, 38] // #A31A26
const VERMELHO_CLARO: [number, number, number] = [251, 233, 235] // #FBE9EB
const GRAFITE: [number, number, number] = [43, 47, 51] // #2B2F33
const CINZA: [number, number, number] = [75, 79, 84] // #4B4F54
const CINZA_CLARO: [number, number, number] = [148, 152, 158]

const MARGEM = 16
const LARGURA_UTIL = 210 - MARGEM * 2

/** Nome amigável do arquivo: Receita-NomePaciente-AAAA-MM-DD.pdf */
export function nomeArquivoReceita(pacienteNome: string, data?: string): string {
  const slug = (pacienteNome || 'Paciente')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const dia = (data || '').split(' ')[0].split('T')[0] || 'sem-data'
  return `Receita-${slug}-${dia}.pdf`
}

function textoSeguro(doc: jsPDF, texto: string, largura: number): string[] {
  return doc.splitTextToSize(texto, largura) as string[]
}

function quebrarPalavra(doc: jsPDF, texto: string, largura: number): string[] {
  const linhas: string[] = []
  for (const bruta of texto.split(/\r?\n/)) {
    let atual = ''
    for (const palavra of bruta.split(/\s+/).filter(Boolean)) {
      const tentativa = atual ? `${atual} ${palavra}` : palavra
      // getTextWidth devolve milímetros na unidade do documento; multiplicar
      // por getFontSize (como era feito aqui) quebra a linha cedo demais.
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

/**
 * Gera o PDF do receituário e devolve o arquivo em memória.
 *
 * ANTES ele chamava doc.save() direto e o arquivo só existia no computador de
 * quem clicou — se a pessoa fechasse a aba, a receita ficava sem documento.
 * Agora quem gera recebe o Blob, guarda em `receitas.pdf_assinado` e baixa do
 * arquivo gravado (ver src/services/clinica.ts: receitasService.arquivarPdf).
 */
export async function gerarPdfReceita(
  receita: Receita,
  pacienteNome: string,
  config?: Pick<
    ClinicaConfig,
    'nome_clinica' | 'dentista_nome' | 'dentista_cro' | 'assinatura_url'
  >,
): Promise<{ blob: Blob; nomeArquivo: string }> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const itens = normalizarItensReceita(Array.isArray(receita.itens) ? receita.itens : [])

  // ===== logo (asset da marca) =====
  // PNG oficial: símbolo "m" + palavra "odontomari" (Odonto vermelho / mari cinza).
  // A faixa inferior (~18%) contém o slogan embutido em preto — recortamos
  // desenhando só a porção superior, como o componente OdontomariLogoCompleta
  // faz via CSS overflow-hidden — e o slogan é desenhado como texto em vermelho.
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
    // slogan centrado sob a logo, em vermelho itálico (como na marca)
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(9.5)
    doc.setTextColor(...VERMELHO)
    const larguraLogo = (ALTURA_LOGO / (1 - FRACAO_SLOGAN)) * (409 / 505)
    doc.text('semeando sorrisos', MARGEM + larguraLogo / 2, yLogo + ALTURA_LOGO + 4.5, {
      align: 'center',
    })
    ySlogan = yLogo + ALTURA_LOGO + 4.5
  } else {
    // fallback sem imagem: texto da marca em duas cores, como na logo oficial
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

  // tipo de documento à direita (sem competir com a marca)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...CINZA)
  doc.text('Receituário Odontológico', 210 - MARGEM, yLogo + 4, { align: 'right' })
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(...VERMELHO)
  doc.text('Receita', 210 - MARGEM, yLogo + 10, { align: 'right' })

  // faixa vermelha separadora
  const ySeparador = Math.max(ySlogan + 6, yLogo + 14) + 4
  doc.setDrawColor(...VERMELHO)
  doc.setLineWidth(0.8)
  doc.line(MARGEM, ySeparador, 210 - MARGEM, ySeparador)

  // ===== dados do paciente (sem "emitida por": a assinatura já identifica) =====
  let y = ySeparador + 10
  doc.setFontSize(7)
  doc.setTextColor(...CINZA_CLARO)
  doc.setFont('helvetica', 'normal')
  doc.text('PACIENTE', MARGEM, y)
  doc.text('DATA DE EMISSÃO', 78, y)

  doc.setFontSize(10)
  doc.setTextColor(...GRAFITE)
  doc.setFont('helvetica', 'bold')
  doc.text(pacienteNome || '—', MARGEM, y + 5)
  doc.text(formatDateBr(receita.data) || '—', 78, y + 5)

  // ===== itens =====
  y += 14
  itens.forEach((item, i) => {
    // quebra de página
    if (y > 265) {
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

    // nome + apresentação
    doc.setFontSize(11)
    doc.setTextColor(...GRAFITE)
    const nome = item.nome + (item.apresentacao ? ` — ${item.apresentacao}` : '')
    const linhasNome = textoSeguro(doc, nome, LARGURA_UTIL - 8)
    doc.text(linhasNome[0], MARGEM + 6, y)
    y += 5.5

    // posologia recuada
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.setTextColor(...CINZA)
    y = desenharParagrafo(doc, item.posologia, MARGEM + 6, y, LARGURA_UTIL - 6, 4.8)
    y += 4
  })

  // ===== orientações gerais =====
  if (receita.orientacoes?.trim()) {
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
    doc.text('ORIENTAÇÕES GERAIS', MARGEM, y)
    y += 5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.setTextColor(...CINZA)
    y = desenharParagrafo(doc, receita.orientacoes.trim(), MARGEM, y, LARGURA_UTIL, 4.8)
  }

  // ===== assinatura =====
  // A assinatura é do punho da DENTISTA que emitiu (campo assinatura do users,
  // migração 0090). Com imagem cadastrada, ela é colada sobre a linha; sem
  // imagem, sai a linha em branco como sempre.
  const nomeDentista = config?.dentista_nome || receita.expand?.autor?.name || 'Dentista'
  const cro = config?.dentista_cro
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
  if (config?.assinatura_url) {
    try {
      const imgAssinatura = new Image()
      imgAssinatura.crossOrigin = 'anonymous'
      imgAssinatura.src = config.assinatura_url
      await new Promise<void>((resolve) => {
        imgAssinatura.onload = () => resolve()
        imgAssinatura.onerror = () => resolve() // sem assinatura, linha em branco
      })
      if (imgAssinatura.complete && imgAssinatura.naturalWidth > 0) {
        // área da imagem: encaixa dentro da largura da linha, altura máx. 14 mm
        const larguraMax = larguraLinha
        const alturaMax = 14
        const escala = Math.min(
          larguraMax / imgAssinatura.naturalWidth,
          alturaMax / imgAssinatura.naturalHeight,
        )
        const larguraImg = imgAssinatura.naturalWidth * escala
        const alturaImg = imgAssinatura.naturalHeight * escala
        // encosta na linha, com pequena folga para o traço não tocar o traço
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
      // falha ao carregar: mantém a linha em branco, não quebra a receita
    }
  }
  doc.setDrawColor(120, 124, 130)
  doc.setLineWidth(0.3)
  doc.line(xLinha, y + 14, xLinha + larguraLinha, y + 14)
  if (assinaturaColada) {
    // volta o traço da linha por baixo da imagem branca, caso a foto tenha
    // fundo levemente cinza — a linha fica visível nos dois lados da imagem
    doc.setDrawColor(120, 124, 130)
    doc.setLineWidth(0.3)
  }
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9.5)
  doc.text(nomeDentista, 105, y + 19, { align: 'center' })
  if (cro) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(...CINZA)
    doc.text(cro, 105, y + 24, { align: 'center' })
  }

  // rodapé
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(7.5)
  doc.setTextColor(...CINZA_CLARO)
  doc.text(`${config?.nome_clinica || 'Consultório Odontomari'} — semeando sorrisos`, 105, 288, {
    align: 'center',
  })

  const nomeArquivo = nomeArquivoReceita(pacienteNome, receita.data)
  const blob = doc.output('blob') as Blob
  return { blob, nomeArquivo }
}

/**
 * Abre o PDF para download no navegador. O objeto URL é revogado depois, para
 * não deixar memória presa quando a dentista emite várias receitas seguidas.
 */
export function baixarPdf(blob: Blob, nomeArquivo: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nomeArquivo
  document.body.appendChild(a)
  a.click()
  a.remove()
  // 30 s: tempo de o navegador começar o download mesmo em conexão lenta.
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
