import React, { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { AlertTriangle, Loader2 } from 'lucide-react'

interface DialogConfirmarExclusaoProps {
  open: boolean
  /** Nome do que será excluído, para a mensagem ("a receita de 12/03"…) */
  nomeRegistro?: string
  /** Texto do botão: "Excluir", "Cancelar evolução"… */
  rotuloAcao?: string
  /** Explicação do rastro (ex.: "a receita fica marcada como excluída") */
  descricaoRastro?: string
  carregando?: boolean
  onConfirmar: () => void
  onCancelar: () => void
}

/**
 * Confirmação de exclusão usada por TODAS as abas do Prontuário — toda
 * exclusão pede confirmação e fica com rastro (quem/quando), conforme o
 * desenho aprovado. O rastro em si é gravado pelo serviço ao excluir.
 */
export function DialogConfirmarExclusao({
  open,
  nomeRegistro,
  rotuloAcao = 'Excluir',
  descricaoRastro,
  carregando = false,
  onConfirmar,
  onCancelar,
}: DialogConfirmarExclusaoProps) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancelar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            Confirmar {rotuloAcao.toLowerCase()}
          </DialogTitle>
          <DialogDescription>
            {descricaoRastro || `Esta ação registra quem excluiu e quando — não apaga o histórico.`}
            {nomeRegistro ? ` Registro: ${nomeRegistro}.` : ''}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={onCancelar} disabled={carregando}>
            Voltar
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirmar}
            disabled={carregando}
            aria-label={`Confirmar ${rotuloAcao.toLowerCase()}`}
          >
            {carregando && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
            {rotuloAcao}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
