import { UsuarioSistema, usuariosService } from '@/services/usuarios'

/**
 * URL da imagem do punho assinado de um usuário (migração 0090).
 * Devolve '' quando o usuário não tem assinatura — o PDF da receita então
 * desenha a linha de assinatura em branco, como sempre fez.
 */
export function useAssinaturaUsuario(
  usuario?: Pick<UsuarioSistema, 'id' | 'assinatura' | 'collectionName'> | null,
): string {
  if (!usuario?.id || !usuario.assinatura) return ''
  return usuariosService.urlAssinatura(
    { id: usuario.id, collectionName: usuario.collectionName || 'users' },
    usuario.assinatura,
  )
}
