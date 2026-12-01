import React, { useMemo, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { formatDateBr, formatCurrency } from '@/lib/formatters'
import {
  CORES_DENTE,
  ROTULO_ESTADO,
  EstadoDente,
  EventoDente,
  rotuloOrigem,
  rotuloStatus,
} from '@/lib/odontogramaHistorico'

/**
 * OdontogramaInterativo — desenho da boca com os 32 dentes (FDI) no prontuário.
 * Cada dente é um BOTÃO de verdade (acessível, focável, Enter/Espaço): tocá-lo
 * abre a linha do tempo dele, inclusive em modo somente-leitura (recepção).
 * A cor mostra o estado à primeira vista, antes de qualquer toque.
 */

// ===================== Layout da boca =====================
const ARCADA_SUPERIOR = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28]
const ARCADA_INFERIOR = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38]

const TOTAL = 16
const PASSO = 46
const LARGURA = PASSO * (TOTAL - 1) + 120 // 810
const ALTURA = 470
const CX = LARGURA / 2
const CY_SUP = 175
const CY_INF = 295
const CURVA = 58
const INCLINACAO = 26

type TipoDente = 'incisivo' | 'canino' | 'premolar' | 'molar'

function dimensoesDente(dente: number): { w: number; h: number; tipo: TipoDente } {
  const posicao = dente % 10
  if (posicao <= 2) return { w: 27, h: 42, tipo: 'incisivo' }
  if (posicao === 3) return { w: 30, h: 46, tipo: 'canino' }
  if (posicao <= 5) return { w: 31, h: 40, tipo: 'premolar' }
  return { w: 35, h: 38, tipo: 'molar' }
}

function caminhoCoroa(w: number, h: number, tipo: TipoDente): string {
  const x = -w / 2
  const y = -h / 2
  const r = Math.min(w, h) * 0.2
  if (tipo === 'canino') {
    return [
      `M ${x + r} ${y}`,
      `L ${x + w - r} ${y}`,
      `Q ${x + w} ${y} ${x + w} ${y + r}`,
      `L ${x + w} ${y + h - r * 1.4}`,
      `Q ${x + w} ${y + h} ${x + w - r} ${y + h}`,
      `Q ${x + w / 2} ${y + h + 7} ${x + r} ${y + h}`,
      `Q ${x} ${y + h} ${x} ${y + h - r * 1.4}`,
      `L ${x} ${y + r}`,
      `Q ${x} ${y} ${x + r} ${y}`,
      'Z',
    ].join(' ')
  }
  if (tipo === 'molar') {
    return [
      `M ${x + r} ${y}`,
      `Q ${x + w * 0.28} ${y - 4} ${x + w * 0.5} ${y}`,
      `Q ${x + w * 0.72} ${y - 4} ${x + w - r} ${y}`,
      `Q ${x + w} ${y} ${x + w} ${y + r}`,
      `L ${x + w} ${y + h - r}`,
      `Q ${x + w} ${y + h} ${x + w - r} ${y + h}`,
      `L ${x + r} ${y + h}`,
      `Q ${x} ${y + h} ${x} ${y + h - r}`,
      `L ${x} ${y + r}`,
      `Q ${x} ${y} ${x + r} ${y}`,
      'Z',
    ].join(' ')
  }
  return [
    `M ${x + r} ${y}`,
    `Q ${x + w * 0.5} ${y - 3} ${x + w - r} ${y}`,
    `Q ${x + w} ${y} ${x + w} ${y + r}`,
    `L ${x + w} ${y + h - r}`,
    `Q ${x + w} ${y + h} ${x + w - r} ${y + h}`,
    `L ${x + r} ${y + h}`,
    `Q ${x} ${y + h} ${x} ${y + h - r}`,
    `L ${x} ${y + r}`,
    `Q ${x} ${y} ${x + r} ${y}`,
    'Z',
  ].join(' ')
}

function caminhoGengiva(arcada: 'superior' | 'inferior'): string {
  const xIni = 18
  const xFim = LARGURA - 18
  const altitude = 62
  const base = arcada === 'superior' ? CY_SUP - 26 : CY_INF + 26
  const dir = arcada === 'superior' ? -1 : 1
  const y = (t: number) => base + dir * (CURVA * t * t) * -1
  return [
    `M ${xIni} ${y(-1) + dir * altitude * 0.2}`,
    `Q ${CX} ${y(0) + dir * altitude * 1.5} ${xFim} ${y(1) + dir * altitude * 0.2}`,
    `Q ${CX} ${y(0) + dir * altitude * 0.55} ${xIni} ${y(-1) + dir * altitude * 0.2}`,
    'Z',
  ].join(' ')
}

