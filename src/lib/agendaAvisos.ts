import { Consulta, BloqueioAgenda, ClinicaConfig } from '@/types'
import { formatDateBr, isWeekend } from '@/lib/formatters'
import { FaixaOcupada, sobrepostasNaFaixa, textoDaSobreposicao } from '@/lib/agendaSobreposicao'

/**
 * Avisos da regra de 06/12/2026 — compartilhados pelo diálogo de Remarcar e
 * pelo arrastar de consulta na grade. NADA recusa: sobreposição, dia bloqueado
 * e fim de semana geram aviso e a consulta grava de qualquer forma (o hook
 * c3_c4_agenda.js registra o motivo no log de auditoria). Uma fonte só, para o
 * diálogo e o arrastar nunca divergirem.
 */

/** "08:30" -> 510. Null quando não é hora válida. */
export function minutos(h?: string | null): number | null {
  if (!h) return null
  const partes = String(h).split(':')
  if (partes.length < 2) return null
  const hh = Number(partes[0])
  const mm = Number(partes[1])
  if (isNaN(hh) || isNaN(mm)) return null
  return hh * 60 + mm
}

/** Bloqueios que falam com a consulta (ignora desbloqueio de fim de semana). */
function bloqueiosDaData(bloqueios: BloqueioAgenda[], data: string): BloqueioAgenda[] {
  return bloqueios.filter(
    (b) => (b.data || '').slice(0, 10) === data && b.tipo !== 'desbloqueio_fds',
  )
}

/** Avisos de dia bloqueado / faixa bloqueada / fim de semana da data proposta. */
export function avisosDaData(
  bloqueios: BloqueioAgenda[],
  config: ClinicaConfig | null,
  data: string,
  horaInicio: string,
  horaFim: string,
): string[] {
  const avisos: string[] = []
  const ini = minutos(horaInicio)
  const fim = minutos(horaFim)
  for (const b of bloqueiosDaData(bloqueios, data)) {
    if (b.dia_inteiro) {
      avisos.push(`Dia ${formatDateBr(data)} está bloqueado${b.motivo ? ` (${b.motivo})` : ''}.`)
      break
    }
    const bIni = minutos(b.hora_inicio)
    const bFim = minutos(b.hora_fim)
    if (ini !== null && fim !== null && bIni !== null && bFim !== null) {
      if (ini < bFim && bIni < fim) {
        avisos.push(
          `Horário dentro do bloqueio das ${b.hora_inicio} às ${b.hora_fim}${b.motivo ? ` (${b.motivo})` : ''}.`,
        )
      }
    }
  }
  if (isWeekend(data) && (config?.bloquear_fins_de_semana ?? true)) {
    avisos.push('É fim de semana — a clínica atende em fim de semana só por exceção.')
  }
  return avisos
}

/** Sobreposições da faixa proposta, ignorando a própria consulta. */
export function sobreposicoesDaConsulta(
  consultas: Consulta[],
  data: string,
  horaInicio: string,
  horaFim: string,
  idIgnorado?: string,
): FaixaOcupada[] {
  const doDia = consultas
    .filter((c) => (c.data || '').slice(0, 10) === data)
    .map((c) => ({
      id: c.id,
      hora_inicio: c.hora_inicio,
      hora_fim: c.hora_fim,
      status: c.status,
      pacienteNome: c.expand?.paciente?.nome,
    }))
  return sobrepostasNaFaixa(doDia, horaInicio, horaFim, idIgnorado)
}

/** Texto de uma sobreposição, para o aviso (e o toast do arrastar). */
export { textoDaSobreposicao }
