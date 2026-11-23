import type { ContaReceber } from '@/types'

/**
 * Regras do recibo de saúde (Receita Saúde) na clínica.
 *
 * DECISÃO DO DONO (23/11/2026): a clínica atende como dentista PESSOA FÍSICA,
 * portanto o documento que vale para o paciente deduzir no imposto de renda é o
 * Receita Saúde — recibo eletrônico emitido no app da Receita Federal, um por
 * pagamento (parcelado = um por parcela).
 *
 * O app NÃO emite esse documento e não deve fingir que emite. O que ele faz:
 *   · guarda quando cada pagamento entrou;
 *   · cobra que o recibo daquele pagamento seja emitido;
 *   · monta o resumo anual por paciente.
 */

/** O pagamento já entrou? */
export function pago(conta: ContaReceber): boolean {
  return conta.status === 'recebido' || !!conta.pago_em
}

/** Data efetiva do pagamento (pago_em, com recebido_em e vencimento como reserva). */
export function dataPagamento(conta: ContaReceber): string | null {
  return conta.pago_em || conta.recebido_em || null
}

/**
 * Pendência de recibo: pagamento entrou e o Receita Saúde ainda não foi emitido.
 * Conta não paga não é pendência — o recibo nasce do pagamento.
 */
export function reciboPendente(conta: ContaReceber): boolean {
  if (!pago(conta)) return false
  if (conta.sem_recibo) return false
  return !conta.recibo_emitido
}

/** Está tudo certo neste pagamento? */
export function reciboEmDia(conta: ContaReceber): boolean {
  if (!pago(conta)) return false
  return !!conta.recibo_emitido || !!conta.sem_recibo
}

/** Ano de competência do pagamento (para o resumo anual). */
export function anoDoPagamento(conta: ContaReceber): number | null {
  const d = dataPagamento(conta)
  if (!d) return null
  const iso = d.split(' ')[0].split('T')[0]
  const ano = parseInt(iso.slice(0, 4), 10)
  return Number.isFinite(ano) ? ano : null
}

/** Mês (1-12) do pagamento. */
export function mesDoPagamento(conta: ContaReceber): number | null {
  const d = dataPagamento(conta)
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
  /** Quantos já têm recibo emitido */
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
export function resumoAnual(contas: ContaReceber[], ano: number): ResumoAnual {
  const doAno = contas.filter((c) => pago(c) && anoDoPagamento(c) === ano)

  const mapa = new Map<string, TotalPorPaciente>()
  let totalGeral = 0
  let totalPendentes = 0

  for (const c of doAno) {
    const pid = c.paciente || '(sem paciente)'
    const valor = Number(c.valor) || 0
    const mes = mesDoPagamento(c) ?? 0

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
    if (c.recibo_emitido) atual.comRecibo += 1
    else if (reciboPendente(c)) {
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
