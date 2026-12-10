import React, { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Upload, X, Info } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Upload da imagem do punho assinado da dentista (migração 0090).
 *
 * JPG/PNG com fundo branco — é esta imagem que o PDF da receita cola no lugar
 * da linha de assinatura. Sem assinatura cadastrada, o pedido (e a receita)
 * sai com a linha em branco, e a tela diz isso.
 */

interface CampoAssinaturaUsuarioProps {
  /** Nome do arquivo já salvo no registro do usuário (ex.: "assinatura_x9c2.png") */
  assinaturaAtual?: string
  /** URL pronta para exibir a prévia da assinatura salva ('' quando não há) */
  urlPrevia?: string
  nomeUsuario: string
  /** Chamado com o arquivo escolhido; o pai decide quando enviar ao servidor */
  onEscolher: (arquivo: File) => void
  /** Chamado quando a usuária quer remover a assinatura atual */
  onRemover?: () => void
  /** Upload em andamento */
  enviando?: boolean
  className?: string
}

export const CampoAssinaturaUsuario: React.FC<CampoAssinaturaUsuarioProps> = ({
  assinaturaAtual,
  urlPrevia,
  nomeUsuario,
  onEscolher,
  onRemover,
  enviando,
  className,
}) => {
  const inputRef = useRef<HTMLInputElement>(null)
  const [erroTipo, setErroTipo] = useState('')

  const escolher = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErroTipo('')
    const arquivo = e.target.files?.[0]
    e.target.value = ''
    if (!arquivo) return
    const ok = ['image/jpeg', 'image/png', 'image/webp'].includes(arquivo.type)
    if (!ok) {
      setErroTipo('Use uma imagem JPG ou PNG.')
      return
    }
    onEscolher(arquivo)
  }

  const temPrevia = Boolean(urlPrevia)

  return (
    <div className={cn('space-y-2', className)}>
      <Label className="text-xs" htmlFor="arquivo-assinatura-dentista">
        Assinatura (punho assinado)
      </Label>
      <input
        ref={inputRef}
        id="arquivo-assinatura-dentista"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={escolher}
        autoComplete="off"
      />

      <div className="flex items-start gap-4 flex-wrap">
        {/* prévia */}
        <div
          className={cn(
            'w-40 h-16 rounded-lg border border-slate-200 bg-white flex items-center justify-center overflow-hidden shrink-0',
            !temPrevia && 'border-dashed border-slate-300',
          )}
        >
          {temPrevia ? (
            <img
              src={urlPrevia as string}
              alt={`Assinatura de ${nomeUsuario}`}
              className="max-h-14 max-w-full object-contain"
              width={160}
              height={56}
            />
          ) : (
            <span className="text-[11px] text-slate-400">Sem assinatura</span>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 text-xs"
              disabled={enviando}
              onClick={() => inputRef.current?.click()}
            >
              <Upload className="w-3.5 h-3.5 mr-1.5" aria-hidden="true" />
              {temPrevia ? 'Trocar imagem' : 'Enviar imagem'}
            </Button>
            {temPrevia && onRemover && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 text-xs text-slate-500 hover:text-red-600"
                disabled={enviando}
                onClick={onRemover}
              >
                <X className="w-3.5 h-3.5 mr-1" aria-hidden="true" />
                Remover
              </Button>
            )}
          </div>
          <p className="text-[11px] text-slate-500">
            JPG ou PNG, com fundo branco. Assinada de caneta em papel branco e fotografada/escaneada
            também serve.
          </p>
        </div>
      </div>

      {erroTipo && (
        <p className="text-[11px] text-red-600" role="alert">
          {erroTipo}
        </p>
      )}

      <Alert className="bg-amber-50 border-amber-200 py-2">
        <Info className="h-4 w-4 text-amber-700" />
        <AlertDescription className="text-[11px] text-amber-900">
          Sem a assinatura cadastrada, o pedido sai com a linha em branco.
        </AlertDescription>
      </Alert>

      {/* estado do arquivo salvo, para acessibilidade/leitor de tela */}
      <p className="sr-only">
        {assinaturaAtual
          ? 'Há uma assinatura cadastrada para este usuário.'
          : 'Nenhuma assinatura cadastrada ainda.'}
      </p>
    </div>
  )
}
