// Card "Meta do mês" do Dashboard Financeiro: quanto já foi recebido no mês
// corrente vs a meta mensal da clínica (uma meta única, vale para todos os meses).
// Sem meta definida: convite "Definir meta" que leva à aba Financeiro do Configurações.
// Com meta: clicar leva à tela de Contas a Receber (padrão dos cards do dashboard).
// Regra da clínica: NUNCA "receita" na UI — sempre "Recebimento".

import React from 'react'
import { Link } from 'react-router-dom'
import { formatCurrency } from '@/lib/formatters'
import { Target } from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'

export interface PropsCardMetaMes {
  /** Meta mensal da clínica (0 ou ausente = não definida) */
  meta: number
  /** Total já recebido no mês corrente (parcelas pagas, data de pagamento no mês) */
  recebido: number
}

export const CardMetaMes: React.FC<PropsCardMetaMes> = ({ meta, recebido }) => {
  const temMeta = meta > 0
  const pct = temMeta ? Math.min(Math.round((recebido / meta) * 100), 999) : 0
  const pctLimitado = temMeta ? Math.min(pct, 100) : 0
  const falta = Math.max(meta - recebido, 0)

  const titulo = (
    <div className="flex items-center justify-between">
      <p className="text-xs font-medium text-slate-500">Meta do mês</p>
      <span className="text-violet-600">
        <Target className="w-5 h-5" />
      </span>
    </div>
  )

  if (!temMeta) {
    return (
      <Link
        to="/configuracoes?aba=financeiro"
        className="block text-left w-full focus-visible:outline-none"
        aria-label="Definir meta de faturamento mensal nas configurações"
      >
        <Card className="h-full transition-shadow hover:shadow-md cursor-pointer focus-within:ring-2 focus-within:ring-marca-vermelho">
          <CardContent className="p-4">
            {titulo}
            <p className="text-sm font-semibold text-slate-700 mt-1.5">Definir meta</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              A meta mensal vale para todos os meses — toque para configurar
            </p>
          </CardContent>
        </Card>
      </Link>
    )
  }

  return (
    <Link
      to="/financeiro/receber"
      className="block text-left w-full focus-visible:outline-none"
      aria-label="Ver Contas a Receber"
    >
      <Card className="h-full transition-shadow hover:shadow-md cursor-pointer focus-within:ring-2 focus-within:ring-marca-vermelho">
        <CardContent className="p-4">
          {titulo}
          <p className="text-2xl font-bold mt-1 text-violet-600">{formatCurrency(recebido)}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {formatCurrency(falta > 0 ? falta : 0)} {falta > 0 ? 'faltando' : 'alcançada'} · meta{' '}
            {formatCurrency(meta)}
          </p>
          <div
            className="h-2.5 bg-slate-100 rounded-full overflow-hidden mt-2"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Progresso da meta do mês: ${pct}%`}
          >
            <div
              className={`h-full rounded-full ${pct >= 100 ? 'bg-green-500' : 'bg-violet-500'}`}
              style={{ width: `${Math.max(pctLimitado, 2)}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 mt-1">{pct}% da meta</p>
        </CardContent>
      </Card>
    </Link>
  )
}
