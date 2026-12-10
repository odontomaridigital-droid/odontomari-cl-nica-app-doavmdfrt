// PEDIDO DO DONO (10/12/2026): um agendamento pode ter MAIS DE UM tipo de
// atendimento (ex.: Endodontia + Restauração no mesmo horário). O campo é o
// MESMO de antes (`consultas.tipo_atendimento`), agora com maxSelect 10 — a
// migração 0093 sobe o limite e o PocketBase converte o valor já gravado de
// escalar para lista de um item. Nenhum dado antigo é reescrito à mão.
//
// POR QUE ESTE MÓDULO EXISTE: o campo chega de duas formas —
//   - registro antigo / escrita antiga: string ("abc123");
//   - registro novo: lista (["abc123", "def456"]);
// e o `expand.tipo_atendimento` acompanha (objeto ou lista de objetos).
// Se cada tela decidir sozinha, uma delas compara string com lista e o nome do
// procedimento desaparece ("Procedimento odontológico" em todo lugar). Aqui é
// o único lugar que sabe ler o campo: as telas chamam daqui.
//
// Sem dependência de runtime de propósito (só `import type`).
import type { Consulta, TipoAtendimento } from '@/types'

/** O campo como ele chega: string, lista, nulo. */
export type CampoTipos = Consulta['tipo_atendimento'] | null | undefined

/** IDs dos tipos, sempre lista, sem repetição e sem vazio. */
export function idsTipoAtendimento(campo: CampoTipos): string[] {
  if (!campo) return []
  const bruto: unknown[] = Array.isArray(campo) ? campo : [campo]
  const ids: string[] = []
  for (const item of bruto) {
    const id =
      typeof item === 'string'
        ? item.trim()
        : item && typeof item === 'object' && 'id' in item
          ? String((item as { id?: unknown }).id || '').trim()
          : ''
    if (id && !ids.includes(id)) ids.push(id)
  }
  return ids
}

/** Tipos expandidos da consulta, sempre lista (o expand pode vir único). */
export function tiposDaConsulta(c: Consulta | null | undefined): TipoAtendimento[] {
  const expandido = c?.expand?.tipo_atendimento as TipoAtendimento | TipoAtendimento[] | undefined
  if (!expandido) return []
  const lista = Array.isArray(expandido) ? expandido : [expandido]
  return lista.filter((t): t is TipoAtendimento => !!t && typeof t === 'object')
}

/**
 * Nome de cada tipo da consulta, na ordem do campo.
 * `limite` corta a quantidade exibida (card estreito): mostra os primeiros e
 * um "+N" — nunca estoura a linha.
 */
export function nomesDeTipos(tipos: TipoAtendimento[], limite?: number): string {
  const nomes = tipos.map((t) => String(t?.nome || '').trim()).filter(Boolean)
  if (nomes.length === 0) return ''
  if (limite && limite > 0 && nomes.length > limite) {
    return `${nomes.slice(0, limite).join(', ')} +${nomes.length - limite}`
  }
  return nomes.join(', ')
}

/** Atalho: nomes dos tipos de UMA consulta a partir do expand. */
export function nomesTiposAtendimento(c: Consulta | null | undefined, limite?: number): string {
  return nomesDeTipos(tiposDaConsulta(c), limite)
}

/** Duração sugerida com vários tipos: a SOMA dos tempos cadastrados. */
export function minutosSoma(tipos: TipoAtendimento[]): number {
  return tipos.reduce((total, t) => total + (Number(t?.duracao_minutos) || 0), 0)
}

/** Maior duração entre os tipos escolhidos (atalho "usar o maior tempo"). */
export function minutosMaior(tipos: TipoAtendimento[]): number {
  return tipos.reduce((maior, t) => Math.max(maior, Number(t?.duracao_minutos) || 0), 0)
}

/**
 * A conta da duração, por extenso, para a tela mostrar o que está somando:
 * "Endodontia 90 + Restauração 60 = 150 min". Um tipo só devolve
 * "Endodontia 90 min" (sem conta, porque não há soma).
 */
export function contaDuracao(tipos: TipoAtendimento[]): string {
  const comTempo = tipos.filter((t) => (Number(t?.duracao_minutos) || 0) > 0)
  if (comTempo.length === 0) return ''
  if (comTempo.length === 1) {
    const t = comTempo[0]
    return `${t.nome} ${Number(t.duracao_minutos)} min`
  }
  const partes = comTempo.map((t) => `${t.nome} ${Number(t.duracao_minutos)}`).join(' + ')
  return `${partes} = ${minutosSoma(comTempo)} min`
}

/**
 * Retorno sugerido de um agendamento com vários tipos: vale o MAIOR
 * `retorno_dias_padrao` entre os tipos (pedido do dono, 10/12/2026).
 */
export function maiorRetornoDias(tipos: TipoAtendimento[]): number {
  return tipos.reduce((maior, t) => Math.max(maior, Number(t?.retorno_dias_padrao) || 0), 0)
}
