// Faces do dente e Classe de Black — Planejamento de Tratamento.
//
// Regras aprovadas pela clínica:
// - Ordem de exibição das faces: M, O/I, D, V, L/P. "DO" e "OD" gravados
//   iguais, exibidos "OD"; "OM" exibido "MO" (a ordem fixa abaixo resolve).
// - Cervical NÃO é face: não conta no qtd_faces (V + Cervical = 1 face) e é
//   guardada como campo separado no item (cervical: true).
// - Dentes válidos: permanentes 11–48 e decíduos 51–55, 61–65, 71–75, 81–85.
// - O/I: oclusal em posterior mostra "O"; em anterior (incisivo/canino) a
//   mesma face interna é a borda incisal e mostra "I".
// - L/P: lingual no arco inferior, palatina no superior.

import { FaceDente } from '@/lib/odontograma'

/** Ordem de exibição/gravação das faces: M, O/I, D, V, L/P. */
export const ORDEM_FACES: FaceDente[] = ['mesial', 'oclusal', 'distal', 'vestibular', 'lingual']

const QUADRANTES_INFERIORES = [3, 4, 7, 8]
const POSICOES_ANTERIORES = [1, 2, 3] // incisivos e canino

/** FDI válido: permanentes 11–48 e decíduos 51–55, 61–65, 71–75, 81–85. */
export function ehFDIValido(dente: number): boolean {
  if (!Number.isInteger(dente)) return false
  const q = Math.floor(dente / 10)
  const pos = dente % 10
  if (q >= 1 && q <= 4) return pos >= 1 && pos <= 8
  if (q >= 5 && q <= 8) return pos >= 1 && pos <= 5
  return false
}

/** Incisivo ou canino (permanente ou decíduo). */
export function denteEhAnterior(dente: number): boolean {
  return POSICOES_ANTERIORES.includes(dente % 10)
}

export function denteEhPosterior(dente: number): boolean {
  return ehFDIValido(dente) && !denteEhAnterior(dente)
}

export function denteEhInferior(dente: number): boolean {
  return QUADRANTES_INFERIORES.includes(Math.floor(dente / 10))
}

/** Sigla de exibição de UMA face, conforme o dente (O/I e L/P variam). */
export function siglaFace(face: FaceDente, dente: number): string {
  switch (face) {
    case 'mesial':
      return 'M'
    case 'distal':
      return 'D'
    case 'vestibular':
      return 'V'
    case 'lingual':
      return denteEhInferior(dente) ? 'L' : 'P'
    case 'oclusal':
      return denteEhPosterior(dente) ? 'O' : 'I'
    case 'cervical':
      return 'C'
    default:
      return ''
  }
}

/** Dedupe e coloca na ordem de exibição (cervical vai à parte, nunca aqui). */
export function normalizarFaces(faces?: FaceDente[] | null): FaceDente[] {
  // Anotação explícita: sem ela o TS infere predicado em `f !== 'cervical'`,
  // estreita `lista` ao union antigo de 5 faces e o `includes` abaixo falha
  // com TS2345 (FaceDente — que tem cervical — não entra nesse parâmetro).
  const lista: FaceDente[] = (faces || []).filter((f) => f !== 'cervical')
  return ORDEM_FACES.filter((f) => lista.includes(f))
}

/** String de faces do dente: "MOD", "MO", "V"... vazia quando sem faces. */
export function siglasFaces(faces: FaceDente[] | undefined | null, dente: number): string {
  return normalizarFaces(faces)
    .map((f) => siglaFace(f, dente))
    .join('')
}

/** qtd_faces: cervical não conta sozinha (V + Cervical = 1 face). */
export function qtdFaces(faces: FaceDente[] | undefined | null, cervical?: boolean): number {
  const lista = normalizarFaces(faces)
  let n = lista.length
  if (cervical && !lista.includes('vestibular')) n += 1
  return n
}

/** Classificação pela quantidade: 1 = simples, 2 = composta, 3+ = complexa. */
export function rotuloQtdFaces(qtd: number): string {
  if (qtd <= 0) return ''
  if (qtd === 1) return 'Simples'
  if (qtd === 2) return 'Composta'
  return 'Complexa'
}

export type ClasseBlack = 'I' | 'II' | 'III' | 'IV' | 'V' | 'VI'

/**
 * Sugere a classe de Black a partir das faces. Prioridade quando mais de uma
 * regra serve: IV > III > II > V > VI > I. Sem regra servindo, devolve ''
 * para o dentista escolher.
 */
export function sugerirClasseBlack(
  faces: FaceDente[] | undefined | null,
  cervical?: boolean,
  dente?: number,
): ClasseBlack | '' {
  const lista = normalizarFaces(faces)
  if (lista.length === 0 && !cervical) return ''
  const temM = lista.includes('mesial')
  const temD = lista.includes('distal')
  const temO = lista.includes('oclusal')
  const temV = lista.includes('vestibular')
  const temL = lista.includes('lingual')
  const anterior = dente !== undefined ? denteEhAnterior(dente) : false
  const posterior = dente !== undefined ? denteEhPosterior(dente) : !anterior

  const aplica: Record<ClasseBlack, boolean> = {
    // M/D em anterior com borda incisal envolvida
    IV: anterior && (temM || temD) && temO,
    // M/D em anterior sem a borda incisal
    III: anterior && (temM || temD) && !temO,
    // M/D em posterior
    II: posterior && (temM || temD),
    // Cervical envolvida
    V: !!cervical,
    // Só a borda incisal / ponta de cúspide
    VI: anterior && temO && !temM && !temD && !temV && !temL,
    // Só oclusal em posterior, ou V/P isoladas sem cervical (fossetas)
    I:
      (posterior && temO && !temM && !temD) ||
      ((temV || temL) && !cervical && !temO && !temM && !temD),
  }

  const prioridade: ClasseBlack[] = ['IV', 'III', 'II', 'V', 'VI', 'I']
  for (const c of prioridade) if (aplica[c]) return c
  return ''
}

/** Faces + cervical + classe escolhidas, prontas para gravar no ItemOrcamento. */
export interface FacesDoItem {
  faces: FaceDente[]
  cervical: boolean
  classeBlack: string
}

/** Rótulo interno completo: "16 MOD (Classe II)". Só telas internas — o PDF do paciente não usa. */
export function rotuloDenteComFaces(item: {
  dente?: string
  faces?: FaceDente[]
  cervical?: boolean
  classe_black?: string
}): string {
  const denteTxt = (item.dente || '').trim()
  if (!denteTxt) return ''
  const siglas = siglasFaces(item.faces, Number(denteTxt))
  if (!siglas) return denteTxt
  return item.classe_black
    ? `${denteTxt} ${siglas} (Classe ${item.classe_black})`
    : `${denteTxt} ${siglas}`
}
