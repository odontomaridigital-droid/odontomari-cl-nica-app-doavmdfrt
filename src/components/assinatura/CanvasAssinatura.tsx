import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Eraser, PenLine } from 'lucide-react'
import { cn } from '@/lib/utils'

interface CanvasAssinaturaProps {
  /** Chamado com o PNG (data URL, fundo branco) ao confirmar; null ao limpar */
  onConfirmar: (imagemDataUrl: string) => void
  disabled?: boolean
  className?: string
}

const LARGURA_TRAÇO = 2.5
const COR_TRAÇO = '#1e293b'

/**
 * Área de assinatura em canvas: o paciente (ou quem registra) desenha com o
 * dedo (touch) ou mouse. Ao confirmar, gera um PNG com fundo branco.
 */
export const CanvasAssinatura: React.FC<CanvasAssinaturaProps> = ({
  onConfirmar,
  disabled = false,
  className,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const desenhandoRef = useRef(false)
  const temTintaRef = useRef(false)
  const [temTinta, setTemTinta] = useState(false)

  /** Deixa o canvas nítido em telas de alta densidade (DPR). */
  const prepararCanvas = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const rect = canvas.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 3)
    canvas.width = Math.max(1, Math.round(rect.width * dpr))
    canvas.height = Math.max(1, Math.round(rect.height * dpr))
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, rect.width, rect.height)
    ctx.lineWidth = LARGURA_TRAÇO
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = COR_TRAÇO
    temTintaRef.current = false
    setTemTinta(false)
  }, [])

  useEffect(() => {
    prepararCanvas()
    // Redesenha a base branca quando o painel muda de tamanho (tablet girado).
    const canvas = canvasRef.current
    if (!canvas || typeof ResizeObserver === 'undefined') return
    const obs = new ResizeObserver(() => prepararCanvas())
    obs.observe(canvas)
    return () => obs.disconnect()
  }, [prepararCanvas])

  const posicaoDe = (e: PointerEvent | React.PointerEvent) => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    return {
      x: (e as PointerEvent).clientX - rect.left,
      y: (e as PointerEvent).clientY - rect.top,
    }
  }

  const iniciar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (disabled) return
    e.currentTarget.setPointerCapture(e.pointerId)
    desenhandoRef.current = true
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    const { x, y } = posicaoDe(e)
    ctx.beginPath()
    ctx.moveTo(x, y)
  }

  const mover = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!desenhandoRef.current || disabled) return
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    const { x, y } = posicaoDe(e)
    ctx.lineTo(x, y)
    ctx.stroke()
    if (!temTintaRef.current) {
      temTintaRef.current = true
      setTemTinta(true)
    }
  }

  const soltar = () => {
    desenhandoRef.current = false
  }

  const limpar = () => {
    prepararCanvas()
  }

  const confirmar = () => {
    const canvas = canvasRef.current
    if (!canvas || !temTintaRef.current) return
    onConfirmar(canvas.toDataURL('image/png'))
  }

  return (
    <div className={cn('space-y-2', className)}>
      <div className="relative rounded-lg border-2 border-dashed border-slate-300 bg-white overflow-hidden">
        <canvas
          ref={canvasRef}
          className="block w-full h-40 touch-none select-none cursor-crosshair"
          onPointerDown={iniciar}
          onPointerMove={mover}
          onPointerUp={soltar}
          onPointerLeave={soltar}
          onPointerCancel={soltar}
          aria-label="Área para o paciente assinar com o dedo ou o mouse"
          role="img"
        />
        {!temTinta && !disabled && (
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-400">
            <PenLine className="w-4 h-4 mr-1.5" aria-hidden />
            Assine aqui com o dedo ou o mouse
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] text-slate-500">
          {temTinta
            ? 'Assinatura pronta para confirmar.'
            : 'O traço vira imagem anexada ao documento.'}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={limpar}
            disabled={disabled || !temTinta}
          >
            <Eraser className="w-3.5 h-3.5 mr-1" />
            Limpar
          </Button>
          <Button
            type="button"
            size="sm"
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
            onClick={confirmar}
            disabled={disabled || !temTinta}
          >
            Confirmar assinatura
          </Button>
        </div>
      </div>
    </div>
  )
}
