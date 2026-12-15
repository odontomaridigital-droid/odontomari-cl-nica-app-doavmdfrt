/* Botão "Instalar aplicativo" do PWA Odontomari.

   Comportamento:
   - Chrome/Android/desktop: aparece quando o beforeinstallprompt chega
     (lib/pwaInstalacao.ts captura desde o carregamento) e o app não está
     instalado. O toque abre o prompt nativo do Chrome.
   - Instalado (standalone ou appinstalled): o botão some.
   - iOS (sem prompt programático): o toque abre um mini-guia
     "Compartilhar → Adicionar à Tela de Início".

   Padrão visual: mesmo do botão de ação do cabeçalho — vermelho com texto
   branco (bg-marca-vermelho). Opcionalmente abre um Dialog (usado no menu
   mobile do Layout, onde não cabe um botão vermelho). */
import { useEffect, useState } from 'react'
import { Download, Share, PlusSquare, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { dispararInstalacao, ehIos, observarInstalacao } from '@/lib/pwaInstalacao'
import { useToast } from '@/hooks/use-toast'

interface BotaoInstalarAppProps {
  /** Classes extras para o gatilho (ex.: largura cheia no menu mobile). */
  className?: string
  /** Em vez do prompt direto, abre o mini-guia/diálogo do botão. */
  abrirDialogo?: boolean
}

export function BotaoInstalarApp({ className, abrirDialogo = false }: BotaoInstalarAppProps) {
  const [estado, setEstado] = useState({ podeInstalar: false, instalado: false })
  const [guiaAberto, setGuiaAberto] = useState(false)
  const { toast } = useToast()

  useEffect(() => observarInstalacao(setEstado), [])

  // Já instalado, ou o navegador ainda não disse que dá para instalar: nada.
  if (estado.instalado || (!estado.podeInstalar && !ehIos())) return null

  const clicar = async () => {
    if (abrirDialogo || ehIos()) {
      setGuiaAberto(true)
      return
    }
    const resultado = await dispararInstalacao()
    if (resultado === 'aceito') {
      toast({ title: 'Aplicativo instalado!', description: 'Até logo na tela de início.' })
    } else if (resultado === 'erro') {
      toast({
        title: 'Não foi possível abrir a instalação agora',
        description: 'Tente novamente em instantes ou pelo menu do navegador.',
      })
    }
  }

  return (
    <>
      <Button
        onClick={clicar}
        title="Instalar o aplicativo da clínica neste aparelho"
        className={
          className ??
          'bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white text-xs sm:text-sm h-9'
        }
      >
        <Download className="w-4 h-4 mr-1.5" aria-hidden="true" />
        Instalar aplicativo
      </Button>

      {/* Mini-guia iOS (e diálogo opcional em outros lugares): as etapas mudam
          conforme a plataforma, porque no iOS o passo é outro. */}
      <Dialog open={guiaAberto} onOpenChange={setGuiaAberto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Download className="w-5 h-5 text-marca-vermelho" aria-hidden="true" />
              Instalar o aplicativo
            </DialogTitle>
            <DialogDescription>
              {ehIos()
                ? 'No iPhone/iPad, o navegador não abre janela de instalação — siga os passos abaixo (leva menos de um minuto).'
                : 'Instale o Odontomari na tela de início deste aparelho para abrir como um aplicativo.'}
            </DialogDescription>
          </DialogHeader>

          {ehIos() ? (
            <ol className="space-y-3 text-sm text-slate-700">
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex w-6 h-6 shrink-0 items-center justify-center rounded-full bg-marca-vermelho text-white text-xs font-semibold">
                  1
                </span>
                <span>
                  Toque no ícone{' '}
                  <Share
                    className="inline w-5 h-5 -mt-0.5 text-marca-vermelho"
                    aria-label="Compartilhar"
                  />{' '}
                  (Compartilhar) na barra de baixo do Safari.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex w-6 h-6 shrink-0 items-center justify-center rounded-full bg-marca-vermelho text-white text-xs font-semibold">
                  2
                </span>
                <span>
                  Escolha{' '}
                  <PlusSquare
                    className="inline w-5 h-5 -mt-0.5 text-marca-vermelho"
                    aria-label="Adicionar à Tela de Início"
                  />{' '}
                  <strong>Adicionar à Tela de Início</strong>.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="mt-0.5 flex w-6 h-6 shrink-0 items-center justify-center rounded-full bg-marca-vermelho text-white text-xs font-semibold">
                  3
                </span>
                <span>Confirme em “Adicionar”. O app aparece na tela de início.</span>
              </li>
            </ol>
          ) : (
            <p className="text-sm text-slate-700">
              Toque novamente no botão vermelho para o navegador abrir a janela de instalação.
            </p>
          )}

          <Button
            variant="outline"
            onClick={() => setGuiaAberto(false)}
            className="w-full sm:w-auto"
          >
            <X className="w-4 h-4 mr-1.5" aria-hidden="true" />
            Fechar
          </Button>
        </DialogContent>
      </Dialog>
    </>
  )
}
