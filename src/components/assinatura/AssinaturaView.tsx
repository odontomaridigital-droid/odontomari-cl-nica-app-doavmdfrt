import React from 'react'
import { Badge } from '@/components/ui/badge'
import { PenLine } from 'lucide-react'
import { textoDataAssinatura } from '@/services/assinaturas'

interface AssinaturaViewProps {
  /** PNG da assinatura em data URL (base64) */
  imagem?: string
  data?: string
  nomePaciente?: string
  /** Nome de quem registrou (usuário logado), já expandido */
  nomeRegistradoPor?: string
  className?: string
}

/**
 * Mostra a assinatura gravada em um documento: o traço, a data/hora e o nome.
 * Usada na visualização posterior de planejamento, anamnese e termo.
 */
export const AssinaturaView: React.FC<AssinaturaViewProps> = ({
  imagem,
  data,
  nomePaciente,
  nomeRegistradoPor,
  className,
}) => {
  if (!imagem) return null

  return (
    <div className={className}>
      <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-50 text-[11px] gap-1">
        <PenLine className="w-3 h-3" />
        Assinado pelo paciente
      </Badge>
      <div className="mt-2 inline-flex flex-col items-start rounded-lg border border-slate-200 bg-white p-3">
        <img
          src={imagem}
          alt={`Assinatura de ${nomePaciente || 'paciente'}`}
          className="h-16 w-auto max-w-[240px] rounded bg-white border border-slate-100"
          width={240}
          height={64}
        />
        <p className="mt-1.5 text-xs font-medium text-slate-700">{nomePaciente}</p>
        <p className="text-[11px] text-slate-500">
          Assinado em {textoDataAssinatura(data)}
          {nomeRegistradoPor ? ` • Registrado por ${nomeRegistradoPor}` : ''}
        </p>
      </div>
    </div>
  )
}
