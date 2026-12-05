import React, { useEffect, useState } from 'react'
import { cn } from '@/lib/utils'
import { urlArquivoProtegido } from '@/lib/pacienteFoto'
import { User } from 'lucide-react'

interface PacienteAvatarProps {
  paciente?: { id: string; nome: string; foto?: string } | null
  className?: string
  /** tamanho do texto das iniciais quando não há foto */
  textClassName?: string
}

/**
 * Avatar do paciente: mostra a foto quando existe, senão as iniciais.
 * A foto é arquivo PROTEGIDO (migração 0058): a URL precisa do token de
 * arquivo da sessão, buscado de forma assíncrona — string vazia significa
 * "ainda sem foto carregada" e mostra as iniciais até chegar.
 */
export const PacienteAvatar: React.FC<PacienteAvatarProps> = ({
  paciente,
  className,
  textClassName = 'text-xs',
}) => {
  const [url, setUrl] = useState('')

  useEffect(() => {
    // Enquanto não troca, mostra as iniciais (evita foto do paciente anterior).
    setUrl('')
    let ativo = true
    if (!paciente?.id || !paciente?.foto) return
    urlArquivoProtegido(paciente, paciente.foto, '100x0').then((u) => {
      if (ativo) setUrl(u)
    })
    return () => {
      ativo = false
    }
  }, [paciente?.id, paciente?.foto])

  const iniciais = (paciente?.nome || '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()

  return (
    <div
      className={cn(
        'rounded-full bg-marca-vermelho-claro text-marca-vermelho flex items-center justify-center overflow-hidden shrink-0 select-none',
        className || 'w-9 h-9',
      )}
      aria-hidden="true"
    >
      {url ? (
        <img src={url} alt="" className="w-full h-full object-cover" loading="lazy" />
      ) : (
        <span className={cn('font-semibold leading-none', textClassName)}>
          {paciente?.nome ? iniciais : <User className="w-4 h-4" />}
        </span>
      )}
    </div>
  )
}
