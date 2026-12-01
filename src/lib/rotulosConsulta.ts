/**
 * Rótulos amigáveis para os status de consulta usados na UI.
 * Fonte única para exibição — evita switch/case espalhado pelas telas.
 */
import type { ConsultaStatus } from '@/types'

export const ROTULO_STATUS_CONSULTA: Record<ConsultaStatus, string> = {
  agendada: 'Agendada',
  confirmada: 'Presença confirmada',
  realizada: 'Realizada',
  cancelada: 'Cancelada',
  faltou: 'Faltou',
}
