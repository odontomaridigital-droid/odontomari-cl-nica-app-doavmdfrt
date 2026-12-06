/**
 * Sobreposição de horário na agenda — AVISO, não bloqueio.
 *
 * Decisão do dono (25/11/2026): a clínica trabalha com duas cadeiras e com
 * encaixes de propósito. Duas consultas no mesmo horário são um aviso para a
 * recepção decidir; o servidor grava e registra a sobreposição na auditoria
 * (pocketbase/hooks/c3_c4_agenda.js).
 *
 * Este módulo é a mesma regra da tela: a recepção vê ANTES de gravar quem já
 * está marcado naquela faixa.
 */

/** Faixa mínima que o aviso precisa: quem, e de que hora a que hora. */
export interface FaixaOcupada {
  id?: string
  hora_inicio: string
  hora_fim: string
  pacienteNome?: string
  status?: string
}

/** "08:30" -> 510. Aceita "8:30" e ignora segundos. Null quando não é hora. */
export function minutosDe(hhmm: string | null | undefined): number | null {
  if (!hhmm || typeof hhmm !== 'string') return null
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm.trim())
  if (!m) return null
  const h = parseInt(m[1], 10)
  const mi = parseInt(m[2], 10)
  if (h > 23 || mi > 59) return null
  return h * 60 + mi
}

/**
 * Faixas [inicio, fim) se sobrepõem quando cada uma começa antes do fim da
 * outra — cobre início dentro, fim dentro e contenção completa. Encostar
 * (um termina 08:30 e o outro começa 08:30) NÃO é sobreposição.
 */
export function faixasSobrepostas(
  inicioA: number,
  fimA: number,
  inicioB: number,
  fimB: number,
): boolean {
  return inicioA < fimB && inicioB < fimA
}

/** Fim da consulta quando o registro não trouxe hora_fim: usa a duração. */
export function fimEfetivo(faixa: FaixaOcupada, duracaoMinutos?: number | null): string {
  if (faixa.hora_fim) return faixa.hora_fim
  const ini = minutosDe(faixa.hora_inicio)
  if (ini === null) return faixa.hora_fim || ''
  const dur = duracaoMinutos && duracaoMinutos > 0 ? duracaoMinutos : 30
  const total = ini + dur
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

/**
 * Quem já está marcado na faixa [horaInicio, horaFim) do dia.
 * Consulta cancelada não ocupa horário. `ignorarId` é a própria consulta
 * quando se está remarcando.
 */
export function sobrepostasNaFaixa(
  consultas: FaixaOcupada[],
  horaInicio: string,
  horaFim: string,
  ignorarId?: string,
): FaixaOcupada[] {
  const ini = minutosDe(horaInicio)
  const fim = minutosDe(horaFim)
  if (ini === null || fim === null || fim <= ini) return []

  const achadas: FaixaOcupada[] = []
  for (const c of consultas) {
    if (ignorarId && c.id === ignorarId) continue
    if (String(c.status || '') === 'cancelada') continue
    const cIni = minutosDe(c.hora_inicio)
    const cFim = minutosDe(fimEfetivo(c))
    if (cIni === null || cFim === null) continue
    if (faixasSobrepostas(ini, fim, cIni, cFim)) achadas.push(c)
  }
  return achadas.sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio))
}

/** Texto do aviso: "Maria (08:00 às 08:30); João (08:15 às 08:45)". */
export function textoDaSobreposicao(faixas: FaixaOcupada[]): string {
  return faixas
    .map((f) => {
      const nome = f.pacienteNome?.trim() || 'outro paciente'
      return `${nome} (${f.hora_inicio} às ${fimEfetivo(f)})`
    })
    .join('; ')
}
