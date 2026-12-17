import { ItemOrcamento, Orcamento } from '@/types'

/**
 * Cálculo de desconto/total do Planejamento de Tratamento — uma única fonte
 * usada pelo editor, pelos diálogos e pelo PDF, para o "✓ Confere" nunca
 * divergir de uma tela para outra.
 *
 * Regras: percentual limitado a 100%; valor limitado ao subtotal (o que
 * passar disso é cortado). Sem desconto gravado, o total é a soma dos itens.
 */

export type DescontoTipo = 'percentual' | 'valor'

export interface ResumoPlanejamento {
  subtotal: number
  /** Tipo de desconto em vigor ('percentual' | 'valor' | '' quando sem desconto). */
  descontoTipo: '' | DescontoTipo
  descontoValor: number
  /** Desconto aplicado de fato, já convertido em R$ e dentro do limite. */
  descontoAplicado: number
  totalGeral: number
}

export function calcularResumoPlanejamento(
  itens: ItemOrcamento[] | undefined,
  descontoTipo?: string | null,
  descontoValor?: number | null,
): ResumoPlanejamento {
  const subtotal = (itens || []).reduce((acc, i) => acc + (Number(i.valor) || 0), 0)

  const tipo = descontoTipo === 'percentual' || descontoTipo === 'valor' ? descontoTipo : ''
  const bruto = Number(descontoValor) || 0
  let aplicado = 0
  if (tipo === 'percentual') {
    aplicado = subtotal * (Math.min(bruto, 100) / 100)
  } else if (tipo === 'valor') {
    aplicado = Math.min(bruto, subtotal)
  }

  return {
    subtotal,
    descontoTipo: tipo,
    descontoValor: bruto,
    descontoAplicado: aplicado,
    totalGeral: subtotal - aplicado,
  }
}

/**
 * Resumo a partir de um registro já gravado (detalhe, PDF, lista).
 * Tolerante a null (diálogo fechado): devolve o resumo zerado.
 */
export function resumoDeOrcamento(
  orc: Pick<Orcamento, 'itens' | 'desconto_tipo' | 'desconto_valor'> | null | undefined,
): ResumoPlanejamento {
  if (!orc) return calcularResumoPlanejamento([], null, null)
  return calcularResumoPlanejamento(orc.itens, orc.desconto_tipo, orc.desconto_valor)
}

/** Texto do desconto como aparece em tela e no PDF: "10% (R$ 150,00)". */
export function rotuloDesconto(r: ResumoPlanejamento): string {
  if (!r.descontoTipo || r.descontoAplicado <= 0) return ''
  const valor = `(${formatarMoedaCurta(r.descontoAplicado)})`
  return r.descontoTipo === 'percentual' ? `${r.descontoValor}% ${valor}` : valor
}

function formatarMoedaCurta(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
