/**
 * URL pública do pedido de exame (link que vai ao paciente por WhatsApp).
 *
 * A rota GET /p/{codigo} vive NO BACKEND (hook pedido_exame_link.js), que
 * entrega os bytes do PDF (código válido) ou a página "fale com a clínica"
 * (inválido/expirado). Os hosts de FRONTEND são estáticos: um /p/... lá devolve
 * o index.html da SPA — e, sem rota registrada, o 404 "Return to Home".
 *
 * Por isso o link sai SEMPRE com a base do backend (VITE_POCKETBASE_URL, o
 * mesmo endereço que o app já usa para /api). O hook devolve só o caminho
 * (/p/{codigo}); montar a URL com window.location.origin era o bug de
 * 11/12/2026 — o link aberto caía no 404 do app.
 *
 * O hook sempre devolve caminho; a defesa de http(s) fica para o dia em que o
 * backend passar a devolver a URL completa.
 */
export interface LinkPedidoExame {
  codigo?: string
  caminho?: string
}

export function urlPublicaPedidoExame(link: LinkPedidoExame | null | undefined): string {
  const caminho = link?.caminho || (link?.codigo ? `/p/${link.codigo}` : '')
  if (!caminho) return ''

  // URL absoluta devolvida pelo servidor: usa como vem.
  if (/^https?:/i.test(caminho)) return caminho

  const base = (import.meta.env.VITE_POCKETBASE_URL || '').replace(/\/+$/, '')
  if (!base) return caminho // sem base conhecida, mantém o caminho relativo
  return `${base}${caminho.startsWith('/') ? caminho : `/${caminho}`}`
}
