// Rótulos e cores compartilhados das telas do Financeiro.
// A UI nunca mostra enum cru: tudo passa por aqui. E a regra da clínica vale
// para todo texto deste arquivo: NUNCA "receita", sempre "Recebimento".

import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { MeioPagamento } from '@/types'

export const ROTULOS_MEIO_PAGAMENTO: Record<string, string> = {
  dinheiro: 'Dinheiro',
  pix: 'Pix',
  cartao_credito: 'Cartão de crédito',
  cartao_debito: 'Cartão de débito',
  cheque: 'Cheque',
  boleto: 'Boleto',
  convenio: 'Convênio',
  transferencia: 'Transferência',
}

export const ROTULOS_STATUS_PARCELA: Record<string, string> = {
  aberta: 'Aberta',
  paga: 'Paga',
  parcial: 'Parcial',
  atrasada: 'Atrasada',
}

export function BadgeStatusParcela({ status }: { status: string }) {
  const pago = status === 'paga'
  const atrasada = status === 'atrasada'
  return (
    <Badge
      variant="outline"
      className={cn(
        'text-[11px] font-medium',
        pago
          ? 'bg-green-50 text-green-700 border-green-200'
          : atrasada
            ? 'bg-red-50 text-marca-vermelho border-marca-vermelho/30'
            : 'bg-amber-50 text-amber-700 border-amber-200',
      )}
    >
      {ROTULOS_STATUS_PARCELA[status] || status}
    </Badge>
  )
}

const CORES_AREA: Record<string, string> = {
  vermelho: 'bg-red-500',
  roxo: 'bg-violet-500',
  azul: 'bg-blue-500',
  rosa: 'bg-pink-500',
  verde: 'bg-green-500',
  ciano: 'bg-cyan-500',
  amarelo: 'bg-amber-400',
  laranja: 'bg-orange-500',
  cinza: 'bg-slate-400',
}

export function corAreaClasse(cor?: string): string {
  return CORES_AREA[cor || ''] || 'bg-slate-400'
}

export function BadgeMeioPagamento({ meio }: { meio?: string | null }) {
  if (!meio) return null
  return (
    <Badge variant="outline" className="text-[11px] font-normal text-slate-600">
      {ROTULOS_MEIO_PAGAMENTO[meio] || meio}
    </Badge>
  )
}

/** Mensagem de cobrança cordial para atrasados (WhatsApp). */
export function textoCobrancaAtraso(params: {
  nomePaciente: string
  nomeClinica: string
  valor: string
  vencimentoBr: string
  plano?: string
}): string {
  const { nomePaciente, nomeClinica, valor, vencimentoBr, plano } = params
  const primeira = nomePaciente.split(' ')[0]
  return `Olá, ${primeira}! Tudo bem? 😊

Passando para lembrar que seu pagamento de ${valor} referente a ${plano || 'seu tratamento'} venceu em ${vencimentoBr}.

Se já pagou, desconsidere esta mensagem — obrigada!
Qualquer dúvida, é só falar com a gente.

${nomeClinica}`
}
