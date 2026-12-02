import React, { useState } from 'react'
import { hojeIso } from '@/lib/datas'
import { MEIOS_PAGAMENTO } from '@/services/financeiro'
import { MeioPagamento, ROTULO_MEIO_PAGAMENTO } from '@/types'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  titulo: string
  descricao?: string
  /** Meio já sugerido (o padrão da conta, quando existir). */
  meioInicial?: MeioPagamento
  onConfirmar: (meio: MeioPagamento, dataPagamento: string) => Promise<void>
}

/**
 * Diálogo de baixa (marcar como paga) usado no Contas a Pagar, para a despesa
 * simples ou para uma parcela dela. Informa meio de pagamento e data.
 */
export const DialogBaixa: React.FC<Props> = ({
  open,
  onOpenChange,
  titulo,
  descricao,
  meioInicial,
  onConfirmar,
}) => {
  const [meio, setMeio] = useState<string>(meioInicial || 'pix')
  const [data, setData] = useState<string>(hojeIso())
  const [salvando, setSalvando] = useState(false)

  const confirmar = async () => {
    setSalvando(true)
    try {
      await onConfirmar(meio as MeioPagamento, data)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => onOpenChange(o)}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          {descricao && <DialogDescription>{descricao}</DialogDescription>}
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="baixa-desp-meio">Meio de pagamento</Label>
            <Select value={meio} onValueChange={setMeio}>
              <SelectTrigger id="baixa-desp-meio" className="bg-white">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MEIOS_PAGAMENTO.map((m) => (
                  <SelectItem key={m} value={m}>
                    {ROTULO_MEIO_PAGAMENTO[m]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="baixa-desp-data">Data do pagamento</Label>
            <Input
              id="baixa-desp-data"
              type="date"
              value={data}
              onChange={(e) => e.target.value && setData(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={salvando}>
            Cancelar
          </Button>
          <Button onClick={confirmar} disabled={salvando}>
            {salvando ? 'Salvando...' : 'Confirmar pagamento'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export default DialogBaixa
