/**
 * Tour guiado genérico — mostra o caminho na PRÓPRIA tela viva.
 *
 * POR QUE EXISTE
 * --------------
 * Nasceu do tour da Esterilização: a equipe abria a tela, via campos e não
 * sabia por onde começar. Em vez de uma imagem ou de um vídeo, o tour acha o
 * elemento por `[data-tour="..."]` na tela real, escurece o resto e recorta o
 * elemento — então ele continua certo quando a tela muda de tamanho.
 *
 * Este arquivo é o componente ÚNICO usado por todas as telas. Cada tela passa
 * a sua lista de passos; nada é copiado de tela em tela.
 *
 * REGRAS (combinadas com o dono)
 * ------------------------------
 * - Abre sozinho só na PRIMEIRA visita DE CADA USUÁRIO: a marca "já vi" vive
 *   no PocketBase (coleção preferencias_tour, por usuário + tela — ver
 *   src/services/tours.ts), com o localStorage do dispositivo como cache de
 *   primeira leitura. Usuários diferentes no mesmo computador têm marcas
 *   independentes. O "?" fixo no canto reabre sempre (e NUNCA altera a marca).
 * - A marca é gravada QUANDO O TOUR ABRE sozinho (não quando fecha): sair da
 *   tela com o tour aberto (Voltar/F5/fechar aba) não perde a marca — este era
 *   o bug do tour que repetia a cada entrada de tela.
 * - Concluir OU fechar o passo a passo mantém a marca (idempotente).
 * - "Pular" encerra e não volta na próxima abertura da tela.
 * - O interruptor "Tours de ajuda" (Configurações, por usuário) desligado:
 *   nenhuma tour abre sozinha em tela nenhuma — só pelo "?" da tela.
 * - Conta com papel `leitura` NUNCA vê os passos marcados `somenteEquipe`
 *   (os de dentro de um diálogo de escrita também são marcados assim).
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
import { marcarTourVista, tourJaVista, toursHabilitadas } from '@/services/tours'

export interface PassoTour {
  /** Valor de `data-tour` do elemento que recebe o recorte. */
  alvo: string
  texto: string
  /** Passo que só faz sentido para quem registra (admin/recepção). */
  somenteEquipe?: boolean
  /** O passo acontece dentro de um diálogo que o tour abre e fecha. */
  dentroDoDialogo?: boolean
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

export function chaveTour(tela: string): string {
  return `odontomari_tour_${tela}_v1`
}

/**
 * Elemento do passo — o primeiro que está DE FATO na tela.
 *
 * Uma mesma tela pode renderizar o mesmo alvo duas vezes: no celular a lista
 * vira um painel sobreposto e a coluna do desktop continua no DOM, só
 * escondida (`hidden lg:block`). Pegar o primeiro do DOM apontaria para um
 * elemento de tamanho zero — por isso aqui vale o primeiro com área visível.
 */
