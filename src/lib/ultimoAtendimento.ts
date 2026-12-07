import { Consulta } from '@/types'
import pb from '@/lib/pocketbase/client'
import { hojeIso } from '@/lib/datas'

/**
 * Status de consulta que conta como ATENDIMENTO para o "último atendimento"
 * da lista de pacientes: realizada, agendada e confirmada — porque no banco
 * também há FALTAS E CANCELAMENTOS (que não são atendimento).
 */
export const STATUS_ATENDIMENTO = ['realizada', 'agendada', 'confirmada'] as const

/** Status que NÃO é atendimento (a consulta não aconteceu). */
export function naoEhAtendimento(status: Consulta['status'] | string): boolean {
  return status === 'cancelada' || status === 'faltou'
}

/**
 * Deriva, em memória, a consulta mais recente de cada paciente entre as que
 * contam como atendimento (sem N+1 na lista de pacientes). A lista vem
 * ordenada da mais recente para a mais antiga; guardamos a primeira de cada.
 */
export function ultimoAtendimentoPorPaciente(consultas: Consulta[]): Record<string, Consulta> {
  const mapa: Record<string, Consulta> = {}
  for (const consulta of consultas) {
    if (naoEhAtendimento(consulta.status)) continue
    const pacienteId =
      typeof consulta.paciente === 'string'
        ? consulta.paciente
        : (consulta.paciente as unknown as { id?: string })?.id
    if (pacienteId && !mapa[pacienteId]) mapa[pacienteId] = consulta
  }
  return mapa
}

/**
 * Último atendimento de cada paciente, calculado com UMA busca só:
 * traz todas as consultas que contam como atendimento (realizada, agendada,
 * confirmada — o histórico importado do sistema antigo veio com status
 * "agendada" mesmo para atendimentos que aconteceram) já ordenadas da mais
 * recente para a mais antiga e guarda a primeira de cada paciente.
 */
export async function ultimosAtendimentosPorPaciente(): Promise<Record<string, Consulta>> {
  const hoje = hojeIso()
  const consultas = await pb.collection('consultas').getFullList<Consulta>({
    filter: `(status = 'realizada' || status = 'agendada' || status = 'confirmada') && data < "${hoje}"`,
    sort: '-data,-hora_inicio',
    fields:
      'id,paciente,data,hora_inicio,hora_fim,duracao_minutos,status,observacoes,tipo_atendimento',
  })
  return ultimoAtendimentoPorPaciente(consultas)
}
