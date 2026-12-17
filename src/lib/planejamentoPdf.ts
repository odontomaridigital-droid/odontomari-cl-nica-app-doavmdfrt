import { jsPDF } from 'jspdf'
import logoUrl from '@/assets/odontomari-logo-novo-87a22.png'
import { Orcamento, ClinicaConfig, ItemOrcamento } from '@/types'
import { formatCurrency, formatDateBr, getDayOfWeekName } from '@/lib/formatters'
import { siglasFaces } from '@/lib/facesDente'
import { resumoDeOrcamento } from '@/lib/planejamentoResumo'

/**
 * PDF do Planejamento de Tratamento (a proposta que o paciente leva e assina).
 *
 * Segue o mesmo desenho do receituário (src/lib/receitaPdf.ts): jsPDF puro,
 * A4, margem 16, logo da clínica recortada com o slogan em vermelho itálico,
 * faixa vermelha separadora e o mesmo rodapé. O que muda é o conteúdo:
 * itens com dente e valor, total em destaque, observações e um bloco de
 * assinatura do paciente — a proposta é o termo de aceite.
 *
 * DESCONTO E CONDIÇÃO DE RECEBIMENTO (mig 0104): quando o planejamento tem
 * desconto/condição/total geral gravados, o bloco final mostra subtotal,
 * desconto (% ou R$), "Como será pago" e TOTAL GERAL — no mesmo desenho.
 * Planejamento antigo sem os campos: o bloco continua como era.
 */

const VERMELHO: [number, number, number] = [200, 32, 46] // marca-vermelho #C8202E
const VERMELHO_ESCURO: [number, number, number] = [163, 26, 38] // #A31A26
const VERMELHO_CLARO: [number, number, number] = [251, 233, 235] // #FBE9EB
const GRAFITE: [number, number, number] = [43, 47, 51] // #2B2F33
const CINZA: [number, number, number] = [75, 79, 84] // #4B4F54
const CINZA_CLARO: [number, number, number] = [148, 152, 158]
const LINHA_TABELA: [number, number, number] = [226, 232, 240]

const MARGEM = 16
const LARGURA_UTIL = 210 - MARGEM * 2
const BORDA_DIREITA = 210 - MARGEM

/** Colunas da tabela de itens (mm, a partir da margem esquerda). */
const COL_PROCEDIMENTO = MARGEM
const LARGURA_PROCEDIMENTO = 102
const COL_DENTE = 126
const LARGURA_DENTE = 26
const COL_VALOR = BORDA_DIREITA

const VALIDADE_PADRAO = 30

/** Nome amigável do arquivo: Planejamento-NomePaciente-AAAA-MM-DD.pdf */
export function nomeArquivoPlanejamento(pacienteNome: string, data?: string): string {
  const slug = (pacienteNome || 'Paciente')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  const dia = (data || '').split(' ')[0].split('T')[0] || 'sem-data'
  return `Planejamento-${slug}-${dia}.pdf`
}

/** Soma os itens: o total do PDF nunca depende de um campo desatualizado. */
function calcularTotal(itens: ItemOrcamento[]): number {
  return itens.reduce((acc, item) => acc + (Number(item.valor) || 0), 0)
}

