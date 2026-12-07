import { useCallback, useMemo, useRef, useState } from 'react'
import { Consulta } from '@/types'

/**
 * Arrastar consulta na grade — o MESMO efeito do diálogo Remarcar: muda data e
 * hora da consulta que JÁ EXISTE (mesmo id, mesmo status). Nada de desmarcar e
 * recriar. Quem grava é a página, pela MESMA rota da remarcação
 * (consultasService.update), com o MESMO aviso da regra de 06/12 quando cair
 * em dia bloqueado / fim de semana / sobreposição.
 *
 * Como funciona (mouse com precisão, desktop — no celular a grade rola de lado
 * e o toque segue sendo o clique que abre a consulta):
 *   1. pointerdown num bloco de consulta prepara o gesto; só vira arrasto
 *      depois de poucos px de movimento (clique simples continua abrindo).
 *   2. pointermove no window: o bloco acompanha o ponteiro (transform, sem
 *      relayout) e `obterAlvo` — passado pela grade — diz o slot sob o
 *      ponteiro (coluna + hora encaixada no intervalo da clínica).
 *   3. pointerup: soltou num slot válido → onSoltar; fora da grade → recolhe
 *      sem gravar. Escape cancela.
 */
const LIMITE_PX = 6

export interface EstadoArrasto {
  consulta: Consulta | null
  dx: number
  dy: number
}

export interface SlotAlvo {
  /** Índice do dia na lista de dias exibidos pela grade. */
  diaIndex: number
  /** Hora "HH:MM" do slot sob o ponteiro. */
  hora: string
}

interface OpcoesArrastar {
  /** false (só-leitura, toque) nunca começa arrasto. */
  habilitado: boolean
  /** Slot sob o ponteiro durante o gesto; null = fora da grade. */
  obterAlvo: (clientX: number, clientY: number) => SlotAlvo | null
  /** Chamado no soltar num slot válido; quem grava é a página. */
  onSoltar: (consulta: Consulta, slot: SlotAlvo) => void
}

export function useArrastarConsulta({ habilitado, obterAlvo, onSoltar }: OpcoesArrastar) {
  const [estado, setEstado] = useState<EstadoArrasto>({ consulta: null, dx: 0, dy: 0 })
  const [alvo, setAlvo] = useState<SlotAlvo | null>(null)

  const origem = useRef<{ x: number; y: number } | null>(null)
  const andando = useRef(false)
  /** Último gesto virou arrasto? O clique seguinte do bloco não deve abrir. */
  const foiArrasto = useRef(false)
  const consultaRef = useRef<Consulta | null>(null)
  const alvoRef = useRef<SlotAlvo | null>(null)

  // callbacks atuais em refs: os listeners do window são fixos por gesto
  const obterAlvoRef = useRef(obterAlvo)
  obterAlvoRef.current = obterAlvo
  const onSoltarRef = useRef(onSoltar)
  onSoltarRef.current = onSoltar

  const podeArrastar =
    habilitado && typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: fine)').matches

  const limpar = useCallback(() => {
    origem.current = null
    andando.current = false
    consultaRef.current = null
    alvoRef.current = null
    setEstado({ consulta: null, dx: 0, dy: 0 })
    setAlvo(null)
  }, [])

  const encerrar = useCallback(
    (gravar: boolean) => {
      const consulta = consultaRef.current
      const soltouDeVerdade = andando.current
      const slot = alvoRef.current
      window.removeEventListener('pointermove', noMove)
      window.removeEventListener('pointerup', noUp)
      window.removeEventListener('pointercancel', noCancel)
      window.removeEventListener('keydown', noEscape)
      limpar()
      if (gravar && soltouDeVerdade && consulta && slot) onSoltarRef.current(consulta, slot)
    },
    // noMove/noUp/noCancel/noEscape são estáveis (definidos abaixo com useCallback)
    [limpar],
  )

  const noMove = useCallback((e: PointerEvent) => {
    if (!origem.current) return
    const dx = e.clientX - origem.current.x
    const dy = e.clientY - origem.current.y
    if (!andando.current) {
      if (Math.abs(dx) < LIMITE_PX && Math.abs(dy) < LIMITE_PX) return
      andando.current = true
      foiArrasto.current = true
    }
    setEstado((s) => (s.consulta ? { ...s, dx, dy } : s))
    const slot = obterAlvoRef.current(e.clientX, e.clientY)
    alvoRef.current = slot
    setAlvo((atual) => {
      if (!slot) return atual === null ? atual : null
      if (atual && atual.diaIndex === slot.diaIndex && atual.hora === slot.hora) return atual
      return slot
    })
  }, [])

  const noUp = useCallback(() => {
    if (!origem.current) return
    encerrar(true)
  }, [encerrar])

  const noCancel = useCallback(() => {
    if (!origem.current) return
    encerrar(false)
  }, [encerrar])

  const noEscape = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === 'Escape' && origem.current) encerrar(false)
    },
    [encerrar],
  )

  const inicio = useCallback(
    (consulta: Consulta, e: React.PointerEvent) => {
      if (!podeArrastar || e.button !== 0) return
      origem.current = { x: e.clientX, y: e.clientY }
      andando.current = false
      foiArrasto.current = false
      consultaRef.current = consulta
      setEstado({ consulta, dx: 0, dy: 0 })
      setAlvo(null)
      window.addEventListener('pointermove', noMove)
      window.addEventListener('pointerup', noUp)
      window.addEventListener('pointercancel', noCancel)
      window.addEventListener('keydown', noEscape)
    },
    [podeArrastar, noMove, noUp, noCancel, noEscape],
  )

  /** O clique do bloco após um arrasto não deve abrir o diálogo. */
  const cliqueEhArrasto = useCallback(() => {
    const era = foiArrasto.current
    foiArrasto.current = false
    return era
  }, [])

  return useMemo(
    () => ({
      estado,
      alvo,
      inicio,
      cliqueEhArrasto,
      arrastando: estado.consulta !== null,
    }),
    [estado, alvo, inicio, cliqueEhArrasto],
  )
}

export type ArrastarConsulta = ReturnType<typeof useArrastarConsulta>
