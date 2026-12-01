import type { Prontuario, Orcamento, ItemOrcamento } from '@/types'

/** Uma intervenção num dente: registro direto do odontograma ou item de planejamento. */
export interface EventoDente {
  id: string
  /** Registro direto do odontograma (evolução com dente) | item de planejamento */
  origem: 'odontograma' | 'planejamento'
  /** Concluído/executado ou pendente (planejado) */
  status: 'concluido' | 'pendente'
  titulo: string
  data?: string
  /** data em ms para ordenar (mais recente primeiro); sem data vai pro fim */
  dataOrd: number
  observacao?: string
  valor?: number
  /** Planejamento de origem, para abrir em /orcamentos */
  orcamentoId?: string
}

export type EstadoDente = 'saudavel' | 'pendente' | 'em_tratamento' | 'concluido'

export const ROTULO_ESTADO: Record<EstadoDente, string> = {
  saudavel: 'Sem intervenção',
  pendente: 'Pendente (planejado)',
  em_tratamento: 'Pendente + concluído',
  concluido: 'Concluído',
}

export const CORES_DENTE: Record<EstadoDente, { fill: string; stroke: string }> = {
  saudavel: { fill: '#ffffff', stroke: '#cbd5e1' },
  pendente: { fill: '#fef3c7', stroke: '#d97706' },
  em_tratamento: { fill: '#bfdbfe', stroke: '#2563eb' },
  concluido: { fill: '#bbf7d0', stroke: '#16a34a' },
}

/** Extrai números FDI (11–48) de um texto de dente/região ("16", "dente 36"...). */
export function dentesDeTexto(texto?: string): string[] {
  if (!texto) return []
  const m = String(texto).match(/\d{1,2}/g)
  if (!m) return []
  return m.filter((d) => {
    const n = Number(d)
    return n >= 11 && n <= 48 && n % 10 >= 1 && n % 10 <= 8
  })
}

const diaEmMs = (valor?: string): number => {
  if (!valor) return 0
  const m = String(valor).match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (m) return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  const t = new Date(valor).getTime()
  return isNaN(t) ? 0 : t
}

/**
 * Histórico por dente, a partir do que JÁ existe:
 *  - evoluções do prontuário com dente/região identificada (registro direto)
 *  - itens de planejamento com dente marcado (pendente em aberto/recusado,
 *    concluído quando o planejamento está aceito/concluído)
 * Recebe tudo pronto — sem consulta por dente (N+1 proibido).
 */
export function construirHistoricoDentes(
  prontuarios: Prontuario[],
  orcamentos: Orcamento[],
): Record<string, EventoDente[]> {
  const porDente: Record<string, EventoDente[]> = {}
  const push = (dente: string, ev: EventoDente) => {
    if (!dente) return
    if (!porDente[dente]) porDente[dente] = []
    porDente[dente].push(ev)
  }

  for (const p of prontuarios) {
    const dentes = dentesDeTexto(p.dente_regiao)
    if (dentes.length === 0) continue
    const ev: EventoDente = {
      id: `pront-${p.id}`,
      origem: 'odontograma',
      status: 'concluido',
      titulo:
        (p.procedimentos || '').split('\n')[0]?.trim().slice(0, 120) || 'Procedimento registrado',
      data: p.data,
      dataOrd: diaEmMs(p.data),
      observacao: p.anotacoes,
    }
    for (const d of dentes) push(d, ev)
  }

  for (const o of orcamentos) {
    const pendente = o.status === 'aberto' || o.status === 'recusado'
    for (const it of (o.itens || []) as ItemOrcamento[]) {
      const dentes = dentesDeTexto(it?.dente)
      if (dentes.length === 0) continue
      const ev: EventoDente = {
        id: `orc-${o.id}-${it.procedimento_id || it.procedimento}`,
        origem: 'planejamento',
        status: pendente ? 'pendente' : 'concluido',
        titulo: it.procedimento || 'Procedimento planejado',
        data: o.data,
        dataOrd: diaEmMs(o.data),
        observacao: o.observacoes,
        valor: it.valor,
        orcamentoId: o.id,
      }
      for (const d of dentes) push(d, ev)
    }
  }

  for (const d of Object.keys(porDente)) {
    porDente[d].sort((a, b) => b.dataOrd - a.dataOrd)
  }
  return porDente
}

/** Rótulo da origem do evento, para a linha do tempo do dente. */
export function rotuloOrigem(ev: EventoDente): string {
  return ev.origem === 'planejamento' ? 'Planejamento' : 'Registro clínico'
}

/** Rótulo do status do evento, para a linha do tempo do dente. */
export function rotuloStatus(status: EventoDente['status']): string {
  return status === 'pendente' ? 'Pendente' : 'Concluído'
}

/** Cor do dente dado o conjunto de eventos dele. */
export function estadoDoDente(eventos: EventoDente[] | undefined): EstadoDente {
  if (!eventos || eventos.length === 0) return 'saudavel'
  const temPendente = eventos.some((e) => e.status === 'pendente')
  const temConcluido = eventos.some((e) => e.status === 'concluido')
  if (temPendente && temConcluido) return 'em_tratamento'
  if (temPendente) return 'pendente'
  return 'concluido'
}
