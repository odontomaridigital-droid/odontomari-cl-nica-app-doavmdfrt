import React from 'react'
import { Lock } from 'lucide-react'

/**
 * Aviso discreto exibido nas telas do financeiro para quem NÃO tem a flag
 * "Pode lançar no financeiro" (recepção sem flag; a conta de leitura também
 * cai aqui). Quem não tem a flag continua VENDO tudo — só não lança, não dá
 * baixa e não edita (o servidor recusa; aqui a interface não oferece o botão).
 */
export const AvisoSomenteConsulta: React.FC<{ className?: string }> = ({ className }) => (
  <div
    className={
      'flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 ' +
      (className ? ` ${className}` : '')
    }
    role="note"
  >
    <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
    <span>
      Somente consulta — você não tem permissão para lançar no financeiro. Fale com o administrador
      se precisar lançar ou dar baixa.
    </span>
  </div>
)

export default AvisoSomenteConsulta
