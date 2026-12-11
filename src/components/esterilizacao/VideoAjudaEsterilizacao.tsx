/**
 * Vídeo de ajuda da Esterilização — botão "Como usar" + diálogo com o player
 * e ATALHOS DE TEMPO (chips que pulam direto para o trecho).
 *
 * POR QUE EXISTE
 * --------------
 * O módulo de esterilização tem tour guiado (o "?" no canto), mas o dono
 * gravou um vídeo curto (85 s, sem áudio, com o texto na tela) mostrando o
 * passo a passo. O vídeo serve para quem prefere assistir, e para treinar
 * gente nova sem depender de alguém explicando.
 *
 * O vídeo é longo para quem só quer matar uma dúvida: por isso os atalhos.
 * Quem quer saber "como registro uma carga" não precisa ver os 85 s.
 *
 * REGRAS (combinadas no pedido)
 * -----------------------------
 * - O botão aparece para TODOS os perfis, inclusive `leitura`: é ajuda, não
 *   é registro — quem só consulta também precisa aprender a usar a tela.
 * - Nada de autoplay: o vídeo é mudo, mas abrir tocando sozinho é ruim.
 * - `preload="metadata"`: quem só abre a tela não baixa o vídeo; o arquivo só
 *   desce quando a pessoa abre o diálogo e dá play.
 * - Se o arquivo não carregar, mostra uma mensagem e o link direto — nunca um
 *   player quebrado (quadrado preto sem controle). Sem player, sem atalhos.
 * - Este botão é SEPARADO do tour: o "?" do tour continua onde está.
 * - Atalho: clicar faz `video.currentTime = N` e `video.play()`. O atalho do
 *   trecho em que o vídeo está fica destacado enquanto ele roda ali.
 * - Em 393 px os atalhos viram lista que quebra linha — nunca rolagem
 *   horizontal (a tela da clínica é usada no celular).
 */
import React, { useCallback, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Video, Play, AlertTriangle, ExternalLink } from 'lucide-react'

/** Caminho do vídeo dentro de public/ (o Vite copia public/ para a raiz do build). */
export const VIDEO_AJUDA_ESTERILIZACAO = '/video/esterilizacao.mp4'

export interface TrechoVideo {
  /** Segundo do vídeo onde o trecho começa (`video.currentTime = segundos`). */
  segundos: number
  /** Rótulo do atalho. */
  rotulo: string
}

/**
 * ATALHOS DE TEMPO DO VÍDEO DE ESTERILIZAÇÃO
 * ==========================================
 * ORIGEM: tempos conferidos quadro a quadro pelo dono no arquivo real
 *         `public/video/esterilizacao.mp4` — versão **v2, 480p, 85,5 s**.
 *         Chegaram em 11/12/2026 junto com o pedido dos atalhos.
 *
 * ⚠ SE O VÍDEO FOR TROCADO, ESTES TEMPOS DESALINHAM.
 *   O vídeo novo tem de ser regravado nos mesmos cortes, ou este array tem de
 *   ser refeito. É o ÚNICO lugar do app onde os tempos vivem: mudar aqui
 *   muda os botões, o destaque e nada mais. Não espalhar tempo solto no JSX.
 *
 * A ordem importa: o destaque do trecho ativo é o ÚLTIMO item cujo `segundos`
 * já passou. Antes do primeiro (0:00–0:02) nenhum fica destacado.
 */
export const TEMPOS_VIDEO_ESTERILIZACAO: TrechoVideo[] = [
  { segundos: 2, rotulo: 'Por que registrar' },
  { segundos: 15, rotulo: 'O módulo em 3 abas' },
  { segundos: 33, rotulo: 'Registrar uma carga' },
  { segundos: 47, rotulo: 'A regra da semana' },
  { segundos: 57, rotulo: 'O biológico semanal' },
  { segundos: 68, rotulo: 'Buscar por lote' },
  { segundos: 78, rotulo: 'Resumo' },
]

/** 78 s vira "1:18" — rótulo curto para o leitor de tela e o title do chip. */
export function formatarTempo(segundos: number): string {
  const m = Math.floor(segundos / 60)
  const s = Math.round(segundos % 60)
  return `${m}:${s < 10 ? '0' : ''}${s}`
}

