/**
 * C5 — utilitário de data mensal para vencimentos de parcelas.
 * "Mesmo dia do mês seguinte" (15/jan → 15/fev), com o ajuste de fim de mês:
 * se o mês alvo não tem o dia (31 em fev, 30 em abr), usa o ÚLTIMO dia
 * (dia 31 → 28/29/30 de fev, 30 de abr). Trabalha em UTC sobre a data 'YYYY-MM-DD'.
 */

/** Extrai (ano, mês 1-12, dia) de 'YYYY-MM-DD' ou ISO completo (usa a parte UTC). */
function partesDe(data: string): { ano: number; mes: number; dia: number } {
  const soData = (data || '').slice(0, 10)
  const [ano, mes, dia] = soData.split('-').map(Number)
  return { ano: ano || 1970, mes: mes || 1, dia: dia || 1 }
}

/** Último dia do mês (1-12) do ano dado: 31, 28/29 (fev), 30/31… */
function ultimoDiaMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate()
}

/**
 * A data N meses após a primeira, mantendo o dia do mês; se o mês alvo é mais
 * curto, cai no último dia dele. Ex.: 2025-01-31 + 1 mês → 2025-02-28.
 */
export function mesmoDiaMesSeguinte(primeiraData: string, meses: number): string {
  const { ano, mes, dia } = partesDe(primeiraData)
  const totalMeses = mes - 1 + (meses || 0)
  const anoAlvo = ano + Math.floor(totalMeses / 12)
  const mesAlvo = (totalMeses % 12) + 1
  const diaAlvo = Math.min(dia, ultimoDiaMes(anoAlvo, mesAlvo))
  const fmt = (n: number) => String(n).padStart(2, '0')
  return `${anoAlvo}-${fmt(mesAlvo)}-${fmt(diaAlvo)}`
}
