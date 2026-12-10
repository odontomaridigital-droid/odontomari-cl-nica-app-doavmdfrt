import React, { useEffect, useState } from 'react'
import { useToast } from '@/hooks/use-toast'
import { CampoAssinaturaUsuario } from '@/components/config/CampoAssinaturaUsuario'
import { UsuarioSistema, usuariosService } from '@/services/usuarios'
import { useAssinaturaUsuario } from '@/hooks/useAssinaturaUsuario'

/**
 * Bloco de assinatura dentro do card da dentista na aba Usuários (rodada 1 do
 * pedido de exame). Só existe para perfil admin — a assinatura é do
 * profissional que emite; recepção e leitura não assinam nada.
 *
 * O upload vai direto ao salvar: é o mesmo registro do card, sem diálogo.
 */
export const AssinaturaNoCardUsuario: React.FC<{ usuario: UsuarioSistema }> = ({ usuario }) => {
  const { toast } = useToast()
  const [arquivoSalvo, setArquivoSalvo] = useState<string | undefined>(usuario.assinatura)
  const [enviando, setEnviando] = useState(false)
  const urlPrevia = useAssinaturaUsuario({
    id: usuario.id,
    assinatura: arquivoSalvo,
  })

  useEffect(() => {
    setArquivoSalvo(usuario.assinatura)
  }, [usuario.id, usuario.assinatura])

  const enviar = async (arquivo: File) => {
    setEnviando(true)
    try {
      const atualizado = await usuariosService.salvarAssinatura(usuario.id, arquivo)
      setArquivoSalvo(atualizado.assinatura || undefined)
      toast({
        title: 'Assinatura salva',
        description: 'Já sai no PDF da receita e nos pedidos de exame.',
      })
    } catch (err: any) {
      toast({
        title: 'Não foi possível salvar a assinatura',
        description: err?.message,
        variant: 'destructive',
      })
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="mt-3 border-t border-slate-100 pt-3">
      <CampoAssinaturaUsuario
        assinaturaAtual={arquivoSalvo}
        urlPrevia={urlPrevia}
        nomeUsuario={usuario.name || usuario.email}
        onEscolher={enviar}
        enviando={enviando}
      />
    </div>
  )
}
