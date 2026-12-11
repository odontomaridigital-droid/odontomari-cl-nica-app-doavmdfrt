import { useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'

/**
 * Página pública do pedido de exame (rota /p/:codigo, sem login).
 *
 * O PDF em si é servido pelo hook pedido_exame_link.js NO BACKEND, na MESMA
 * rota /p/{codigo}. Esta página de frontend existe por dois motivos:
 *
 *  1. Quem abre o link no host de FRONTEND (o endereço goskip.app, que é o que
 *     o navegador tem em mãos) recebe o index.html estático — e, sem rota
 *     registrada, caía no 404 "Return to Home" do app. Agora a rota existe e
 *     redireciona o navegador para a URL do backend, que entrega o PDF (código
 *     válido) ou a página "fale com a clínica" (inválido/expirado).
 *  2. Links antigos que já foram enviados por WhatsApp continuam funcionando.
 *
 * Nunca revela o motivo (válido/expirado/inexistente): apenas repassa o código
 * para o backend, que decide. Qualquer falha de rede também cai na mensagem
 * genérica de falar com a clínica.
 */
const PaginaPedidoExame = () => {
  const [status, setStatus] = useState<'redirecionando' | 'erro'>('redirecionando')

  useEffect(() => {
    const codigo = window.location.pathname.split('/').filter(Boolean)[1] || ''
    if (!codigo) {
      setStatus('erro')
      return
    }
    try {
      window.location.replace(pb.buildURL('/p/' + encodeURIComponent(codigo)))
    } catch {
      setStatus('erro')
    }
  }, [])

  if (status === 'erro') {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-50 p-4">
        <div className="max-w-sm w-full p-8 text-center bg-white border border-slate-200 rounded-xl">
          <h1 className="text-lg font-semibold text-slate-800 mb-2">Link do exame</h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-4">
            Não foi possível abrir seu pedido de exame. Por favor, fale com a clínica para receber
            um novo link.
          </p>
          <p className="text-sm font-semibold text-slate-800">Odontomari</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-dvh flex items-center justify-center bg-slate-50" role="status">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-4 border-marca-vermelho border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-slate-500">Abrindo seu pedido de exame...</p>
      </div>
    </div>
  )
}

export default PaginaPedidoExame
