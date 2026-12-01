import { Consulta } from '@/types'
import pb from '@/lib/pocketbase/client'

/**
 * Deriva, em memória, a consulta realizada mais recente de cada paciente
 * (sem N+1 na lista de pacientes).
 */
export function ultimoAtendimentoPorPaciente(realizadas: Consulta[]): Record<string, Consulta> {
  const mapa: Record<string, Consulta> = {}
  for (const consulta of realizadas) {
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
 * traz todas as consultas realizadas já ordenadas da mais recente para a
 * mais antiga e guarda a primeira de cada paciente.
 */
export async function ultimosAtendimentosPorPaciente(): Promise<Record<string, Consulta>> {
  const consultas = await pb.collection('consultas').getFullList<Consulta>({
    filter: "status = 'realizada'",
    sort: '-data,-hora_inicio',
    fields:
      'id,paciente,data,hora_inicio,hora_fim,duracao_minutos,status,observacoes,tipo_atendimento',
  })
  return ultimoAtendimentoPorPaciente(consultas)
}
