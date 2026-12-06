/**
 * C7 — normalização de texto para busca sem acento.
 * 'José' → 'jose', 'Mária' → 'maria'. Usada em TODA busca local de paciente
 * (Pacientes, Agenda/Novo agendamento, Oportunidades): o termo e o campo são
 * normalizados com NFD + remoção de diacríticos antes de comparar.
 */
export function semAcento(texto: string): string {
  return (texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

/** O termo casa com o campo? (sem acento, sem diferenciar maiúsculas) */
export function casaBusca(campo: string, termo: string): boolean {
  return semAcento(campo).includes(semAcento(termo))
}
