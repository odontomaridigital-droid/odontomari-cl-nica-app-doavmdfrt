import React, { useRef, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { HelpCircle } from 'lucide-react'
import { VARIAVEIS_MENSAGEM } from '@/lib/mensagens'

/**
 * Botão de interrogação "?" que abre a lista completa de variáveis de mensagem
 * ({primeiro_nome}, {clinica}, {plano_valor}...) com descrição e exemplo.
 *
 * `aoInserir(tag)` recebe a variável escolhida e é quem decide onde colocá-la
 * — nos dois editores, na posição do cursor do campo de texto.
 */
export const AjudaVariaveis: React.FC<{
  aoInserir: (tag: string) => void
  /** Classes extra para o botão redondo (tamanho, cor de fundo). */
  className?: string
}> = ({ aoInserir, className }) => {
  const [aberto, setAberto] = useState(false)
  // De onde o diálogo veio: ao fechar, o foco volta para o botão "?".
  const botaoRef = useRef<HTMLButtonElement | null>(null)

  return (
    <>
      <Button
        ref={botaoRef}
        type="button"
        variant="outline"
        size="sm"
        aria-label="Ver a lista de variáveis disponíveis"
        title="Ver as variáveis disponíveis e inserir no texto"
        onClick={() => setAberto(true)}
        className={
          className ||
          'h-6 w-6 p-0 rounded-full text-slate-500 border-slate-300 hover:border-sky-400 hover:text-sky-700 shrink-0'
        }
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </Button>

      <Dialog open={aberto} onOpenChange={setAberto}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-sm">Variáveis disponíveis</DialogTitle>
            <DialogDescription className="text-xs">
              Toque em uma variável para inserir no texto, na posição do cursor. Só estas são
              trocadas pelos dados reais — qualquer outra coisa entre chaves aparece literalmente.
            </DialogDescription>
          </DialogHeader>

          <ul className="divide-y divide-slate-100 -mx-1">
            {VARIAVEIS_MENSAGEM.map((v) => (
              <li key={v.tag}>
                <button
                  type="button"
                  onClick={() => {
                    aoInserir(v.tag)
                    setAberto(false)
                  }}
                  className="w-full text-left px-1 py-2 flex items-start gap-2.5 hover:bg-sky-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded-md transition-colors"
                >
                  <code className="text-[11px] font-mono text-sky-800 bg-sky-50 border border-sky-200 rounded px-1.5 py-0.5 shrink-0">
                    {v.tag}
                  </code>
                  <span className="min-w-0">
                    <span className="block text-xs text-slate-800 leading-snug">{v.descricao}</span>
                    <span className="block text-[10px] text-slate-500 mt-0.5">
                      Exemplo: <span className="font-medium">{v.exemplo}</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  )
}
