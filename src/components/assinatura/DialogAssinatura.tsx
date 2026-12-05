import React, { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { CanvasAssinatura } from '@/components/assinatura/CanvasAssinatura'
import { PenLine } from 'lucide-react'

interface DialogAssinaturaProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Título do documento que está sendo assinado (ex.: "Planejamento de Tratamento") */
  tituloDocumento: string
  /** Nome do paciente, impresso abaixo do traço */
  pacienteNome: string
  /** Confirmado: devolve o PNG em data URL */
  onConfirmar: (imagemDataUrl: string) => void
  /** Botão que segue sem assinar (opcional — o aceite não fica travado) */
  textoPular?: string
  onPular?: () => void
  salvando?: boolean
}

/**
 * Diálogo em que o paciente assina em tela antes de o registro ser gravado.
 * Mostra data/hora e o nome que ficam gravados junto da imagem.
 */
export const DialogAssinatura: React.FC<DialogAssinaturaProps> = ({
  open,
  onOpenChange,
  tituloDocumento,
  pacienteNome,
  onConfirmar,
  textoPular,
  onPular,
  salvando = false,
}) => {
  const [agora, setAgora] = useState<string>('')

  useEffect(() => {
    if (!open) return
    const d = new Date()
    const hh = String(d.getHours()).padStart(2, '0')
    const mm = String(d.getMinutes()).padStart(2, '0')
    setAgora(`${d.toLocaleDateString('pt-BR')} às ${hh}:${mm}`)
  }, [open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
            <PenLine className="w-5 h-5 text-marca-vermelho" />
            Assinatura do paciente — {tituloDocumento}
          </DialogTitle>
          <DialogDescription className="text-xs">
            Peça para o paciente assinar com o dedo na tela. A assinatura é anexada ao documento com
            a data, a hora e o nome abaixo.
          </DialogDescription>
        </DialogHeader>

        <CanvasAssinatura onConfirmar={onConfirmar} disabled={salvando} />

        <div className="rounded-md bg-slate-50 border border-slate-200 px-3 py-2 text-xs text-slate-600">
          <p className="font-medium text-slate-700">{pacienteNome}</p>
          <p className="text-[11px] text-slate-500">Assinado em {agora}</p>
        </div>

        <DialogFooter className="gap-2">
          {textoPular && onPular && (
            <Button type="button" variant="ghost" size="sm" onClick={onPular} disabled={salvando}>
              {textoPular}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onOpenChange(false)}
            disabled={salvando}
          >
            Cancelar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
