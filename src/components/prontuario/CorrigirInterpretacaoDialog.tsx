import React, { useEffect, useState } from 'react'
import { Loader2, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { criarCorrecao } from '@/services/correcoesIA'

interface CorrigirInterpretacaoDialogProps {
  aberto: boolean
  onFechar: () => void
  /** Texto transcrito do ditado (o que foi dito), já limpo de espaços. */
  textoDito: string
  /** Interpretação errada que a IA devolveu (opcional, para contexto). */
  interpretacaoIA?: string
}

/**
 * "Corrigir interpretação" — registrado no fluxo do ditador de voz.
 * A dentista diz o que falou e o que deveria ser entendido; o par entra na
 * coleção correcoes_ia e passa a valer no próximo ditado (via hook de IA).
 */
export const CorrigirInterpretacaoDialog: React.FC<CorrigirInterpretacaoDialogProps> = ({
  aberto,
  onFechar,
  textoDito,
  interpretacaoIA = '',
}) => {
  const { user } = useAuth()
  const { toast } = useToast()

  const [dito, setDito] = useState(textoDito)
  const [correto, setCorreto] = useState('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (aberto) {
      setDito(textoDito)
      setCorreto('')
    }
  }, [aberto, textoDito])

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!dito.trim() || !correto.trim()) {
      toast({
        title: 'Preencha os dois campos',
        description: 'Diga o que você falou e como a IA deveria entender.',
        variant: 'destructive',
      })
      return
    }
    setSalvando(true)
    try {
      await criarCorrecao(dito, correto, user?.id)
      toast({
        title: 'Correção registrada',
        description: 'A IA passa a entender assim a partir do próximo ditado.',
      })
      onFechar()
    } catch (err: any) {
      toast({
        title: 'Não foi possível registrar',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-marca-vermelho" />
            Corrigir interpretação
          </DialogTitle>
          <DialogDescription className="text-xs">
            Ensina a IA: quando ouvir o que você disse, entender o que você quis dizer. Vale a
            partir do próximo ditado.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={salvar} className="space-y-3 py-1">
          <div className="space-y-1.5">
            <Label htmlFor="corr-dito" className="text-xs">
              O que eu disse *
            </Label>
            <Input
              id="corr-dito"
              value={dito}
              onChange={(e) => setDito(e.target.value)}
              placeholder="Ex.: cano do dente 24"
              className="text-xs sm:text-sm"
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="corr-correto" className="text-xs">
              O que deveria ser entendido *
            </Label>
            <Textarea
              id="corr-correto"
              value={correto}
              onChange={(e) => setCorreto(e.target.value)}
              placeholder="Ex.: canal do dente 24 (tratamento endodôntico)"
              className="text-xs sm:text-sm min-h-[70px]"
              required
            />
          </div>
          {interpretacaoIA && (
            <p className="text-[10px] text-slate-500 leading-relaxed border border-slate-200 rounded-md bg-slate-50 p-2">
              A IA tinha entendido: “{interpretacaoIA}”
            </p>
          )}
          <DialogFooter className="gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={onFechar}
              className="text-xs"
              disabled={salvando}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={salvando}
              className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white text-xs"
            >
              {salvando && <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />}
              Registrar correção
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
