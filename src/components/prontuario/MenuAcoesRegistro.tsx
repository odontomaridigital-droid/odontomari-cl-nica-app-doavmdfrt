import React, { useState } from 'react'
import { MoreVertical, Pencil, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface MenuAcoesRegistroProps {
  /** Mostrar a ação Editar? */
  editar?: boolean
  /** Mostrar a ação Excluir? */
  excluir?: boolean
  /** Rótulo alternativo para "Editar" (ex.: "Reabrir editor") */
  rotuloEditar?: string
  /** Rótulo alternativo para "Excluir" (ex.: "Cancelar evolução") */
  rotuloExcluir?: string
  onEditar?: () => void
  onExcluir?: () => void
}

/**
 * Menu de ações POR REGISTRO (editar/excluir) das abas do Prontuário.
 *
 * Padrão UI aprovado pela dentista: 1 botão de ação por seção, no cabeçalho ao
 * lado do label (vermelho, texto branco) — este menu NÃO é um botão de seção:
 * fica na linha/card do registro, discreto, e nunca recebe cor de destaque.
 * A confirmação da exclusão fica na aba (diálogo próprio), não aqui.
 */
export function MenuAcoesRegistro({
  editar = false,
  excluir = false,
  rotuloEditar = 'Editar',
  rotuloExcluir = 'Excluir',
  onEditar,
  onExcluir,
}: MenuAcoesRegistroProps) {
  const [aberto, setAberto] = useState(false)

  if (!editar && !excluir) return null

  return (
    <DropdownMenu open={aberto} onOpenChange={setAberto}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label="Ações do registro"
          title="Ações do registro"
          className="h-8 w-8 p-0 text-slate-500 hover:text-slate-700 shrink-0"
          onClick={(e) => {
            e.stopPropagation()
          }}
        >
          <MoreVertical className="w-4 h-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44 text-sm">
        {editar && (
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation()
              setAberto(false)
              onEditar?.()
            }}
          >
            <Pencil className="w-4 h-4 mr-2" />
            {rotuloEditar}
          </DropdownMenuItem>
        )}
        {editar && excluir && <DropdownMenuSeparator />}
        {excluir && (
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation()
              setAberto(false)
              onExcluir?.()
            }}
            className="text-red-600 focus:text-red-700 focus:bg-red-50"
          >
            <Trash2 className="w-4 h-4 mr-2" />
            {rotuloExcluir}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
