// Origem dos recebimentos do Financeiro: a partir do planejamento de
// tratamento (nome interno: orcamento) mostra os procedimentos dele
// ("Coroa + núcleo"); sem planejamento é recebimento avulso, identificado
// pela área de recebimento (Cirurgia, Prótese...). Regras da clínica: na UI
// NUNCA "receita" nem "orçamento" — sempre "Recebimento" e "Planejamento".

import type { Orcamento, ReceitaFinanceira } from '@/types'

/** Resumo da origem de um recebimento, pronto para a UI. */
export interface OrigemRecebimento {
  /** true = veio de um planejamento; false = avulso (mostrar a área) */
  doPlanejamento: boolean
  /** "Parcela 2/3 — Coroa + núcleo — Planejamento de 12/09" (sem parcela: só a origem) */
  rotulo: string
  /** Procedimentos do planejamento ("Coroa + núcleo") ou nome da área */
  origem: string
  /** Texto do planejamento ("Planejamento de 12/09"); vazio quando avulso */
  planejamento: string
  /** Data (YYYY-MM-DD) do planejamento de origem, quando houver */
  planejamentoData?: string
}

const MAX_PROCEDIMENTOS = 3

function nomesProcedimentos(o: Orcamento | undefined): string {
  if (!o) return ''
  const itens = Array.isArray(o.itens) ? o.itens : []
  const nomes = itens.map((it) => (it?.procedimento || '').trim()).filter(Boolean)
  if (nomes.length === 0) return ''
  const visiveis = nomes.slice(0, MAX_PROCEDIMENTOS).join(' + ')
  const restantes = nomes.length - MAX_PROCEDIMENTOS
  return restantes > 0 ? `${visiveis} + mais ${restantes}` : visiveis
}

function dataPlanejamento(o: Orcamento | undefined): string {
  if (!o?.data) return ''
  // data vem como "YYYY-MM-DD ..." — corta o horário
  return (o.data || '').slice(0, 10)
}

/**
 * Origem de um recebimento (financeiro_receitas):
 * - com planejamento: "Planejamento de 12/09 — Coroa + núcleo"
 * - avulso: "Recebimento avulso — Cirurgia" (ou só "Recebimento avulso")
 */
export function origemDoRecebimento(
  rec: ReceitaFinanceira | undefined,
  nomeArea?: string,
): OrigemRecebimento {
  const orc = rec?.expand?.orcamento
  const procs = nomesProcedimentos(orc)
  const dataPlano = dataPlanejamento(orc)
  const dataBr = dataPlano ? dataPlano.split('-').reverse().join('/') : ''

  if (orc) {
    const planejamento = dataBr ? `Planejamento de ${dataBr}` : 'Planejamento de tratamento'
    const origem = procs || planejamento
    return {
      doPlanejamento: true,
      rotulo: procs ? `${planejamento} — ${procs}` : planejamento,
      origem,
      planejamento,
      planejamentoData: dataPlano || undefined,
    }
  }

  // Avulso: identifica pela área de recebimento
  const area = (nomeArea || '').trim()
  const origem = area ? `Recebimento avulso — ${area}` : 'Recebimento avulso'
  return { doPlanejamento: false, rotulo: origem, origem, planejamento: '' }
}

/** Monta o rótulo completo da parcela: "Parcela 2/3 — Coroa + núcleo — Planejamento de 12/09". */
export function rotuloParcelaComOrigem(
  params: {
    numero: number
    total: number
  },
  origem: OrigemRecebimento,
): string {
  const parte = `Parcela ${params.numero}/${params.total}`
  const partes = origem.doPlanejamento ? [origem.origem, origem.planejamento] : [origem.origem]
  const resto = partes.filter(Boolean).join(' — ')
  return resto ? `${parte} — ${resto}` : parte
}
