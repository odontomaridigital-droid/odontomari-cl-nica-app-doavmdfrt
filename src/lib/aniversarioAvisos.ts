/**
 * Aviso de consulta próxima do aniversário (item 3 da fila combinada).
 *
 * Regra: quando um paciente tem consulta marcada por volta de 5 dias antes do
 * aniversário dele (janela de 3 a 7 dias antes, com 5 no centro), a recepção
 * vê um aviso para aproveitar a consulta que já vai acontecer para parabenizar.
 * Consulta no próprio dia do aniversário já é coberta pelo destaque de
 * aniversariante do dia (cake na grade e faixa "Hoje").
 *
 * Tudo é calculado por comparação de chaves 'YYYY-MM-DD' no fuso LOCAL do
 * dispositivo (o usuário está em Americana/SP), nunca interpretando a string
 * ISO com new Date() — que cairia em meia-noite UTC e trocaria o dia (bug de
 * fuso já ocorrido nesta agenda).
 */
import type { Consulta } from '@/types'

/** Janela de aviso: consulta entre 3 e 7 dias antes do aniversário (centro 5). */
export const AVISO_MIN_DIAS = 3
export const AVISO_MAX_DIAS = 7

export interface AvisoConsultaAniversario {
  paciente: string
  /** Dias da consulta até o aniversário (3 a 7). */
  diasAntes: number
  /** Aniversário no formato dd/mm */
  dataAniversario: string
}

/** "2024-03-15" → { dia: 15, mes: 3 } | null, sem passar por Date/UTC. */
function diaMesDe(iso: string | null | undefined): { dia: number; mes: number } | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso ?? ''))
  if (!m) return null
  const dia = Number(m[3])
  const mes = Number(m[2])
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null
  return { dia, mes }
}

/** Hoje no fuso local, como chave YYYY-MM-DD (nunca new Date('YYYY-MM-DD')). */
export function hojeChaveLocal(agora: Date = new Date()): string {
  const y = agora.getFullYear()
  const m = String(agora.getMonth() + 1).padStart(2, '0')
  const d = String(agora.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/** Diferença em dias entre duas chaves 'YYYY-MM-DD' (b - a). Date.UTC é usado
 *  só na SUBTRAÇÃO, entre duas chaves já normalizadas — o offset se cancela e
 *  o resultado é exato, sem risco do bug de fuso. */
export function diasEntreIso(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number)
  const [by, bm, bd] = b.split('-').map(Number)
  const utcA = Date.UTC(ay, am - 1, ad)
  const utcB = Date.UTC(by, bm - 1, bd)
  return Math.round((utcB - utcA) / 86400000)
}

/**
 * Quantos dias faltam para o próximo aniversário (0 = hoje), ou null sem data.
 * Usa o ano corrente; se já passou neste ano, olha o ano seguinte.
 */
export function diasAteAniversario(
  dataNascimento: string | null | undefined,
  hoje: string = hojeChaveLocal(),
): number | null {
  const dm = diaMesDe(dataNascimento)
  if (!dm) return null
  const [yHoje] = hoje.split('-').map(Number)
  const iso = (ano: number) =>
    `${ano}-${String(dm.mes).padStart(2, '0')}-${String(dm.dia).padStart(2, '0')}`
  let alvo = iso(yHoje)
  if (alvo < hoje) alvo = iso(yHoje + 1)
  return diasEntreIso(hoje, alvo)
}

/**
 * Aviso para UMA consulta: retorna dados quando a consulta cai na janela —
 * o aniversário do paciente é de 3 a 7 dias DEPOIS do dia da consulta (5 no
 * centro) e a consulta ainda não passou.
 */
export function aniversarioAvisoParaConsulta(
  consulta: Pick<Consulta, 'data' | 'expand'>,
  hoje: Date = new Date(),
): AvisoConsultaAniversario | null {
  if (!consulta || !consulta.data) return null
  const pac = consulta.expand?.paciente
  if (!pac) return null
  const dm = diaMesDe(pac.data_nascimento)
  if (!dm) return null

  const hojeKey = hojeChaveLocal(hoje)
  const [cy, cm, cd] = consulta.data.split('-').map(Number)
  if (!cy || !cm || !cd) return null

  // Aniversário no ANO da consulta (a consulta é sempre hoje ou futura aqui).
  const isoAniversarioNoAno = `${cy}-${String(dm.mes).padStart(2, '0')}-${String(dm.dia).padStart(2, '0')}`
  const diasDaConsultaAteAniv = diasEntreIso(consulta.data, isoAniversarioNoAno)

  // Consulta já passou: nada a aproveitar.
  if (diasEntreIso(hojeKey, consulta.data) < 0) return null
  // Janela: consulta 3 a 7 dias antes do aniversário (5 no centro).
  if (diasDaConsultaAteAniv < AVISO_MIN_DIAS || diasDaConsultaAteAniv > AVISO_MAX_DIAS) return null

  return {
    paciente: pac.nome,
    diasAntes: diasDaConsultaAteAniv,
    dataAniversario: `${String(dm.dia).padStart(2, '0')}/${String(dm.mes).padStart(2, '0')}`,
  }
}