export const VideoAjudaEsterilizacao: React.FC = () => {
  const [aberto, setAberto] = useState(false)
  const [falhou, setFalhou] = useState(false)
  /** Tempo atual do player, para destacar o trecho em que ele está. */
  const [tempo, setTempo] = useState(0)
  const videoRef = useRef<HTMLVideoElement | null>(null)
  /** Atalho clicado antes de o vídeo ter metadados: aplicado ao carregar. */
  const pedidoPendente = useRef<number | null>(null)

  /**
   * Abrir de novo depois de uma falha não pode herdar a falha anterior: o
   * estado é limpo no clique. (Se o arquivo estiver no ar, carrega normal.)
   */
  const abrir = () => {
    setFalhou(false)
    setTempo(0)
    pedidoPendente.current = null
    setAberto(true)
  }

  /**
   * Fechar pausa o vídeo: sem isso a áudio/decodificação continuaria rodando
   * escondido depois de fechar o diálogo.
   */
  const aoMudar = (v: boolean) => {
    if (!v) {
      try {
        videoRef.current?.pause()
      } catch {
        /* player já desmontado */
      }
    }
    setAberto(v)
  }

  /** Trecho ativo = o último atalho cujo segundo já passou. -1 = nenhum. */
  const trechoAtivo = useMemo(() => {
    let ativo = -1
    for (let i = 0; i < TEMPOS_VIDEO_ESTERILIZACAO.length; i++) {
      if (tempo + 0.05 >= TEMPOS_VIDEO_ESTERILIZACAO[i].segundos) ativo = i
    }
    return ativo
  }, [tempo])

  /**
   * Pular para o trecho. Se o vídeo ainda não tem metadados (readyState 0),
   * o pedido fica guardado e é aplicado no `onLoadedMetadata` — senão o
   * primeiro clique perto da abertura do diálogo se perderia em silêncio.
   */
  const irParaTrecho = useCallback((segundos: number) => {
    const v = videoRef.current
    if (!v) return
    if (v.readyState === 0) {
      pedidoPendente.current = segundos
      return
    }
    try {
      v.currentTime = segundos
      setTempo(segundos)
      const p = v.play()
      if (p && typeof p.catch === 'function') p.catch(() => {})
    } catch {
      /* navegador recusou o seek: o player continua utilizável pelos controles */
    }
  }, [])

  const aoCarregarMetadados = (e: React.SyntheticEvent<HTMLVideoElement>) => {
    const pedido = pedidoPendente.current
    if (pedido === null) return
    pedidoPendente.current = null
    irParaTrecho(pedido)
    if (e.currentTarget.readyState === 0) return
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        data-video-ajuda="abrir"
        onClick={abrir}
        className="h-8 shrink-0 gap-1.5 border-slate-300 text-xs text-slate-700 hover:bg-slate-50"
        title="Assistir ao vídeo de como usar a esterilização"
      >
        <Video className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Como usar</span>
        <span className="sm:hidden">Como usar</span>
      </Button>

      <Dialog open={aberto} onOpenChange={aoMudar}>
        <DialogContent
          data-video-ajuda="dialogo"
          className="max-h-[92vh] w-[calc(100vw-1.5rem)] overflow-y-auto p-4 sm:max-w-2xl sm:p-6"
        >
          <DialogHeader>
            <DialogTitle className="pr-8 text-base sm:text-lg">
              Como usar a esterilização
            </DialogTitle>
            <DialogDescription className="text-xs sm:text-sm">
              Vídeo curto, sem áudio, mostrando o registro de carga e o monitoramento da autoclave
              passo a passo.
            </DialogDescription>
          </DialogHeader>

          {falhou ? (
            <div
              data-video-ajuda="erro"
              className="rounded-lg border border-amber-300 bg-amber-50 p-4 text-center"
            >
              <AlertTriangle className="mx-auto mb-2 h-6 w-6 text-amber-600" />
              <p className="text-sm font-medium text-amber-900">
                Não foi possível carregar o vídeo aqui.
              </p>
              <p className="mt-1 text-xs text-amber-800">
                Pode ser a conexão ou o navegador. O arquivo continua disponível no link abaixo.
              </p>
              <a
                href={VIDEO_AJUDA_ESTERILIZACAO}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-marca-vermelho underline underline-offset-2"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Abrir o vídeo diretamente
              </a>
            </div>
          ) : (
            <>
              <div className="w-full overflow-hidden rounded-lg bg-black">
                <video
                  ref={videoRef}
                  data-video-ajuda="player"
                  className="block h-auto max-h-[70vh] w-full"
                  controls
                  playsInline
                  preload="metadata"
                  src={VIDEO_AJUDA_ESTERILIZACAO}
                  onError={() => setFalhou(true)}
                  onLoadedMetadata={aoCarregarMetadados}
                  onTimeUpdate={(e) => setTempo(e.currentTarget.currentTime)}
                  onSeeked={(e) => setTempo(e.currentTarget.currentTime)}
                >
                  Seu navegador não reproduz vídeo. Abra o arquivo em{' '}
                  <a href={VIDEO_AJUDA_ESTERILIZACAO} target="_blank" rel="noopener noreferrer">
                    /video/esterilizacao.mp4
                  </a>
                  .
                </video>
              </div>

              {/* Atalhos de tempo: quebram linha no celular, nunca rolam de lado. */}
              <div data-video-ajuda="atalhos" className="flex flex-col gap-1.5">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                  Ir direto para
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {TEMPOS_VIDEO_ESTERILIZACAO.map((t, i) => {
                    const ativo = i === trechoAtivo
                    return (
                      <button
                        key={t.segundos}
                        type="button"
                        data-video-ajuda="atalho"
                        data-segundos={t.segundos}
                        data-ativo={ativo ? 'true' : 'false'}
                        aria-current={ativo ? 'true' : undefined}
                        aria-label={`Ir para ${formatarTempo(t.segundos)} — ${t.rotulo}`}
                        title={`${formatarTempo(t.segundos)} — ${t.rotulo}`}
                        onClick={() => irParaTrecho(t.segundos)}
                        className={
                          'inline-flex max-w-full items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium leading-tight transition-colors ' +
                          (ativo
                            ? 'border-marca-vermelho bg-marca-vermelho text-white'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50')
                        }
                      >
                        <span
                          className={
                            'shrink-0 tabular-nums ' + (ativo ? 'text-white/80' : 'text-slate-400')
                          }
                        >
                          {formatarTempo(t.segundos)}
                        </span>
                        <span className="truncate">{t.rotulo}</span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </>
          )}

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <a
              data-video-ajuda="link-direto"
              href={VIDEO_AJUDA_ESTERILIZACAO}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 underline-offset-2 hover:text-marca-vermelho hover:underline"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Abrir em tela cheia
            </a>
            <p className="flex items-center gap-1 text-[11px] text-slate-400">
              <Play className="h-3 w-3" />
              Dica: toque no play e depois no ícone de tela cheia do player.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