function posicaoDente(indice: number, arcada: 'superior' | 'inferior') {
  const t = (indice - (TOTAL - 1) / 2) / ((TOTAL - 1) / 2)
  const x = CX + (indice - (TOTAL - 1) / 2) * PASSO
  const deslocamento = CURVA * t * t
  const y = arcada === 'superior' ? CY_SUP - deslocamento : CY_INF + deslocamento
  const rot = arcada === 'superior' ? t * INCLINACAO : t * -INCLINACAO
  return { x, y, rot }
}

// ===================== Componente =====================
interface OdontogramaInterativoProps {
  /** eventos por dente (FDI, string) */
  eventosPorDente: Record<string, EventoDente[]>
  /** abrir no modo de registro/admin (o toque continua abrindo o histórico) */
  podeEditar?: boolean
  onRegistrar?: (dente: string) => void
  onPlanejar?: (dente: string) => void
  onAbrirPlanejamento?: (orcamentoId: string) => void
  className?: string
}

export const OdontogramaInterativo: React.FC<OdontogramaInterativoProps> = ({
  eventosPorDente,
  podeEditar = false,
  onRegistrar,
  onPlanejar,
  onAbrirPlanejamento,
  className,
}) => {
  const [aberto, setAberto] = useState(false)
  const [denteAberto, setDenteAberto] = useState<string | null>(null)

  const estados = useMemo(() => {
    const out: Record<string, EstadoDente> = {}
    for (const d of Object.keys(eventosPorDente)) {
      out[d] = estadoDe(eventosPorDente[d])
    }
    return out
  }, [eventosPorDente])

  const eventosDoAberto = denteAberto ? eventosPorDente[denteAberto] || [] : []

  const tocarDente = (dente: string) => {
    setDenteAberto(dente)
    setAberto(true)
  }

  const desenharDente = (dente: number, indice: number, arcada: 'superior' | 'inferior') => {
    const { w, h, tipo } = dimensoesDente(dente)
    const { x, y, rot } = posicaoDente(indice, arcada)
    const estado = estados[String(dente)] || 'saudavel'
    const cor = CORES_DENTE[estado]
    const ativo = denteAberto === String(dente) && aberto
    const destacado = estado !== 'saudavel'
    const yRotulo = arcada === 'superior' ? y - h / 2 - 9 : y + h / 2 + 15

    return (
      <g key={dente}>
        <g
          role="button"
          tabIndex={0}
          aria-label={`Dente ${dente} — ${destacado ? ROTULO_ESTADO[estado] : 'sem intervenção'}. Ver histórico.`}
          transform={`translate(${x} ${y}) rotate(${rot})`}
          onClick={() => tocarDente(String(dente))}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              tocarDente(String(dente))
            }
          }}
          className="cursor-pointer focus-visible:outline-2 focus-visible:outline-marca-vermelho focus-visible:outline-offset-2 rounded-md"
        >
          {/* halo de toque/foco */}
          <path
            d={caminhoCoroa(w + 9, h + 9, tipo)}
            fill="transparent"
            stroke={ativo ? '#C8202E' : 'transparent'}
            strokeWidth={2.5}
          />
          <path
            d={caminhoCoroa(w, h, tipo)}
            fill={cor.fill}
            stroke={destacado ? cor.stroke : '#e2c9a8'}
            strokeWidth={destacado ? 2 : 1.2}
            className="transition-[filter] duration-100 motion-reduce:transition-none"
          />
        </g>
        <text
          x={x}
          y={yRotulo}
          textAnchor="middle"
          fontSize={10.5}
          fontWeight={destacado || ativo ? 700 : 600}
          fill={ativo ? '#C8202E' : destacado ? '#475569' : '#94a3b8'}
          style={{ pointerEvents: 'none' }}
        >
          {dente}
        </text>
      </g>
    )
  }

  return (
    <div className={className}>
      <svg
        viewBox={`0 0 ${LARGURA} ${ALTURA}`}
        className="w-full h-auto select-none"
        role="group"
        aria-label="Odontograma do paciente — 32 dentes, toque num dente para ver o histórico"
        preserveAspectRatio="xMidYMid meet"
      >
        <path d={caminhoGengiva('superior')} fill="#fde8e8" stroke="#f8d0d3" strokeWidth={1} />
        <path d={caminhoGengiva('inferior')} fill="#fde8e8" stroke="#f8d0d3" strokeWidth={1} />

        {ARCADA_SUPERIOR.map((d, i) => desenharDente(d, i, 'superior'))}

        <line
          x1={30}
          y1={ALTURA / 2}
          x2={LARGURA - 30}
          y2={ALTURA / 2}
          stroke="#e2e8f0"
          strokeWidth={1}
          strokeDasharray="6 6"
        />
        <text
          x={CX}
          y={ALTURA / 2 - 5}
          textAnchor="middle"
          fontSize={8.5}
          fontWeight={600}
          fill="#cbd5e1"
          letterSpacing="0.5"
        >
          PLANO OCLUSAL
        </text>

        {ARCADA_INFERIOR.map((d, i) => desenharDente(d, i, 'inferior'))}

        <line x1={CX} y1={70} x2={CX} y2={ALTURA / 2 - 14} stroke="#f1f5f9" strokeWidth={1} />
        <line
          x1={CX}
          y1={ALTURA / 2 + 14}
          x2={CX}
          y2={ALTURA - 70}
          stroke="#f1f5f9"
          strokeWidth={1}
        />
      </svg>

      {/* Legenda */}
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 pt-1">
        {(Object.keys(CORES_DENTE) as EstadoDente[]).map((k) => (
          <span key={k} className="flex items-center gap-1 text-[10px] text-slate-500">
            <span
              className="w-2.5 h-2.5 rounded-[3px] border shrink-0"
              style={{ backgroundColor: CORES_DENTE[k].fill, borderColor: CORES_DENTE[k].stroke }}
            />
            {ROTULO_ESTADO[k]}
          </span>
        ))}
      </div>

      {/* ================= Linha do tempo do dente (1 toque) ================= */}
      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Dente {denteAberto}
              {estados[denteAberto || ''] && estados[denteAberto || ''] !== 'saudavel' && (
                <Badge
                  variant="outline"
                  className="text-[10px]"
                  style={{
                    borderColor: CORES_DENTE[estados[denteAberto || '']].stroke,
                    color: CORES_DENTE[estados[denteAberto || '']].stroke,
                  }}
                >
                  {ROTULO_ESTADO[estados[denteAberto || '']]}
                </Badge>
              )}
            </DialogTitle>
            <DialogDescription>
              {eventosDoAberto.length === 0
                ? 'Nenhuma intervenção registrada neste dente.'
                : `Histórico do dente ${denteAberto} — do mais recente ao mais antigo.`}
            </DialogDescription>
          </DialogHeader>

          {eventosDoAberto.length > 0 && (
            <ScrollArea className="max-h-[46vh] pr-2">
              <ol className="space-y-2.5">
                {eventosDoAberto.map((ev) => (
                  <li key={ev.id} className="border border-slate-200 rounded-lg p-3 bg-white">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 break-words">
                          {ev.titulo}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {ev.data ? formatDateBr(ev.data) : 'Sem data'}
                          {' • '}
                          {rotuloOrigem(ev)} • {rotuloStatus(ev.status)}
                        </p>
                      </div>
                      {typeof ev.valor === 'number' && ev.valor > 0 && (
                        <span className="text-xs font-bold text-marca-vermelho shrink-0">
                          {formatCurrency(ev.valor)}
                        </span>
                      )}
                    </div>
                    {ev.observacao && (
                      <p className="text-xs text-slate-600 mt-1.5 whitespace-pre-wrap break-words">
                        {ev.observacao}
                      </p>
                    )}
                    {ev.origem === 'planejamento' && ev.orcamentoId && onAbrirPlanejamento && (
                      <button
                        type="button"
                        className="text-[11px] text-marca-vermelho hover:underline mt-1.5"
                        onClick={() => {
                          setAberto(false)
                          onAbrirPlanejamento(ev.orcamentoId!)
                        }}
                      >
                        Abrir planejamento de origem
                      </button>
                    )}
                  </li>
                ))}
              </ol>
            </ScrollArea>
          )}

          {podeEditar && denteAberto && (
            <div className="flex flex-wrap gap-2 pt-1 border-t border-slate-100">
              <button
                type="button"
                className="text-xs font-medium text-marca-vermelho hover:underline"
                onClick={() => {
                  setAberto(false)
                  onRegistrar?.(denteAberto)
                }}
              >
                Registrar neste dente
              </button>
              <span className="text-slate-200">|</span>
              <button
                type="button"
                className="text-xs font-medium text-marca-vermelho hover:underline"
                onClick={() => {
                  setAberto(false)
                  onPlanejar?.(denteAberto)
                }}
              >
                Planejar procedimento neste dente
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

// helper local (evita import circular com a lib)
function estadoDe(eventos: EventoDente[]): EstadoDente {
  if (!eventos || eventos.length === 0) return 'saudavel'
  const temPendente = eventos.some((e) => e.status === 'pendente')
  const temConcluido = eventos.some((e) => e.status === 'concluido')
  if (temPendente && temConcluido) return 'em_tratamento'
  if (temPendente) return 'pendente'
  return 'concluido'
}
