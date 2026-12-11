import pb from '@/lib/pocketbase/client'
import { Paciente } from '@/types'
import { semAcento } from '@/lib/busca'

/**
 * Busca de paciente NO SERVIDOR, para os seletores do sistema
 * (Novo Planejamento, agenda, esterilização, recebimento).
 *
 * Por que este arquivo existe (11/12/2026)
 * ----------------------------------------
 * O seletor de paciente nasceu carregando o ÍNDICE INTEIRO de pacientes
 * (`getFullList` com 4 campos) para filtrar no navegador. Isso resolveu o
 * `<select>` de 546 opções, mas não é busca no servidor: com 1.000 ou 5.000
 * pacientes o índice inteiro desce a cada abertura de tela e a memória do
 * aparelho paga a conta.
 *
 * Aqui a consulta vai ao servidor COM FILTRO, ordenada por nome, e volta só a
 * página que a lista desenha.
 *
 * O ACENTO — por que podem ser DUAS consultas
 * -------------------------------------------
 * O `~` do PocketBase é um LIKE do SQLite: ignora maiúscula, mas NÃO ignora
 * acento — `nome ~ "Franciane"` não acha "Franciâne". Resolver isso no banco
 * exigiria uma coluna normalizada, isto é, uma migração; esta rodada foi
 * combinada sem tocar em migração.
 *
 * Então: a 1ª consulta manda o termo como foi digitado. Se voltar vazia e o
 * termo tiver letras, a 2ª manda só um PREFIXO curto sem acento — que o
 * servidor acha — e o casamento sem acento termina aqui, com a MESMA função
 * `semAcento` usada nas outras buscas do sistema. Custa uma ida a mais só
 * quando a busca exata não achou nada.
 */

/** Campos que a lista do seletor mostra. */
const CAMPOS_LISTA = 'id,nome,telefone,cpf,created'

/** Escapa o valor para dentro do filtro do PocketBase (aspas e barras). */
function paraFiltro(valor: string): string {
  return String(valor || '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
}

/** Só os dígitos — telefone e CPF são comparados sem pontuação. */
function digitos(valor: string): string {
  return String(valor || '').replace(/\D/g, '')
}

export interface ResultadoBuscaPaciente {
  /** As linhas que a lista desenha */
  itens: Paciente[]
  /** Quantos pacientes atendem ao termo NO SERVIDOR (o "X" do contador) */
  total: number
  /** Quantas chamadas foram feitas ao servidor (diagnóstico e medição) */
  chamadas: number
}

/**
 * Pacientes ATIVOS (não arquivados) por nome, telefone ou CPF.
 * `limite` = quantas linhas voltam para desenhar.
 */
export async function buscarPacientes(termo: string, limite = 30): Promise<ResultadoBuscaPaciente> {
  const q = String(termo || '').trim()
  let chamadas = 0

  const consultar = async (filtro: string, porPagina: number) => {
    chamadas++
    return await pb.collection('pacientes').getList<Paciente>(1, porPagina, {
      filter: filtro,
      sort: 'nome',
      fields: CAMPOS_LISTA,
    })
  }

  // Sem termo: os primeiros da ordem alfabética + o total para o contador.
  if (!q) {
    const r = await consultar('motivo_arquivamento = ""', limite)
    return { itens: r.items, total: r.totalItems, chamadas }
  }

  const d = digitos(q)
  const condicoes = [`nome ~ "${paraFiltro(q)}"`]
  // Telefone e CPF só a partir de 3 dígitos: menos que isso casa quase todo mundo.
  if (d.length >= 3) condicoes.push(`telefone ~ "${d}"`, `cpf ~ "${d}"`)

  const exata = await consultar(`motivo_arquivamento = "" && (${condicoes.join(' || ')})`, limite)
  if (exata.items.length > 0) {
    return { itens: exata.items, total: exata.totalItems, chamadas }
  }

  // Nada com o termo exato: pode ser acento. Tenta por um prefixo sem acento.
  const letras = semAcento(q).replace(/[^a-z0-9 ]/g, '')
  if (letras.length >= 3) {
    const prefixo = letras.slice(0, Math.min(4, letras.length))
    const ampla = await consultar(
      `motivo_arquivamento = "" && nome ~ "${paraFiltro(prefixo)}"`,
      200,
    )
    const casados = ampla.items.filter((p) => semAcento(p.nome || '').includes(letras))
    if (casados.length > 0) {
      return { itens: casados.slice(0, limite), total: casados.length, chamadas }
    }
  }

  return { itens: [], total: 0, chamadas }
}

/** Total de pacientes ativos — o "Y" do contador "X de Y". */
export async function contarPacientesAtivos(): Promise<number> {
  const r = await pb.collection('pacientes').getList<Paciente>(1, 1, {
    filter: 'motivo_arquivamento = ""',
    fields: 'id',
  })
  return r.totalItems
}

/**
 * Última consulta de cada paciente da lista — UMA busca só, sem N+1.
 * Conta como atendimento o que os outros pontos do sistema contam
 * (realizada, agendada, confirmada): falta e cancelamento não são consulta.
 */
export async function ultimasConsultas(pacienteIds: string[]): Promise<Record<string, string>> {
  const mapa: Record<string, string> = {}
  if (!pacienteIds || pacienteIds.length === 0) return mapa
  const condicoes = pacienteIds.map((id) => `paciente = "${paraFiltro(id)}"`).join(' || ')
  const r = await pb.collection('consultas').getList<{ paciente: string; data: string }>(1, 400, {
    filter: `(${condicoes}) && (status = 'realizada' || status = 'agendada' || status = 'confirmada')`,
    sort: '-data',
    fields: 'paciente,data',
  })
  for (const c of r.items) {
    const pid = typeof c.paciente === 'string' ? c.paciente : (c.paciente as any)?.id
    if (pid && !mapa[pid]) mapa[pid] = String(c.data).slice(0, 10)
  }
  return mapa
}
