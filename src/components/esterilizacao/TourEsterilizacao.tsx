/**
 * Tour guiado da tela de Esterilização (RDC Anvisa 1002/2025).
 *
 * POR QUE EXISTE
 * --------------
 * As três coleções de esterilização nasceram com 0 registros: a equipe abre a
 * tela, vê campos e não sabe por onde começar. O tour mostra o caminho na
 * PRÓPRIA tela viva — sem imagem, sem slide: ele acha o elemento por
 * `[data-tour="..."]`, escurece o resto e recorta o elemento.
 *
 * REGRAS (combinadas com o dono)
 * ------------------------------
 * - Abre sozinho só na PRIMEIRA visita (localStorage
 *   `odontomari_tour_esterilizacao_v1`). O "?" fixo no canto reabre sempre.
 * - "Pular" encerra e não volta na próxima abertura da tela.
 * - Conta com papel `leitura` NUNCA abre o diálogo Nova Carga: os passos de
 *   dentro do diálogo não existem para ela.
 * - Elemento ausente = o passo é pulado (nunca aponta para o vazio).
 * - Em 393 px o balão fica sempre dentro da tela e nunca cobre o elemento.
 *
 * IMPLEMENTAÇÃO
 * -------------
 * O recorte é um div posicionado sobre o elemento com
 * `box-shadow: 0 0 0 9999px rgba(...)`: um único elemento escurece tudo em
 * volta, sem precisar de 4 faixas. Um bloqueador transparente logo abaixo
 * impede clique acidental no que está escurecido.
 *
 * O balão é medido com ResizeObserver e só aparece depois de posicionado —
 * senão ele pisca no canto. Nada aqui mexe no DOM por fora do React (ver o
 * histórico de tela branca em src/main.tsx).
 */
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/contexts/AuthContext'

/** Chave da "primeira visita". Trocar o nome da chave = tour abre de novo. */
export const CHAVE_TOUR_ESTERILIZACAO = 'odontomari_tour_esterilizacao_v1'

type AbaEsterilizacao = 'cargas' | 'monitoramento' | 'busca'

interface Passo {
  /** Valor de `data-tour` do elemento que recebe o recorte. */
  alvo: string
  texto: string
  /** Passo que só faz sentido para quem registra (admin/recepção). */
  somenteEquipe?: boolean
  /** O passo acontece dentro do diálogo Nova Carga. */
  dentroDoDialogo?: boolean
  aoEntrar?: () => void
}

interface Caixa {
  top: number
  left: number
  width: number
  height: number
}

interface Posicao {
  top: number
  left: number
  width: number
  maxHeight: number
}

/** Folga do recorte em volta do elemento, em px. */
const FOLGA = 6
/** Distância mínima do balão até a borda da tela. */
const MARGEM = 12
/** Distância entre o recorte e o balão. */
const VAO = 12
const LARGURA_MAX = 340
/** Quanto tempo esperar o elemento aparecer (diálogo abre com animação). */
const ESPERA_MAX_MS = 2200
const INTERVALO_MS = 130

function jaViu(): boolean {
  try {
    return localStorage.getItem(CHAVE_TOUR_ESTERILIZACAO) === '1'
  } catch {
    // Navegador sem localStorage (modo privado antigo): mostra sempre.
    return false
  }
}

function marcarVisto(): void {
  try {
    localStorage.setItem(CHAVE_TOUR_ESTERILIZACAO, '1')
  } catch {
    /* sem persistência: o tour abre de novo na próxima visita */
  }
}

