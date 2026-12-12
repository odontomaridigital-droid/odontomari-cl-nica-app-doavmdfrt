// Faixas das faces do dente na coroa do mapa (OdontogramaMapa).
//
// Separação de responsabilidade: OdontogramaMapa.tsx desenha a arcada; este
// módulo só calcula o retângulo de UMA face marcada, em coordenadas locais do
// dente (centro em 0,0; lado +y é a borda oclusal/incisal, voltada para o
// centro da boca). Importado por OdontogramaMapa.tsx e OdontogramaInterativo.

import { FaceDente } from '@/lib/odontograma'

/** Devolve null para faces que o desenho não cobre (cervical). */
export function faixaCoroaFace(
  face: FaceDente,
  w: number,
  h: number,
  tipo: TipoDente,
): { x: number; y: number; w: number; h: number } | null {
  const espessura = 6
  switch (face) {
    case 'oclusal': // lado +y — borda oclusal (posterior) / incisal (anterior)
      return { x: -w / 2 + 1.5, y: h / 2 - espessura - 1.5, w: w - 3, h: espessura }
    case 'mesial': // esquerda
      return { x: -w / 2 + 1.5, y: -h / 2 + 1.5, w: espessura, h: h - 3 }
    case 'distal': // direita
      return { x: w / 2 - espessura - 1.5, y: -h / 2 + 1.5, w: espessura, h: h - 3 }
    case 'vestibular': // lado -y (externo)
      return { x: -w / 2 + 1.5, y: -h / 2 + 1.5, w: w - 3, h: espessura }
    case 'lingual': // faixa longitudinal central
      return {
        x: -w / 2 + espessura + 1.5,
        y: -h / 2 + espessura + 1.5,
        w: w - 2 * espessura - 3,
        h: h - 2 * espessura - 3,
      }
    default:
      return null
  }
}

type TipoDente = 'incisivo' | 'canino' | 'premolar' | 'molar'
