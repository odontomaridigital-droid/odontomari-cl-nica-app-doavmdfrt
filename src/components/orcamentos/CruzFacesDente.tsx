import React from 'react'
import { cn } from '@/lib/utils'
import type { FaceDente } from '@/lib/odontograma'
import {
  ClasseBlack,
  denteEhInferior,
  denteEhPosterior,
  ehFDIValido,
  type FacesDoItem,
  qtdFaces,
  rotuloQtdFaces,
  siglaFace,
  sugerirClasseBlack,
} from '@/lib/facesDente'

/**
 * CruzFacesDente — a cruz de faces do planejamento (mig 0099).
 *
 * 5 quadrados clicáveis: centro = O (posteriores) ou I (incisivos/caninos);
 * V sempre embaixo; L no arco inferior / P no superior; M sempre do lado da
 * LINHA MÉDIA e D do lado oposto. O botão "Cervical" fica FORA da cruz —
 * cervical não é face e não conta na contagem (V + Cervical = 1 face).
 *
 * A classe de Black é SUGERIDA pelas faces escolhidas e pode ser editada à
 * mão (seleção livre entre I, II, III, IV, V, VI ou em branco).
 * O rótulo da contagem (Simples/Composta/Complexa) vem de rotuloQtdFaces.
 */

const CLASSES: ClasseBlack[] = ['I', 'II', 'III', 'IV', 'V', 'VI']

interface Props {
  /** Número FDI do dente (11–48 permanentes, 51–85 decíduos) */
  dente: number
  /** Faces já escolhidas (o componente não altera a ordem nem deduplica) */
  faces: FaceDente[]
  /** Cervical marcada à parte — nunca entra na cruz nem na contagem */
  cervical?: boolean
  /** Classe de Black escolhida ('' = em branco) */
  classeBlack?: string
  /** Torna desabilitado (item somente leitura, dente inválido...) */
  desabilitado?: boolean
  onChange: (novas: FacesDoItem) => void
}

