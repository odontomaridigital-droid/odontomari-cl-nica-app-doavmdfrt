import { ALCANCE_POR_EXAME, TIPOS_EXAME, type ExamePedido } from '@/lib/examesRadiografia'
import { preencherMensagem } from '@/lib/mensagens'

/**
 * Texto do pedido de exame: descrição de cada exame (com os dentes/região
 * PRÓPRIOS dele — o "tipo" mora em cada item da lista) e a mensagem do
 * WhatsApp.
 *
 * A mensagem NUNCA cita prazo de resultado, valor ou nome de radiologia —
 * decisão da dona da clínica.
 *
 * CORREÇÃO (10/12/2026): o texto deixou de ser fixo no código. Ele mora em
 * Configurações → Mensagens (`mensagens_automaticas`), nas finalidades
 * `pedido_exame` (modelo normal) e `pedido_exame_urgente`. As constantes
 * abaixo são o texto APROVADO e servem de semente e de último recurso quando a
 * clínica ainda não tem o registro (ou a leitura falha).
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

/**
 * Texto APROVADO do modelo normal. Variáveis: {primeiro_nome} {clinica}
 * {titulo_dentista} {dentista} {lista_exames} {link_pedido} — as mesmas do
 * catálogo de mensagens, para o dono editar sem código.
 */
export const TEXTO_PEDIDO_EXAME_PADRAO = [
  'Olá, {primeiro_nome}! Aqui é do {clinica}. {titulo_dentista} {dentista} solicitou:',
  '{lista_exames}',
  'É só abrir o link e mostrar na clínica de imagem: {link_pedido}',
  'Qualquer dúvida, é só chamar aqui.',
].join('\n')

/** Texto APROVADO do modelo urgente (nunca a palavra "exame" na abertura). */
export const TEXTO_PEDIDO_EXAME_URGENTE_PADRAO = [
  'Olá, {primeiro_nome}! Aqui é do {clinica}. {titulo_dentista} {dentista} fez uma solicitação urgente:',
  '{lista_exames}',
  'É só abrir o link e mostrar na clínica de imagem: {link_pedido}',
  'Qualquer dúvida, é só chamar aqui.',
].join('\n')

/** Nome do registro semeado em mensagens_automaticas, por urgência. */
export const NOME_PEDIDO_EXAME = 'Pedido de exame — Radiografia'
export const NOME_PEDIDO_EXAME_URGENTE = 'Pedido de exame — Radiografia urgente'

export interface DadosDentistaMensagem {
  nome_clinica?: string
  dentista_nome?: string
  dentista_titulo?: string
}

/**
 * Monta a mensagem do WhatsApp do pedido.
 *
 * `modelo` é o texto do catálogo (Configurações → Mensagens). Sem modelo —
 * clínica nova, registro apagado, leitura falhou — vale o texto aprovado.
 *
 * Título da dentista: CORREÇÃO (10/12/2026) — antes caía em "Dr." quando não
 * havia título cadastrado, e saía "Dr. Marinalva" para quem é "Dra.". Agora,
 * sem título, sai só o nome; sem nome também, a frase fica sem o trecho do
 * profissional, e o texto nunca começa com espaço.
 */
export function mensagemWhatsAppPedido(
  pacienteNome: string,
  dentista: DadosDentistaMensagem,
  exames: ExamePedido[],
  urlPedido: string,
  urgente?: boolean,
  modelo?: string | null,
): string {
  const texto =
    (modelo || '').trim() ||
    (urgente ? TEXTO_PEDIDO_EXAME_URGENTE_PADRAO : TEXTO_PEDIDO_EXAME_PADRAO)

  const titulo = (dentista.dentista_titulo || '').trim()
  const nomeDentista = (dentista.dentista_nome || '').trim()
  // Título só entra quando existe: "Dra. Marinalva"; sem título, "Marinalva".
  // Sem nome, o título sozinho não identifica ninguém — também não entra.
  const quem = nomeDentista ? (titulo ? `${titulo} ${nomeDentista}` : nomeDentista) : ''

  const preenchida = preencherMensagem(texto, {
    pacienteNome,
    clinica: dentista.nome_clinica || 'Odontomari',
    dentista: nomeDentista,
    tituloDentista: titulo,
    listaExames: listaExamesParaMensagem(exames),
    linkPedido: urlPedido,
  })

  if (quem) {
    return normalizarEspacos(preenchida)
  }

  // Sem o nome da dentista, o trecho "{titulo_dentista} {dentista}" vira só
  // espaços: limpa o começo da frase ("Olá! Aqui é do X.  solicitou:").
  return normalizarEspacos(
    preenchida
      .replace(/\s{2,}/g, ' ')
      .replace(/\.\s+(solicitou|fez uma solicitação urgente)/gi, ' $1')
      .replace(/(\n\s*\.)/g, '\n'),
  )
}

/** Colapsa espaços duplos e tira espaço no começo/fim de cada linha. */
function normalizarEspacos(texto: string): string {
  return texto
    .split('\n')
    .map((linha) => linha.replace(/[ \t]{2,}/g, ' ').trim())
    .join('\n')
    .trim()
}
