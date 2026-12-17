import React from 'react'
import { Orcamento } from '@/types'
import { formatCurrency } from '@/lib/formatters'
import { resumoDeOrcamento, rotuloDesconto } from '@/lib/planejamentoResumo'

/**
 * ResumoTotalPlanejamento — o bloco de total de um Planejamento de Tratamento
 * já gravado. Com desconto, condição ou total geral gravados: subtotal,
 * desconto, "Como será pago" e TOTAL GERAL. Planejamento antigo (sem esses
 * campos): total simples, como antes. Mesma regra do PlanejamentoDetalheDialog.
 */
export const ResumoTotalPlanejamento: React.FC<{ orc: Orcamento }> = ({ orc }) => {
  const resumo = resumoDeOrcamento(orc)
  const temDesconto = resumo.descontoTipo !== '' && resumo.descontoAplicado > 0
  const temCondicao = !!orc.condicao_recebimento?.trim()
  const temTotalGeral = Number(orc.total_geral) > 0

  if (!temDesconto && !temCondicao && !temTotalGeral) {
    return (
      <div className="flex items-center justify-between p-3 bg-marca-vermelho-claro/70 border border-marca-vermelho/30 rounded-lg">
        <span className="text-xs font-bold text-marca-vermelho-escuro">Total:</span>
        <span className="text-base font-bold text-marca-vermelho">
          {formatCurrency(orc.valor_total)}
        </span>
      </div>
    )
  }

  return (
    <div className="p-3 bg-marca-vermelho-claro/70 border border-marca-vermelho/30 rounded-lg space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs text-marca-vermelho-escuro">Subtotal:</span>
        <span className="text-xs font-semibold text-marca-vermelho-escuro">
          {formatCurrency(resumo.subtotal)}
        </span>
      </div>
      {temDesconto && (
        <div className="flex items-center justify-between">
          <span className="text-xs text-marca-vermelho-escuro">Desconto:</span>
          <span className="text-xs font-semibold text-red-600">− {rotuloDesconto(resumo)}</span>
        </div>
      )}
      {temCondicao && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-marca-vermelho-escuro shrink-0">Como será pago:</span>
          <span className="text-xs font-medium text-marca-vermelho-escuro text-right">
            {orc.condicao_recebimento}
          </span>
        </div>
      )}
      <div className="flex items-center justify-between pt-1 border-t border-marca-vermelho/20">
        <span className="text-xs font-bold text-marca-vermelho-escuro">TOTAL GERAL:</span>
        <span className="text-base font-bold text-marca-vermelho">
          {formatCurrency(temTotalGeral ? orc.total_geral : resumo.totalGeral)}
        </span>
      </div>
    </div>
  )
}