function quebrarPalavra(doc: jsPDF, texto: string, largura: number): string[] {
  const linhas: string[] = []
  for (const bruta of texto.split(/\r?\n/)) {
    let atual = ''
    for (const palavra of bruta.split(/\s+/).filter(Boolean)) {
      const tentativa = atual ? `${atual} ${palavra}` : palavra
      // getTextWidth devolve milímetros na unidade do documento; multiplicar
      // por getFontSize (como no receituário) quebra a linha cedo demais.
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

/** Cabeçalho da marca + título do documento. Devolve o y logo abaixo da faixa. */
async function desenharCabecalho(doc: jsPDF): Promise<number> {
  // PNG oficial: símbolo "m" + palavra "odontomari". A faixa inferior (~18%)
  // traz o slogan embutido em preto; desenhamos só a parte de cima e o slogan
  // vai como texto em vermelho, igual ao receituário.
  const FRACAO_SLOGAN = 0.18
  const ALTURA_LOGO = 20
  const yLogo = MARGEM - 4
  let logoDesenhada = false
  let proporcaoLogo = 409 / 505

  try {
    const img = new Image()
    img.src = logoUrl
    await new Promise<void>((resolve) => {
      img.onload = () => resolve()
      img.onerror = () => resolve() // segue sem logo em vez de falhar
    })
    if (img.complete && img.naturalWidth > 0) {
      proporcaoLogo = img.naturalWidth / img.naturalHeight
      const alturaDesenhada = ALTURA_LOGO / (1 - FRACAO_SLOGAN)
      const larguraLogo = alturaDesenhada * proporcaoLogo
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

  let ySlogan: number
  if (logoDesenhada) {
    // slogan centrado sob a logo, em vermelho itálico (como na marca)
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(9.5)
    doc.setTextColor(...VERMELHO)
    const larguraLogo = (ALTURA_LOGO / (1 - FRACAO_SLOGAN)) * proporcaoLogo
    doc.text('semeando sorrisos', MARGEM + larguraLogo / 2, yLogo + ALTURA_LOGO + 4.5, {
      align: 'center',
    })
    ySlogan = yLogo + ALTURA_LOGO + 4.5
  } else {
    // fallback sem imagem: texto da marca em duas cores, como na logo oficial
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(16)
    const larguraOdonto = doc.getTextWidth('Odonto')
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

  // tipo de documento à direita (aqui, a proposta — não o receituário)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...CINZA)
  doc.text('Proposta e termo de aceite', BORDA_DIREITA, yLogo + 4, { align: 'right' })
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(11)
  doc.setTextColor(...VERMELHO)
  doc.text('Planejamento de Tratamento', BORDA_DIREITA, yLogo + 11, { align: 'right' })

  // faixa vermelha separadora
  const ySeparador = Math.max(ySlogan + 6, yLogo + 15) + 4
  doc.setDrawColor(...VERMELHO)
  doc.setLineWidth(0.8)
  doc.line(MARGEM, ySeparador, BORDA_DIREITA, ySeparador)

  return ySeparador
}

/** Repete só a faixa da marca no topo das páginas seguintes. */
function desenharCabecalhoCompacto(doc: jsPDF): number {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(...VERMELHO)
  doc.text('Odontomari', MARGEM, MARGEM - 4)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(...CINZA_CLARO)
  doc.text('Planejamento de Tratamento (continuação)', BORDA_DIREITA, MARGEM - 4, {
    align: 'right',
  })
  doc.setDrawColor(...VERMELHO)
  doc.setLineWidth(0.5)
  doc.line(MARGEM, MARGEM - 1, BORDA_DIREITA, MARGEM - 1)
  return MARGEM + 6
}

/** Cabeçalho da tabela de itens. */
function desenharCabecalhoTabela(doc: jsPDF, y: number): number {
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7)
  doc.setTextColor(...CINZA_CLARO)
  doc.text('PROCEDIMENTO', COL_PROCEDIMENTO, y)
  doc.text('DENTE', COL_DENTE, y)
  doc.text('VALOR', COL_VALOR, y, { align: 'right' })
  doc.setDrawColor(...VERMELHO)
  doc.setLineWidth(0.5)
  doc.line(MARGEM, y + 2.2, BORDA_DIREITA, y + 2.2)
  return y + 8
}

/** Rodapé igual ao do receituário. */
function desenharRodape(doc: jsPDF, nomeClinica?: string) {
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(7.5)
  doc.setTextColor(...CINZA_CLARO)
  doc.text(`${nomeClinica || 'Consultório Odontomari'} — semeando sorrisos`, 105, 288, {
    align: 'center',
  })
}

/** Data de vencimento da proposta (data do orçamento + validade). */
function dataValidade(data: string | undefined, dias: number): string {
  if (!data) return ''
  const base = new Date((data || '').split(' ')[0].split('T')[0] + 'T00:00:00Z')
  if (isNaN(base.getTime())) return ''
  const vencimento = new Date(base.getTime() + dias * 24 * 60 * 60 * 1000)
  const iso = vencimento.toISOString().split('T')[0]
  return formatDateBr(iso)
}

export async function gerarPdfPlanejamento(
  orcamento: Orcamento,
  pacienteNome: string,
  config?: Pick<ClinicaConfig, 'nome_clinica' | 'dentista_nome' | 'dentista_cro'>,
): Promise<void> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const itens: ItemOrcamento[] = Array.isArray(orcamento.itens) ? orcamento.itens : []
  const validade =
    Number(orcamento.validade_dias) > 0 ? Number(orcamento.validade_dias) : VALIDADE_PADRAO
  const total = calcularTotal(itens)

  let y = await desenharCabecalho(doc)

  // ===== dados do planejamento =====
  y += 9
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(...CINZA_CLARO)
  doc.text('PACIENTE', MARGEM, y)
  doc.text('DATA DE EMISSÃO', 100, y)
  doc.text('VALIDADE', 150, y)

  const diaSemana = getDayOfWeekName(orcamento.data)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(...GRAFITE)
  const nomePaciente = pacienteNome || orcamento.expand?.paciente?.nome || '—'
  const linhasPaciente = quebrarPalavra(doc, nomePaciente, 82)
  doc.text(linhasPaciente[0] || '—', MARGEM, y + 5)
  doc.text(formatDateBr(orcamento.data) || '—', 100, y + 5)
  doc.text(dataValidade(orcamento.data, validade) || '—', 150, y + 5)

  // DIA (dia da semana da emissão) e a contagem em dias embaixo dos respectivos campos
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...CINZA)
  let yDados = y + 5
  if (linhasPaciente.length > 1) {
    const restantes = linhasPaciente.slice(1)
    for (const linha of restantes) {
      yDados += 4.2
      doc.text(linha, MARGEM, yDados)
    }
  }
  if (diaSemana) doc.text(diaSemana.toLowerCase(), 100, y + 9.5)
  doc.text(
    Number(orcamento.validade_dias) > 0
      ? `(${validade} dias)`
      : `(${VALIDADE_PADRAO} dias — padrão)`,
    150,
    y + 9.5,
  )

  // ===== tabela dos itens =====
  y = Math.max(yDados, y + 9.5) + 10
  y = desenharCabecalhoTabela(doc, y)

  if (itens.length === 0) {
    doc.setFont('helvetica', 'italic')
    doc.setFontSize(9)
    doc.setTextColor(...CINZA_CLARO)
    doc.text('Nenhum procedimento informado neste planejamento.', MARGEM, y)
    y += 8
  }

  itens.forEach((item, i) => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    const linhasNome = quebrarPalavra(doc, item.procedimento || '—', LARGURA_PROCEDIMENTO)
    const alturaLinha = 4.6
    const alturaItem = Math.max(linhasNome.length * alturaLinha, 4.6)

    // quebra de página: repete o cabeçalho da tabela
    if (y + alturaItem > 258) {
      doc.addPage()
      y = desenharCabecalhoCompacto(doc)
      y = desenharCabecalhoTabela(doc, y)
    }

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10)
    doc.setTextColor(...GRAFITE)
    let yItem = y
    for (const linha of linhasNome) {
      doc.text(linha, COL_PROCEDIMENTO, yItem)
      yItem += alturaLinha
    }

    // dente (quando o procedimento é de um dente específico).
    // Vai ao PACIENTE: dente + siglas das faces ("16 MOD") — NUNCA a classe
    // de Black, que é classificação interna da clínica.
    if (item.dente && String(item.dente).trim()) {
      const denteTxt = String(item.dente).trim()
      const siglas = siglasFaces(item.faces, Number(denteTxt))
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      doc.setTextColor(...CINZA)
      doc.text(siglas ? `${denteTxt} ${siglas}` : denteTxt, COL_DENTE, y)
    }

    // valor à direita, em R$
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(...GRAFITE)
    doc.text(formatCurrency(Number(item.valor) || 0), COL_VALOR, y, { align: 'right' })

    y += alturaItem + 3.6

    if (i < itens.length - 1) {
      doc.setDrawColor(...LINHA_TABELA)
      doc.setLineWidth(0.25)
      doc.line(MARGEM, y - 2.2, BORDA_DIREITA, y - 2.2)
    }
  })

  // ===== total em destaque =====
  // Com desconto/condição gravados (mig 0104): subtotal, desconto (% ou R$),
  // condição "Como será pago" e TOTAL GERAL. Antigo sem os campos: total
  // simples, como antes.
  const resumo = resumoDeOrcamento(orcamento)
  const temDescontoPdf = resumo.descontoTipo !== '' && resumo.descontoAplicado > 0
  const condicaoPdf = (orcamento.condicao_recebimento || '').trim()
  const temTotalGeralPdf = Number(orcamento.total_geral) > 0
  const usaResumo = temDescontoPdf || !!condicaoPdf || temTotalGeralPdf
  const rotuloDescontoPdf =
    temDescontoPdf && resumo.descontoTipo === 'percentual'
      ? `Desconto (${resumo.descontoValor}%)`
      : 'Desconto'

  // Altura do bloco: medida antes de desenhar, pois a condição de recebimento
  // (texto livre, até 200 caracteres) pode quebrar em várias linhas.
  let alturaTotal = 13
  let linhasCondicao: string[] = []
  if (usaResumo) {
    // medir com a MESMA fonte em que o texto é desenhado (negrito)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9)
    linhasCondicao = condicaoPdf ? quebrarPalavra(doc, condicaoPdf, LARGURA_UTIL - 46) : []
    alturaTotal = 16 + (temDescontoPdf ? 5 : 0) + linhasCondicao.length * 4.8 + 8
  }
  if (y + alturaTotal + 4 > 268) {
    doc.addPage()
    y = desenharCabecalhoCompacto(doc)
  }
  y += 2
  doc.setFillColor(...VERMELHO_CLARO)
  doc.roundedRect(MARGEM, y, LARGURA_UTIL, alturaTotal, 1.6, 1.6, 'F')

  if (!usaResumo) {
    // Total simples (planejamento antigo) — exatamente como era.
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(...VERMELHO_ESCURO)
    doc.text('VALOR TOTAL DO PLANEJAMENTO', MARGEM + 4, y + 8.2)
    doc.setFontSize(14)
    doc.text(formatCurrency(total), BORDA_DIREITA - 4, y + 8.8, { align: 'right' })
    y += alturaTotal + 8
  } else {
    const yTopo = y + 6
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(...VERMELHO_ESCURO)

    // Subtotal
    doc.text('Subtotal', MARGEM + 4, yTopo)
    doc.text(formatCurrency(resumo.subtotal), BORDA_DIREITA - 4, yTopo, { align: 'right' })

    // Desconto
    let yCursor = yTopo + 5
    if (temDescontoPdf) {
      doc.text(rotuloDescontoPdf, MARGEM + 4, yCursor)
      doc.text(`- ${formatCurrency(resumo.descontoAplicado)}`, BORDA_DIREITA - 4, yCursor, {
        align: 'right',
      })
      yCursor += 5
    }

    // Condição de recebimento
    if (condicaoPdf) {
      doc.text('Como será pago', MARGEM + 4, yCursor)
      const yCond = yCursor
      doc.setFont('helvetica', 'bold')
      for (const [idx, linha] of linhasCondicao.entries()) {
        if (idx === 0) {
          doc.text(linha, BORDA_DIREITA - 4, yCond, { align: 'right' })
        } else {
          yCursor += 4.4
          doc.text(linha, BORDA_DIREITA - 4, yCursor, { align: 'right' })
        }
      }
      doc.setFont('helvetica', 'normal')
      yCursor += 5
    }

    // Faixa de destaque do TOTAL GERAL
    doc.setDrawColor(...VERMELHO)
    doc.setLineWidth(0.4)
    doc.line(MARGEM + 4, yCursor - 1.4, BORDA_DIREITA - 4, yCursor - 1.4)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.text('TOTAL GERAL', MARGEM + 4, yCursor + 4.6)
    doc.setFontSize(14)
    doc.text(formatCurrency(resumo.totalGeral), BORDA_DIREITA - 4, yCursor + 5.4, {
      align: 'right',
    })
    y += alturaTotal + 8
  }

  // ===== observações =====
  if (orcamento.observacoes?.trim()) {
    const texto = orcamento.observacoes.trim()
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    const linhas = quebrarPalavra(doc, texto, LARGURA_UTIL)
    if (y + 8 + linhas.length * 4.8 > 262) {
      doc.addPage()
      y = desenharCabecalhoCompacto(doc)
    }
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7)
    doc.setTextColor(...CINZA_CLARO)
    doc.text('OBSERVAÇÕES', MARGEM, y)
    y += 5
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9.5)
    doc.setTextColor(...CINZA)
    y = desenharParagrafo(doc, texto, MARGEM, y, LARGURA_UTIL, 4.8)
    y += 6
  }

  // ===== termo de aceite + assinatura do paciente =====
  if (y > 245) {
    doc.addPage()
    y = desenharCabecalhoCompacto(doc)
  }
  y += 2
  doc.setDrawColor(...LINHA_TABELA)
  doc.setLineWidth(0.3)
  doc.line(MARGEM, y, BORDA_DIREITA, y)
  y += 6

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8.5)
  doc.setTextColor(...CINZA)
  doc.text(
    'Declaro que li e aceito o planejamento de tratamento descrito acima, com o valor total e a validade informados.',
    MARGEM,
    y,
  )

  // linha de assinatura do paciente (à esquerda) e a data (à direita)
  const yLinhas = y + 17
  const larguraAssinatura = 82
  doc.setDrawColor(120, 124, 130)
  doc.setLineWidth(0.3)
  doc.line(MARGEM, yLinhas, MARGEM + larguraAssinatura, yLinhas)
  doc.line(150, yLinhas, BORDA_DIREITA, yLinhas)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(...GRAFITE)
  doc.text('Paciente', MARGEM, yLinhas + 5)
  doc.text('Data', 150, yLinhas + 5)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(...CINZA_CLARO)
  doc.text(nomePaciente, MARGEM, yLinhas + 10)
  doc.text('____ / ____ / ________', 150, yLinhas + 10)

  desenharRodape(doc, config?.nome_clinica)

  doc.save(nomeArquivoPlanejamento(nomePaciente, orcamento.data))
}
