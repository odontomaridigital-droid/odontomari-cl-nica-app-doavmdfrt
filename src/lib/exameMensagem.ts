import { ALCANCE_POR_EXAME, TIPOS_EXAME, type ExamePedido } from '@/lib/examesRadiografia'

/**
 * Texto do pedido de exame: descrição de cada exame (com os dentes/região
 * PRÓPRIOS dele — o "tipo" mora em cada item da lista) e a mensagem do
 * WhatsApp montada pelo app.
 *
 * A mensagem NUNCA cita prazo de resultado, valor ou nome de radiologia —
 * decisão da dona da clínica.
 */

/** "Radiografia periapical — dentes 26, 27" / "Radiografia panorâmica" */
export function descricaoExame(exame: ExamePedido): string {
  const tipo = TIPOS_EXAME[exame.exame] || String(exame.exame)
  // Panorâmica/lateral/tomografia já têm nome completo; os demais levam o
  // prefixo "Radiografia". ATM fica maiúsculo (sigla).
  const nome =
    exame.exame === 'panoramica'
      ? 'Radiografia panorâmica'
      : exame.exame === 'tomografia' || exame.exame === 'lateral_cranio'
        ? tipo
        : exame.exame === 'atm'
          ? 'Radiografia ATM'
          : `Radiografia ${tipo.toLowerCase()}`

  const alcance = ALCANCE_POR_EXAME[exame.exame]
  const dentes = (Array.isArray(exame.dentes) ? exame.dentes : []).filter(Boolean)
  const regiao = (exame.regiao || '').trim()

  if (dentes.length > 0) return `${nome} — dentes ${dentes.join(', ')}`
  if (regiao && (alcance === 'regiao' || alcance === 'dentes_ou_regiao')) {
    return `${nome} — região: ${regiao}`
  }
  return nome
}

/** Lista da mensagem: um exame por linha, com marcador. */
export function listaExamesParaMensagem(exames: ExamePedido[]): string {
  return exames.map((e) => `• ${descricaoExame(e)}`).join('\n')
}

export interface DadosDentistaMensagem {
  nome_clinica?: string
  dentista_nome?: string
  dentista_titulo?: string
}

/**
 * Mensagem do WhatsApp do pedido. Modelo normal ("solicitou") e modelo
 * urgente ("fez uma solicitação urgente" — nunca a palavra "exame").
 */
export function mensagemWhatsAppPedido(
  pacienteNome: string,
  dentista: DadosDentistaMensagem,
  exames: ExamePedido[],
  urlPedido: string,
  urgente?: boolean,
): string {
  const primeiroNome = (pacienteNome || '').trim().split(/\s+/)[0] || 'paciente'
  const clinica = dentista.nome_clinica || 'Odontomari'
  const titulo = (dentista.dentista_titulo || 'Dr.').trim()
  const nomeDentista = (dentista.dentista_nome || '').trim()
  const quem = nomeDentista ? `${titulo} ${nomeDentista}` : titulo
  const lista = listaExamesParaMensagem(exames)

  const abertura = urgente
    ? `Olá, ${primeiroNome}! Aqui é do ${clinica}. ${quem} fez uma solicitação urgente:`
    : `Olá, ${primeiroNome}! Aqui é do ${clinica}. ${quem} solicitou:`

  return [
    abertura,
    lista,
    `É só abrir o link e mostrar na clínica de imagem: ${urlPedido}`,
    'Qualquer dúvida, é só chamar aqui.',
  ].join('\n')
}
