import { useMemo } from 'react'
import pb from '@/lib/pocketbase/client'

/**
 * URL da imagem do punho assinado de um usuário (migração 0090).
 * Devolve '' quando o usuário não tem assinatura — o PDF da receita então
 * desenha a linha de assinatura em branco, como sempre fez.
 */
export interface UsuarioComAssinatura {
  id: string
  assinatura?: string
  collectionName?: string
}

export function useAssinaturaUsuario(usuario?: UsuarioComAssinatura | null): string {
  return useMemo(() => {
    if (!usuario?.id || !usuario.assinatura) return ''
    return pb.files.getURL(
      { id: usuario.id, collectionName: usuario.collectionName || 'users' },
      usuario.assinatura,
    )
  }, [usuario?.id, usuario?.assinatura, usuario?.collectionName])
}
