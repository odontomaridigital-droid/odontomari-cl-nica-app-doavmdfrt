/* Indicador de conexão do Odontomari: uma faixa discreta no topo quando o
   aparelho está offline. O app é 100% online (PocketBase), então offline =
   aviso de que os dados podem não carregar + acesso à tela offline do SW. */
import { useEffect, useState } from 'react'
import { WifiOff } from 'lucide-react'
import { observaConexao } from '@/lib/pwa'

export function IndicadorOffline() {
  const [online, setOnline] = useState(true)

  useEffect(() => {
    observaConexao(setOnline)
  }, [])

  if (online) return null

  return (
    <div role="status" className="bg-amber-100 border-b border-amber-300 px-4 py-1.5 text-center">
      <p className="text-[11px] font-medium text-amber-800 flex items-center justify-center gap-1.5">
        <WifiOff className="w-3 h-3 shrink-0" aria-hidden="true" />
        Você está sem internet — agenda, pacientes e prontuários precisam de conexão.
      </p>
    </div>
  )
}