function elementoDoPasso(alvo: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-tour="${alvo}"]`)
}

export const TourEsterilizacao: React.FC<{
  /** A tela já carregou os dados (o tour espera por isso na 1ª visita). */
  pronto: boolean
  abrirNovaCarga: () => void
  fecharNovaCarga: () => void
  irParaAba: (aba: AbaEsterilizacao) => void
  /** Trava o diálogo Nova Carga enquanto um passo acontece dentro dele. */
  aoPrenderDialogo: (preso: boolean) => void
}> = ({ pronto, abrirNovaCarga, fecharNovaCarga, irParaAba, aoPrenderDialogo }) => {
  const { isLeitura } = useAuth()

  const [aberto, setAberto] = useState(false)
  const [indice, setIndice] = useState(0)
  const [caixa, setCaixa] = useState<Caixa | null>(null)
  const [pos, setPos] = useState<Posicao | null>(null)
  const [alturaBalao, setAlturaBalao] = useState(0)

  const balaoRef = useRef<HTMLDivElement | null>(null)
  const autoIniciado = useRef(false)

  /**
   * Callbacks guardados em ref: o efeito dos passos não pode depender da
   * identidade deles, senão cada render do pai reinicia o passo (e o passo 4
   * reabre o diálogo em loop).
   */
  const cbs = useRef({ abrirNovaCarga, fecharNovaCarga, irParaAba, aoPrenderDialogo })
  useEffect(() => {
    cbs.current = { abrirNovaCarga, fecharNovaCarga, irParaAba, aoPrenderDialogo }
  })

  const passos = useMemo<Passo[]>(
    () => [
      {
        alvo: 'aba-cargas',
        texto: "Comece aqui. Cada ciclo da autoclave vira uma 'carga' com um lote próprio.",
        aoEntrar: () => cbs.current.irParaAba('cargas'),
      },
      {
        alvo: 'alerta-biologico',
        texto:
          'Se ela está acesa, falta registrar o indicador biológico da semana. É o primeiro a resolver.',
      },
      {
        alvo: 'nova-carga',
        texto: 'Toque para registrar o ciclo que acabou de rodar.',
        somenteEquipe: true,
      },
      {
        alvo: 'campo-responsavel',
        texto:
          'Quem montou e operou a autoclave. É o nome que a fiscalização pede — e o seu nome protege você.',
        somenteEquipe: true,
        dentroDoDialogo: true,
      },
      {
        alvo: 'campo-pacotes',
        texto: 'Um pacote por linha. Cada linha vira uma etiqueta com lote e validade.',
        somenteEquipe: true,
        dentroDoDialogo: true,
      },
      {
        alvo: 'aba-monitoramento',
        texto:
          'Aqui entra o biológico semanal e o integrador de cada carga. Fita zebrada não conta.',
        aoEntrar: () => cbs.current.irParaAba('monitoramento'),
      },
    ],
    [],
  )

  /** Passos que valem para este perfil (a conta `leitura` não abre o diálogo). */
  const visiveis = useMemo(
    () => passos.filter((p) => !(isLeitura && p.somenteEquipe)),
    [passos, isLeitura],
  )

  const encerrar = useCallback(() => {
    cbs.current.aoPrenderDialogo(false)
    setAberto(false)
    setCaixa(null)
    setPos(null)
    setAlturaBalao(0)
  }, [])

  const iniciar = useCallback(() => {
    marcarVisto()
    setIndice(0)
    setCaixa(null)
    setPos(null)
    setAberto(true)
  }, [])

  // ---------- primeira visita ----------
  useEffect(() => {
    if (!pronto || autoIniciado.current) return
    autoIniciado.current = true
    if (jaViu()) return
    const t = window.setTimeout(iniciar, 350)
    return () => window.clearTimeout(t)
  }, [pronto, iniciar])

  // ---------- entrar no passo: ações e localização do elemento ----------
  useEffect(() => {
    if (!aberto) return
    const passo = visiveis[indice]
    if (!passo) return

    // Quem abre e fecha o diálogo é o tour, não o usuário.
    if (passo.dentroDoDialogo) cbs.current.abrirNovaCarga()
    else cbs.current.fecharNovaCarga()
    passo.aoEntrar?.()

    let vivo = true
    let timer: number | undefined
    let tentativas = 0

    const procurar = () => {
      if (!vivo) return
      const el = elementoDoPasso(passo.alvo)
      if (!el) {
        // Elemento pode estar aparecendo (diálogo abrindo) — espera.
        if (tentativas++ * INTERVALO_MS < ESPERA_MAX_MS) {
          timer = window.setTimeout(procurar, INTERVALO_MS)
          return
        }
        // Ausente de verdade: pula o passo (nunca aponta para o vazio).
        if (indice + 1 < visiveis.length) setIndice(indice + 1)
        else encerrar()
        return
      }
      el.scrollIntoView({ block: 'center', inline: 'nearest' })
      // Um tique para o scroll assentar antes de medir.
      timer = window.setTimeout(() => {
        if (!vivo) return
        const r = el.getBoundingClientRect()
        setCaixa({
          top: r.top - FOLGA,
          left: r.left - FOLGA,
          width: r.width + FOLGA * 2,
          height: r.height + FOLGA * 2,
        })
      }, 80)
    }

    procurar()
    return () => {
      vivo = false
      if (timer) window.clearTimeout(timer)
    }
  }, [aberto, indice, visiveis, encerrar])

  // ---------- acompanhar rolagem e mudança de tamanho ----------
  useEffect(() => {
    if (!aberto) return
    const passo = visiveis[indice]
    if (!passo) return

    const remedir = () => {
      const el = elementoDoPasso(passo.alvo)
      if (!el) return
      const r = el.getBoundingClientRect()
      setCaixa({
        top: r.top - FOLGA,
        left: r.left - FOLGA,
        width: r.width + FOLGA * 2,
        height: r.height + FOLGA * 2,
      })
    }
    window.addEventListener('resize', remedir)
    window.addEventListener('scroll', remedir, true)
    return () => {
      window.removeEventListener('resize', remedir)
      window.removeEventListener('scroll', remedir, true)
    }
  }, [aberto, indice, visiveis])

  // ---------- medir o balão (a altura muda a posição) ----------
  useEffect(() => {
    const el = balaoRef.current
    if (!aberto || !el) return
    const medir = () => {
      const h = el.getBoundingClientRect().height
      setAlturaBalao((atual) => (Math.abs(atual - h) > 0.5 ? h : atual))
    }
    medir()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    return () => ro.disconnect()
  }, [aberto, indice])

  /**
   * Posição do balão: abaixo do elemento se couber; senão acima; se não
   * couber em nenhum dos dois, no lado com mais espaço — sempre dentro da
   * tela e sempre fora do retângulo do elemento quando há espaço.
   */
  useLayoutEffect(() => {
    if (!caixa) {
      setPos(null)
      return
    }
    const vw = window.innerWidth
    const vh = window.innerHeight
    const largura = Math.max(240, Math.min(LARGURA_MAX, vw - MARGEM * 2))
    const altura = alturaBalao > 0 ? alturaBalao : 170

    const abaixo = caixa.top + caixa.height + VAO
    const acima = caixa.top - VAO - altura
    let top: number
    if (abaixo + altura <= vh - MARGEM) {
      top = abaixo
    } else if (acima >= MARGEM) {
      top = acima
    } else {
      const espacoAbaixo = vh - (caixa.top + caixa.height) - MARGEM
      const espacoAcima = caixa.top - MARGEM
      top = espacoAbaixo >= espacoAcima ? Math.max(MARGEM, vh - MARGEM - altura) : MARGEM
    }

    const desejado = caixa.left + caixa.width / 2 - largura / 2
    const esquerda = Math.min(Math.max(MARGEM, desejado), Math.max(MARGEM, vw - MARGEM - largura))

    setPos({
      top: Math.round(top),
      left: Math.round(esquerda),
      width: Math.round(largura),
      maxHeight: Math.max(160, vh - MARGEM * 2),
    })
  }, [caixa, alturaBalao])

  // ---------- travar o diálogo enquanto o passo está dentro dele ----------
  const dentroDoDialogo = Boolean(aberto && visiveis[indice]?.dentroDoDialogo)
  useEffect(() => {
    cbs.current.aoPrenderDialogo(dentroDoDialogo)
  }, [dentroDoDialogo])

  // ---------- navegação ----------
  const avancar = useCallback(() => {
    if (indice + 1 >= visiveis.length) {
      encerrar()
      return
    }
    setIndice((i) => i + 1)
  }, [indice, visiveis.length, encerrar])

  const voltar = useCallback(() => {
    setIndice((i) => Math.max(0, i - 1))
  }, [])

  const pular = useCallback(() => {
    // Sair no meio do diálogo não deixa a janela aberta pela metade.
    if (visiveis[indice]?.dentroDoDialogo) cbs.current.fecharNovaCarga()
    encerrar()
  }, [indice, visiveis, encerrar])

  // Esc encerra (o diálogo está travado para Esc durante o passo).
  useEffect(() => {
    if (!aberto) return
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') pular()
    }
    window.addEventListener('keydown', aoTeclar)
    return () => window.removeEventListener('keydown', aoTeclar)
  }, [aberto, pular])

  const passo = visiveis[indice]
  const ultimo = indice + 1 >= visiveis.length

  const conteudo = (
    <>
      {aberto && caixa && (
        <>
          {/* bloqueia clique no que está escurecido */}
          <div
            className="fixed inset-0 z-[90]"
            style={{ pointerEvents: 'auto', backgroundColor: 'transparent' }}
            aria-hidden="true"
          />
          {/* recorte iluminado: um div com sombra gigante escurece todo o resto */}
          <div
            className="fixed z-[91] pointer-events-none rounded-xl ring-2 ring-white/90"
            style={{
              top: caixa.top,
              left: caixa.left,
              width: caixa.width,
              height: caixa.height,
              boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.74)',
            }}
            aria-hidden="true"
          />
        </>
      )}

      {aberto && passo && (
        <div
          ref={balaoRef}
          role="dialog"
          aria-modal="true"
          aria-label="Passo a passo da esterilização"
          data-tour-balao="1"
          className="fixed z-[92] overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-2xl"
          style={{
            top: pos ? pos.top : -9999,
            left: pos ? pos.left : -9999,
            width: pos ? pos.width : LARGURA_MAX,
            maxHeight: pos?.maxHeight,
            visibility: pos ? 'visible' : 'hidden',
            pointerEvents: 'auto',
          }}
        >
          <div className="flex items-start justify-between gap-2 px-3.5 pt-2.5">
            <span className="text-[10px] font-bold uppercase tracking-wide text-marca-vermelho">
              Passo {indice + 1} de {visiveis.length}
            </span>
            <button
              type="button"
              onClick={pular}
              aria-label="Fechar o passo a passo"
              className="-mr-1.5 -mt-1 rounded p-1 text-slate-400 transition-colors hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="px-3.5 pt-1 text-[13px] leading-snug text-slate-800">{passo.texto}</p>

          <div className="flex items-center gap-2 px-3.5 py-2.5">
            {indice > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 px-2.5 text-[11px]"
                onClick={voltar}
              >
                Voltar
              </Button>
            )}
            <span className="flex-1" />
            {!ultimo && (
              <button
                type="button"
                onClick={pular}
                className="text-[11px] font-medium text-slate-500 underline-offset-2 hover:text-slate-700 hover:underline"
              >
                Pular
              </button>
            )}
            <Button
              type="button"
              size="sm"
              className="h-8 px-3 text-[11px] bg-marca-vermelho text-white hover:bg-marca-vermelho-escuro"
              onClick={avancar}
            >
              {ultimo ? 'Pronto' : 'Avançar'}
            </Button>
          </div>
        </div>
      )}

      {/* "?" fixo: reabre o passo a passo sempre que a equipe quiser */}
      {!aberto && (
        <button
          type="button"
          onClick={iniciar}
          aria-label="Ver o passo a passo da esterilização"
          title="Ver o passo a passo"
          className="fixed bottom-20 right-3 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-white/40 bg-marca-vermelho text-lg font-bold leading-none text-white shadow-lg transition-transform hover:scale-105 md:bottom-6 md:right-6"
        >
          ?
        </button>
      )}
    </>
  )

  if (typeof document === 'undefined') return null
  return createPortal(conteudo, document.body)
}
