import type { ParcelaFinanceira } from '@/types'

/**
 * Regras do comprovante de saúde (Receita Saúde) na clínica — item C2.
 *
 * DECISÃO DO DONO (23/11/2026): a clínica atende como dentista PESSOA FÍSICA,
 * portanto o documento que vale para o paciente deduzir no imposto de renda é o
 * Receita Saúde — recibo eletrônico emitido no app da Receita Federal, um por
 * pagamento (parcelado = um por parcela).
 *
 * O app NÃO emite esse documento e não deve fingir que emite. O que ele faz:
 *   · guarda quando cada pagamento entrou;
 *   · cobra que o comprovante daquele pagamento seja emitido;
 *   · monta o resumo anual por paciente.
 *
 * UNIFICAÇÃO C2: desde a conclusão da unificação, estas regras rodam sobre as
 * parcelas do sistema ÚNICO do Financeiro (estrutura financeiro_receitas +
 * financeiro_parcelas) — a estrutura antiga (contas_receber) ficou somente
 * leitura no servidor e não é mais lida aqui. Os campos de recibo que existem
 * de fato na parcela são apenas 4: recibo_emitido, recibo_emitido_em,
 * recibo_numero e recibo_marcado_por.
 */

/** O pagamento já entrou? */
export function pago(p: ParcelaFinanceira): boolean {
  return p.status === 'paga' || !!p.data_pagamento
}

/** Data efetiva do pagamento (a data da baixa — a que vai no Receita Saúde). */
export function dataPagamento(p: ParcelaFinanceira): string | null {
  return p.data_pagamento || null
}

/** Id do paciente da parcela (via Recebimento de origem). */
export function pacienteIdDaParcela(p: ParcelaFinanceira): string {
  return p.expand?.receita?.paciente || ''
}

/** Nome do paciente para exibição (com fallback para a descrição do Recebimento). */
export function nomePacienteDaParcela(p: ParcelaFinanceira): string {
  return p.expand?.receita?.expand?.paciente?.nome || p.expand?.receita?.descricao || 'Paciente'
}

/**
 * Pendência de recibo: pagamento entrou e o Receita Saúde ainda não foi
 * marcado como emitido. Pagamento não feito não é pendência — o recibo nasce
 * do pagamento.
 */
export function reciboPendente(p: ParcelaFinanceira): boolean {
  return pago(p) && !p.recibo_emitido
}

/** Está tudo certo neste pagamento? */
export function reciboEmDia(p: ParcelaFinanceira): boolean {
  return pago(p) && !!p.recibo_emitido
}

/** Ano de competência do pagamento (para o resumo anual). */
export function anoDoPagamento(p: ParcelaFinanceira): number | null {
  const d = dataPagamento(p)
  if (!d) return null
  const iso = d.split(' ')[0].split('T')[0]
  const ano = parseInt(iso.slice(0, 4), 10)
  return Number.isFinite(ano) ? ano : null
}

/** Mês (1-12) do pagamento. */
export function mesDoPagamento(p: ParcelaFinanceira): number | null {
  const d = dataPagamento(p)
  if (!d) return null
  const iso = d.split(' ')[0].split('T')[0]
  const mes = parseInt(iso.slice(5, 7), 10)
  return Number.isFinite(mes) ? mes : null
}

export interface TotalPorPaciente {
  pacienteId: string
  total: number
  /** Quantos pagamentos compõem o total */
  pagamentos: number
  /** Quantos já têm Receita Saúde marcado como emitido */
  comRecibo: number
  /** Quantos ainda estão pendentes */
  pendentes: number
  porMes: Record<number, number>
}

export interface ResumoAnual {
  ano: number
  totalGeral: number
  totalPagamentos: number
  totalPendentesDeRecibo: number
  porPaciente: TotalPorPaciente[]
}

/**
 * Resumo anual para o imposto de renda.
 * Só entram pagamentos efetivamente recebidos no ano escolhido.
 */
export function resumoAnual(parcelas: ParcelaFinanceira[], ano: number): ResumoAnual {
  const doAno = parcelas.filter((p) => pago(p) && anoDoPagamento(p) === ano)

  const mapa = new Map<string, TotalPorPaciente>()
  let totalGeral = 0
  let totalPendentes = 0

  for (const p of doAno) {
    const pid = pacienteIdDaParcela(p) || '(sem paciente)'
    const valor = Number(p.valor) || 0
    const mes = mesDoPagamento(p) ?? 0

    const atual =
      mapa.get(pid) ||
      ({
        pacienteId: pid,
        total: 0,
        pagamentos: 0,
        comRecibo: 0,
        pendentes: 0,
        porMes: {},
      } as TotalPorPaciente)

    atual.total += valor
    atual.pagamentos += 1
    atual.porMes[mes] = (atual.porMes[mes] || 0) + valor
    if (p.recibo_emitido) atual.comRecibo += 1
    else if (reciboPendente(p)) {
      atual.pendentes += 1
      totalPendentes += 1
    }
    mapa.set(pid, atual)
    totalGeral += valor
  }

  const porPaciente = Array.from(mapa.values()).sort((a, b) => b.total - a.total)

  return {
    ano,
    totalGeral: Math.round(totalGeral * 100) / 100,
    totalPagamentos: doAno.length,
    totalPendentesDeRecibo: totalPendentes,
    porPaciente,
  }
}

/** Texto do aviso obrigatório que todo comprovante interno deve carregar. */
export const AVISO_RECEITA_SAUDE =
  'Este documento é apenas comprovante interno de pagamento. O comprovante válido ' +
  'para dedução no imposto de renda é o Receita Saúde, recibo eletrônico emitido ' +
  'pelo profissional no aplicativo da Receita Federal em cada data de pagamento.'

/** Formata valor em Reais. */
export function moeda(v: number): string {
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}

/** Nome do mês em português. */
export const MESES = [
  'janeiro',
  'fevereiro',
  'março',
  'abril',
  'maio',
  'junho',
  'julho',
  'agosto',
  'setembro',
  'outubro',
  'novembro',
  'dezembro',
]