function elementoDoPasso(alvo: string): HTMLElement | null {
  const todos = document.querySelectorAll<HTMLElement>(`[data-tour="${alvo}"]`)
  for (const el of Array.from(todos)) {
    const r = el.getBoundingClientRect()
    if (r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden') return el
  }
  return null
}

export interface DialogoDoTour {
  /**
   * Recebe o passo que está entrando: uma tela pode ter mais de um painel
   * (um diálogo e um painel do celular), e quem sabe qual abrir é a tela.
   */
  abrir: (passo?: PassoTour) => void
  fechar: (passo?: PassoTour) => void
  /**
   * Trava o diálogo (Radix) enquanto o passo acontece dentro dele: sem isso o
   * clique no "Avançar", que vive fora do DialogContent, FECHA o diálogo.
   */
  prender?: (preso: boolean) => void
}

export const TourGuiado: React.FC<{
  /** Identificador da tela: entra na marca por usuário. Ex.: 'agenda'. */
  tela: string
  /** Nome que aparece no aria-label, ex.: "da agenda". */
  rotulo: string
  passos: PassoTour[]
  /** A tela já carregou os dados (o tour espera por isso na 1ª visita). */
  pronto?: boolean
  /** Ação ao entrar num passo (trocar de aba, rolar até uma seção...). */
  aoEntrarNoPasso?: (indice: number, passo: PassoTour) => void
  /** Só para telas cujos passos entram num diálogo. */
  dialogo?: DialogoDoTour
}> = ({ tela, rotulo, passos, pronto = true, aoEntrarNoPasso, dialogo }) => {
  const { isLeitura, user } = useAuth()

  const [aberto, setAberto] = useState(false)
  const [indice, setIndice] = useState(0)
  const [caixa, setCaixa] = useState<Caixa | null>(null)
  const [pos, setPos] = useState<Posicao | null>(null)
  const [alturaBalao, setAlturaBalao] = useState(0)
  /** Tour já vista por ESTE usuário (resposta do servidor/cache). */
  const [jaViu, setJaViu] = useState<boolean | null>(null)
  /** Interruptor "Tours de ajuda" (Configurações): null = consultando. */
  const [toursLigadas, setToursLigadas] = useState<boolean | null>(null)

  const balaoRef = useRef<HTMLDivElement | null>(null)
  const autoIniciado = useRef(false)
  /** A gravação da marca já disparou nesta montagem (idempotência local). */
  const marcouVisto = useRef(false)

  /**
   * Callbacks guardados em ref: o efeito dos passos não pode depender da
   * identidade deles, senão cada render do pai reinicia o passo (e um passo
   * que abre diálogo o reabre em loop).
   */
  const cbs = useRef({ aoEntrarNoPasso, dialogo })
  useEffect(() => {
    cbs.current = { aoEntrarNoPasso, dialogo }
  })

  /** Passos que valem para este perfil (a conta `leitura` não vê os de equipe). */
  const visiveis = useMemo(
    () => passos.filter((p) => !(isLeitura && p.somenteEquipe)),
    [passos, isLeitura],
  )

  const encerrar = useCallback(() => {
    cbs.current.dialogo?.prender?.(false)
    setAberto(false)
    setCaixa(null)
    setPos(null)
    setAlturaBalao(0)
    // A marca "já vi" já foi gravada na ABERTURA automática (autoIniciado).
    // Aqui em encerrar() ela NÃO é regravada: fechar pelo "?", concluir ou
    // pular não muda o estado de "vista" — que só avança, nunca recua.
  }, [])

  const iniciar = useCallback(() => {
    setIndice(0)
    setCaixa(null)
    setPos(null)
    setAberto(true)
  }, [])

  // ---------- primeira visita de cada usuário ----------
  // A marca "já vi" e o interruptor "Tours de ajuda" são consultados UMA vez
  // na montagem, por usuário + tela (servidor com cache local de leitura —
  // ver src/services/tours.ts).
  //
  // O agendamento NÃO mora no efeito de consulta: no React StrictMode (build
  // de desenvolvimento) cada efeito monta, desmonta e monta de novo. Marcar
  // "já abri" ANTES de abrir, e cancelar o timer na limpeza, deixava telas
  // como o Prontuário sem tour: ali o componente só monta DEPOIS do
  // carregamento, e o ciclo duplo do StrictMode pegava justo essa montagem.
  // Por isso a trava (autoIniciado) é marcada só quando o tour ABRE de fato,
  // e o efeito que não abriu continua valendo para a passada seguinte.
  useEffect(() => {
    let vivo = true
    setJaViu(null)
    setToursLigadas(null)
    if (user) {
      void tourJaVista(user.id, tela)
        .then((vista) => {
          if (vivo) setJaViu(vista)
        })
        .catch(() => {
          if (vivo) setJaViu(false)
        })
      void toursHabilitadas(user.id)
        .then((ligadas) => {
          if (vivo) setToursLigadas(ligadas)
        })
        .catch(() => {
          if (vivo) setToursLigadas(true) // padrão do interruptor: LIGADO
        })
    }
    return () => {
      vivo = false
    }
  }, [user, tela])

  useEffect(() => {
    if (!pronto || autoIniciado.current) return
    if (toursLigadas !== true) return // null = consultando; false = desligado
    if (jaViu !== false) return // null = consultando; true = já viu
    const t = window.setTimeout(() => {
      if (autoIniciado.current) return
      autoIniciado.current = true
      // Marca como visto NO MOMENTO EM QUE O TOUR ABRE sozinho — não só ao
      // fechar. Sair da tela com o tour aberto (Voltar, F5, fechar aba)
      // desmonta o componente sem passar por encerrar(), e era exatamente
      // esse caminho que fazia a tour voltar a toda entrada na tela.
      if (user && !marcouVisto.current) {
        marcouVisto.current = true
        setJaViu(true)
        void marcarTourVista(user.id, tela)
      }
      iniciar()
    }, 350)
    return () => window.clearTimeout(t)
  }, [pronto, jaViu, toursLigadas, iniciar, tela, user])
  // ---------- entrar no passo: ações e localização do elemento ----------
  useEffect(() => {
    if (!aberto) return
    const passo = visiveis[indice]
    if (!passo) return

    // Quem abre e fecha o painel é o tour, não o usuário.
    if (passo.dentroDoDialogo) cbs.current.dialogo?.abrir(passo)
    else cbs.current.dialogo?.fechar(passo)
    cbs.current.aoEntrarNoPasso?.(indice, passo)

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

  // ---------- acompanhar o alvo enquanto o passo está aberto ----------
  //
  // Não basta medir uma vez: o elemento se mexe depois da primeira medição —
  // um painel que abre deslizando (o da lista no celular) leva ~500 ms para
  // assentar, e uma medição única deixava o recorte 100 px abaixo. Também não
  // basta escutar scroll/resize: a animação não dispara nenhum dos dois.
  // Por isso o alvo é remedido a cada quadro enquanto o passo está na tela,
  // e só quando o retângulo muda de verdade (senão o estado do React seria
  // atualizado 60 vezes por segundo à toa).
  const caixaRef = useRef<Caixa | null>(null)
  useEffect(() => {
    if (!aberto) return
    const passo = visiveis[indice]
    if (!passo) return

    let vivo = true
    let quadro = 0

    const laco = () => {
      if (!vivo) return
      const el = elementoDoPasso(passo.alvo)
      if (el) {
        const r = el.getBoundingClientRect()
        const nova: Caixa = {
          top: r.top - FOLGA,
          left: r.left - FOLGA,
          width: r.width + FOLGA * 2,
          height: r.height + FOLGA * 2,
        }
        const atual = caixaRef.current
        const mudou =
          !atual ||
          Math.abs(atual.top - nova.top) > 0.5 ||
          Math.abs(atual.left - nova.left) > 0.5 ||
          Math.abs(atual.width - nova.width) > 0.5 ||
          Math.abs(atual.height - nova.height) > 0.5
        if (mudou) {
          caixaRef.current = nova
          setCaixa(nova)
        }
      }
      quadro = window.requestAnimationFrame(laco)
    }
    quadro = window.requestAnimationFrame(laco)

    return () => {
      vivo = false
      window.cancelAnimationFrame(quadro)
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
    cbs.current.dialogo?.prender?.(dentroDoDialogo)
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
    if (visiveis[indice]?.dentroDoDialogo) cbs.current.dialogo?.fechar(visiveis[indice])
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
          aria-label={`Passo a passo ${rotulo}`}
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
      {!aberto && visiveis.length > 0 && (
        <button
          type="button"
          onClick={iniciar}
          aria-label={`Ver o passo a passo ${rotulo}`}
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
