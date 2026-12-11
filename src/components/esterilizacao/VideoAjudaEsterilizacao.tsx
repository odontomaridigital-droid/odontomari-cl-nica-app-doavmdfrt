/**
 * Vídeo de ajuda da Esterilização — botão "Como usar" + diálogo com o player.
 *
 * POR QUE EXISTE
 * --------------
 * O módulo de esterilização tem tour guiado (o "?" no canto), mas o dono
 * gravou um vídeo curto (85 s, sem áudio, com o texto na tela) mostrando o
 * passo a passo. O vídeo serve para quem prefere assistir, e para treinar
 * gente nova sem depender de alguém explicando.
 *
 * REGRAS (combinadas no pedido)
 * -----------------------------
 * - O botão aparece para TODOS os perfis, inclusive `leitura`: é ajuda, não
 *   é registro — quem só consulta também precisa aprender a usar a tela.
 * - Nada de autoplay: o vídeo é mudo, mas abrir tocando sozinho é ruim.
 * - `preload="metadata"`: quem só abre a tela não baixa 1,4 MB; o arquivo só
 *   desce quando a pessoa abre o diálogo e dá play.
 * - Se o arquivo não carregar, mostra uma mensagem e o link direto — nunca um
 *   player quebrado (quadrado preto sem controle).
 * - Este botão é SEPARADO do tour: o "?" do tour continua onde está.
 */
import React, { useRef, useState } from 'react'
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

export const VideoAjudaEsterilizacao: React.FC = () => {
  const [aberto, setAberto] = useState(false)
  const [falhou, setFalhou] = useState(false)
  const videoRef = useRef<HTMLVideoElement | null>(null)

  /**
   * Abrir de novo depois de uma falha não pode herdar a falha anterior: o
   * estado é limpo no clique. (Se o arquivo estiver no ar, carrega normal.)
   */
  const abrir = () => {
    setFalhou(false)
    setAberto(true)
  }

  /**
   * Fechar pausa o vídeo: sem isso o áudio/decodificação continuaria rodando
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
              >
                Seu navegador não reproduz vídeo. Abra o arquivo em{' '}
                <a href={VIDEO_AJUDA_ESTERILIZACAO} target="_blank" rel="noopener noreferrer">
                  /video/esterilizacao.mp4
                </a>
                .
              </video>
            </div>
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
