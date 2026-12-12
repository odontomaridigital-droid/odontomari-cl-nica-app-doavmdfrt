import React, { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { ItemOrcamento } from '@/types'
import { formatCurrency } from '@/lib/formatters'
import { rotuloDenteComFaces } from '@/lib/facesDente'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

/**
 * Aviso de procedimento em TEXTO LIVRE.
 *
 * O problema medido em 11/12/2026: o campo de procedimento aceitava qualquer
 * palavra e gravava o planejamento assim mesmo. Um item "teste" com R$ 0,00
 * entrou na base sem vínculo com o catálogo: não soma em relatório por
 * procedimento, não tem valor de tabela e ninguém acha depois.
 *
 * A regra combinada é AVISAR, não proibir: às vezes o procedimento é novo e
 * ainda não está no catálogo, e travar a recepção no meio do atendimento é
 * pior. Então:
 *   1. o catálogo é o caminho principal (botão "Buscar procedimento");
 *   2. item digitado à mão mostra "texto livre" na própria linha;
 *   3. ao salvar, ESTE diálogo lista os itens soltos e pede a decisão.
 *
 * Uso:
 *   const { perguntarSobreLivres, avisoTextoLivre } = useAvisoProcedimentoLivre()
 *   if (!(await perguntarSobreLivres(itens))) return   // voltou para corrigir
 *   ... e no JSX, em qualquer lugar: {avisoTextoLivre}
 */
export function useAvisoProcedimentoLivre() {
  const [pendente, setPendente] = useState<{
    livres: ItemOrcamento[]
    responder: (continuar: boolean) => void
  } | null>(null)

  /** Resolve `true` para salvar assim mesmo, `false` para voltar e corrigir. */
  const perguntarSobreLivres = (itens: ItemOrcamento[]): Promise<boolean> => {
    const livres = itens.filter((i) => i.procedimento.trim() !== '' && !i.procedimento_id)
    if (livres.length === 0) return Promise.resolve(true)
    return new Promise<boolean>((responder) => setPendente({ livres, responder }))
  }

  const responder = (continuar: boolean) => {
    pendente?.responder(continuar)
    setPendente(null)
  }

  const avisoTextoLivre = (
    <Dialog
      open={Boolean(pendente)}
      onOpenChange={(aberto) => {
        if (!aberto) responder(false)
      }}
    >
      <DialogContent data-aviso="texto-livre" className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <AlertTriangle className="h-4 w-4 text-amber-600" />
            Procedimento fora do catálogo
          </DialogTitle>
          <DialogDescription className="text-xs">
            {pendente && pendente.livres.length === 1
              ? 'Este item foi digitado à mão e não está vinculado ao catálogo:'
              : `Estes ${pendente?.livres.length} itens foram digitados à mão e não estão vinculados ao catálogo:`}
          </DialogDescription>
        </DialogHeader>

        <ul className="max-h-48 space-y-1 overflow-y-auto">
          {(pendente?.livres || []).map((item, i) => (
            <li
              key={i}
              className="flex items-center justify-between gap-2 rounded border border-amber-200 bg-amber-50 px-2 py-1.5 text-xs"
            >
              <span className="min-w-0 truncate text-amber-900">
                {item.procedimento}
                {item.dente ? ` (${rotuloDenteComFaces(item)})` : ''}
              </span>
              <span className="shrink-0 font-semibold text-amber-900">
                {formatCurrency(Number(item.valor) || 0)}
              </span>
            </li>
          ))}
        </ul>

        <p className="text-[11px] text-slate-600">
          Item sem vínculo não entra no relatório por procedimento e não tem valor de tabela. O
          certo é escolher em <strong>Buscar procedimento</strong>; se o procedimento ainda não
          existe no catálogo, salvar assim mesmo é aceitável.
        </p>

        <DialogFooter className="gap-2">
          <Button
            type="button"
            variant="outline"
            data-aviso="voltar"
            onClick={(e) => {
              // Só fecha o aviso: o clique não pode subir até o planejamento
              // nem disparar nada fora deste diálogo.
              e.preventDefault()
              e.stopPropagation()
              responder(false)
            }}
          >
            Voltar e escolher do catálogo
          </Button>
          <Button
            type="button"
            data-aviso="salvar-assim"
            className="bg-amber-600 text-white hover:bg-amber-700"
            onClick={(e) => {
              e.preventDefault()
              e.stopPropagation()
              responder(true)
            }}
          >
            Salvar assim mesmo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )

  // Enquanto o aviso está aberto, o diálogo pai não pode tomar a interação
  // externa como "fechar": o foco que entra no aviso fecharia o planejamento
  // e perderia o que foi digitado. Quem usa passa este guard no DialogContent.
  const avisoAberto = Boolean(pendente)

  return { perguntarSobreLivres, avisoTextoLivre, avisoAberto }
}