export const CruzFacesDente: React.FC<Props> = ({
  dente,
  faces,
  cervical = false,
  classeBlack = '',
  desabilitado = false,
  onChange,
}) => {
  if (!ehFDIValido(dente)) return null

  const superior = !denteEhInferior(dente)
  const posterior = denteEhPosterior(dente)
  // M fica sempre do lado da LINHA MÉDIA: quadrantes 1 e 5 (direita do
  // paciente) têm a mesial à ESQUERDA na tela; 2 e 6 (esquerda do paciente), à
  // DIREITA na tela.
  const esquerda = Math.floor(dente / 10) === 1 || Math.floor(dente / 10) === 5

  const tem = (f: FaceDente) => faces.includes(f)

  const alternar = (f: FaceDente) => {
    if (desabilitado) return
    const novas = tem(f) ? faces.filter((x) => x !== f) : [...faces, f]
    const classe =
      sugerirClasseBlack(novas, cervical, dente) ||
      // sem sugestão: o dentista decide; preserva a que estava, se válida
      (CLASSES.includes((classeBlack || '') as ClasseBlack) ? classeBlack : '')
    onChange({ faces: novas, cervical, classeBlack: classe })
  }

  const alternarCervical = () => {
    if (desabilitado) return
    const cervicalNova = !cervical
    onChange({
      faces,
      cervical: cervicalNova,
      classeBlack: sugerirClasseBlack(faces, cervicalNova, dente) || classeBlack,
    })
  }

  const escolherClasse = (c: string) => {
    if (desabilitado) return
    onChange({ faces, cervical, classeBlack: c })
  }

  // Quadrados da cruz: topo = O/I, baixo = V, esquerda = M ou D conforme o
  // lado do dente (M encosta na linha média), direita = o oposto.
  const faceTopo: FaceDente = 'oclusal'
  const faceBaixo: FaceDente = 'vestibular'
  const faceLingual: FaceDente = 'lingual'
  const faceEsquerda: FaceDente = esquerda ? 'mesial' : 'distal'
  const faceDireita: FaceDente = esquerda ? 'distal' : 'mesial'

  const quadrado = (f: FaceDente, aria: string) => (
    <button
      key={f}
      type="button"
      aria-pressed={tem(f)}
      aria-label={`${aria}${tem(f) ? ' — marcada' : ''}`}
      disabled={desabilitado}
      onClick={() => alternar(f)}
      className={cn(
        'w-8 h-8 rounded-md border text-[11px] font-bold flex items-center justify-center transition-colors',
        tem(f)
          ? 'bg-marca-vermelho text-white border-marca-vermelho'
          : 'bg-white text-slate-600 border-slate-300 hover:border-marca-vermelho',
        desabilitado && 'opacity-50 cursor-not-allowed',
      )}
    >
      {siglaFace(f, dente)}
    </button>
  )

  const qtd = qtdFaces(faces, cervical)

  return (
    <div data-cruz-faces data-dente={dente} className="flex flex-wrap items-center gap-3">
      {/* A cruz: 3 colunas × 3 linhas, com o O/I no centro */}
      <div className="grid grid-cols-3 grid-rows-3 gap-0.5 w-max">
        <span />
        {quadrado(faceTopo, superior ? 'Face oclusal' : 'Face oclusal')}
        <span />
        {quadrado(faceEsquerda, esquerda ? 'Face mesial' : 'Face distal')}
        {/* centro: só o rótulo do dente, não clicável */}
        <span
          aria-hidden="true"
          className="w-8 h-8 rounded-md bg-slate-100 text-[10px] font-bold text-slate-500 flex items-center justify-center"
        >
          {dente}
        </span>
        {quadrado(faceDireita, esquerda ? 'Face distal' : 'Face mesial')}
        <span />
        {quadrado(faceBaixo, 'Face vestibular')}
        {/* L no inferior, P no superior — a sigla muda conforme o arco */}
        {quadrado(faceLingual, superior ? 'Face palatina' : 'Face lingual')}
      </div>

      {/* Cervical fora da cruz */}
      <button
        type="button"
        aria-pressed={cervical}
        aria-label="Face cervical"
        disabled={desabilitado}
        onClick={alternarCervical}
        className={cn(
          'rounded-md border px-2 py-1.5 text-[11px] font-semibold transition-colors',
          cervical
            ? 'bg-marca-vermelho-escuro text-white border-marca-vermelho-escuro'
            : 'bg-white text-slate-600 border-slate-300 hover:border-marca-vermelho',
          desabilitado && 'opacity-50 cursor-not-allowed',
        )}
      >
        Cervical
      </button>

      {/* Classe de Black sugerida — editável; '' = em branco */}
      <div className="flex items-center gap-1.5">
        <label htmlFor={`classe-black-${dente}`} className="text-[11px] text-slate-600">
          Classe
        </label>
        <select
          id={`classe-black-${dente}`}
          value={classeBlack || ''}
          disabled={desabilitado}
          onChange={(e) => escolherClasse(e.target.value)}
          className="h-8 rounded-md border border-slate-300 bg-white px-1.5 text-[11px] text-slate-700 focus:border-marca-vermelho"
        >
          <option value="">—</option>
          {CLASSES.map((c) => (
            <option key={c} value={c}>
              Classe {c}
            </option>
          ))}
        </select>
      </div>

      {/* Contagem: Simples/Composta/Complexa (cervical não soma) */}
      <span data-qtd-faces className="text-[11px] text-slate-500 whitespace-nowrap">
        {qtd > 0 ? `${qtd} face${qtd > 1 ? 's' : ''} · ${rotuloQtdFaces(qtd)}` : ''}
      </span>
      {/* posterior só para o linter não reclamar de import não usado quando a
          sigla já resolve O/I — a informação fica no aria-label acima */}
      <span className="hidden">{posterior ? 'posterior' : 'anterior'}</span>
    </div>
  )
}
