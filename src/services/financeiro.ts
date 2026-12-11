import pb from '@/lib/pocketbase/client'
import {
  AreaReceita,
  CategoriaDespesa,
  Despesa,
  MeioPagamento,
  ParcelaDespesa,
  ParcelaFinanceira,
  ReceitaFinanceira,
} from '@/types'
import { hojeIso, somenteData } from '@/lib/datas'
import { mesmoDiaMesSeguinte } from '@/lib/parcelas'
import { registrarLog } from '@/services/logsAuditoria'

/** Id do usuário logado, para os campos de auditoria (quem lançou / quem deu a baixa). */
const usuarioAtualId = (): string => pb.authStore.record?.id || ''

// =================== FINANCEIRO ===================
// Contas a Receber (recebimentos com parcelas), Contas a Pagar (despesas) e
// seus cadastros (áreas de recebimento, categorias de despesa). O status do
// recebimento é derivado das parcelas; tudo registra no log de auditoria
// (entidade 'financeiro'). Na UI, "receita" nunca aparece — sempre
// "recebimento" (decisão da dona).

export const MEIOS_PAGAMENTO: MeioPagamento[] = [
  'dinheiro',
  'pix',
  'cartao_credito',
  'cartao_debito',
  'cheque',
  'boleto',
]

const isoDate = (data: string): string => (data.includes('T') ? data : `${data} 00:00:00.000Z`)

/** Valor de cada parcela: as primeiras levam o centavo que sobrar da divisão. */
export function dividirEmParcelas(valorTotal: number, numParcelas: number): number[] {
  const n = Math.max(1, Math.min(12, Math.round(numParcelas)))
  const centavos = Math.round(valorTotal * 100)
  const base = Math.floor(centavos / n)
  const sobra = centavos - base * n
  return Array.from({ length: n }, (_, i) => (base + (i < sobra ? 1 : 0)) / 100)
}

/**
 * C5 — Vencimentos das parcelas: mesmos dia do mês, não a cada 30 dias.
 * A parcela N cai no MESMO DIA do mês da 1ª parcela (dia 15 → 15 de cada mês).
 * Quando o mês não tem o dia (31 num mês de 30), usa o ÚLTIMO dia do mês
 * (ex.: dia 31 → 28/29/30 de fev, 30 de abr). Nunca volta para o mês anterior.
 */
export function vencimentosParcelas(primeiraData: string, numParcelas: number): string[] {
  return Array.from({ length: Math.max(1, numParcelas) }, (_, i) =>
    i === 0 ? primeiraData : mesmoDiaMesSeguinte(primeiraData, i),
  )
}

export type StatusParcelaFiltro = 'todas' | 'abertas' | 'pagas' | 'atrasadas'

const dataPagamentoDe = (data: string): string =>
  data.includes('T') ? data : `${data} 12:00:00.000Z`

// =================== ÁREAS DE RECEBIMENTO ===================
export const areasReceitaService = {
  async getAll(apenasAtivas = false): Promise<AreaReceita[]> {
    return await pb.collection('financeiro_areas_receita').getFullList<AreaReceita>({
      filter: apenasAtivas ? 'ativa = true' : '',
      sort: 'ordem,nome',
    })
  },

  async create(data: {
    nome: string
    cor?: string
    ativa?: boolean
    ordem?: number
  }): Promise<AreaReceita> {
    const created = await pb.collection('financeiro_areas_receita').create<AreaReceita>({
      nome: data.nome.trim(),
      cor: data.cor || '',
      ativa: data.ativa ?? true,
      ordem: data.ordem ?? 99,
    })
    registrarLog('criou', 'financeiro', `Criou área de recebimento "${created.nome}"`, created.id)
    return created
  },

  async update(id: string, data: Partial<AreaReceita>): Promise<AreaReceita> {
    const updated = await pb.collection('financeiro_areas_receita').update<AreaReceita>(id, data)
    registrarLog('editou', 'financeiro', `Editou área de recebimento "${updated.nome}"`, updated.id)
    return updated
  },

  async delete(id: string, info?: string): Promise<boolean> {
    const ok = await pb.collection('financeiro_areas_receita').delete(id)
    registrarLog(
      'excluiu',
      'financeiro',
      `Excluiu área de recebimento${info ? ` "${info}"` : ` (id ${id})`}`,
      id,
    )
    return ok
  },
}

// =================== RECEBIMENTOS + PARCELAS ===================
export interface DadosNovaReceita {
  paciente?: string
  orcamento?: string
  area?: string
  descricao: string
  valor_total: number
  meio_pagamento: MeioPagamento
  num_parcelas: number
  primeiro_vencimento: string
  observacoes?: string
}

export const receitasService = {
  async getAll(): Promise<ReceitaFinanceira[]> {
    return await pb.collection('financeiro_receitas').getFullList<ReceitaFinanceira>({
      expand: 'paciente,area,orcamento',
      sort: '-created',
    })
  },

  async getByPaciente(pacienteId: string): Promise<ReceitaFinanceira[]> {
    return await pb.collection('financeiro_receitas').getFullList<ReceitaFinanceira>({
      filter: `paciente = "${pacienteId}"`,
      expand: 'paciente,area,orcamento,lancado_por',
      sort: '-created',
    })
  },

  /** Já existe recebimento gerado deste planejamento? (evita duplicar) */
  async getByOrcamento(orcamentoId: string): Promise<ReceitaFinanceira[]> {
    return await pb.collection('financeiro_receitas').getFullList<ReceitaFinanceira>({
      filter: `orcamento = "${orcamentoId}"`,
      sort: 'created',
    })
  },

  /**
   * C2 — barreira (b) contra cobrança em dobro: ao REACEITAR um planejamento
   * que já tem recebível, o antigo é apagado (o cascade apaga as parcelas) e um
   * novo é criado — nunca duplica. A primeira barreira é o hook no servidor
   * (pocketbase/hooks/c2_contas_receber.js) e a terceira é o botão desabilitado
   * quando já existe recebimento.
   */
  async criarSubstituindoPorOrcamento(dados: DadosNovaReceita): Promise<ReceitaFinanceira> {
    const existentes = await this.getByOrcamento(dados.orcamento || '')
    for (const antigo of existentes) {
      await this.delete(antigo.id, `substituído ao reaceitar o planejamento (${antigo.descricao})`)
    }
    return this.createComParcelas(dados)
  },

  /**
   * Cria o recebimento e gera as parcelas (1x–12x) com vencimentos mensais.
   * O valor é dividido em centavos para não perder dinheiro no arredondamento.
   */
  async createComParcelas(dados: DadosNovaReceita): Promise<ReceitaFinanceira> {
    const numParcelas = Math.max(1, Math.min(12, Math.round(dados.num_parcelas)))
    const created = await pb.collection('financeiro_receitas').create<ReceitaFinanceira>({
      paciente: dados.paciente || '',
      orcamento: dados.orcamento || '',
      area: dados.area || '',
      descricao: dados.descricao.trim(),
      valor_total: dados.valor_total,
      num_parcelas: numParcelas,
      meio_pagamento: dados.meio_pagamento,
      observacoes: dados.observacoes || '',
      lancado_por: usuarioAtualId(),
    })
    registrarLog(
      'criou',
      'financeiro',
      `Lançou recebimento "${created.descricao}" de R$ ${created.valor_total?.toFixed(2)} em ${numParcelas}x`,
      created.id,
    )

    const valores = dividirEmParcelas(dados.valor_total, numParcelas)
    const vencimentos = vencimentosParcelas(dados.primeiro_vencimento, numParcelas)
    for (let i = 0; i < numParcelas; i++) {
      await pb.collection('financeiro_parcelas').create<ParcelaFinanceira>({
        receita: created.id,
        numero: i + 1,
        total_parcelas: numParcelas,
        valor: valores[i],
        vencimento: isoDate(vencimentos[i]),
        status: 'aberta',
      })
    }
    return created
  },

  async delete(id: string, info?: string): Promise<boolean> {
    // cascadeDelete das parcelas cuida das filhas
    const ok = await pb.collection('financeiro_receitas').delete(id)
    registrarLog(
      'excluiu',
      'financeiro',
      `Excluiu recebimento${info ? ` "${info}"` : ` (id ${id})`}`,
      id,
    )
    return ok
  },
}

// =================== PARCELAS ===================
export const parcelasService = {
  async getByReceita(receitaId: string): Promise<ParcelaFinanceira[]> {
    return await pb.collection('financeiro_parcelas').getFullList<ParcelaFinanceira>({
      // Exclusão lógica (mig 0098): parcela excluída some das listagens
      filter: `receita = "${receitaId}" && excluida_em = ""`,
      sort: 'numero',
    })
  },

  async getAll(): Promise<ParcelaFinanceira[]> {
    return await pb.collection('financeiro_parcelas').getFullList<ParcelaFinanceira>({
      // Exclusão lógica (mig 0098): parcela excluída some das listagens
      filter: 'excluida_em = ""',
      expand: 'receita,receita.paciente,receita.area,receita.orcamento,pago_por',
      sort: 'vencimento,-created',
    })
  },

  /**
   * Marca uma parcela como paga (meio de pagamento e data). Quando todas as
   * parcelas do recebimento ficam pagas, o recebimento inteiro é considerado
   * pago — o status é derivado na tela, sem campo guardado.
   */
  async marcarPago(
    id: string,
    meio: MeioPagamento,
    dataPagamento: string,
  ): Promise<ParcelaFinanceira> {
    const updated = await pb.collection('financeiro_parcelas').update<ParcelaFinanceira>(id, {
      status: 'paga',
      meio_pagamento: meio,
      data_pagamento: dataPagamento.includes('T') ? dataPagamento : dataPagamentoDe(dataPagamento),
      pago_por: usuarioAtualId(),
    })
    registrarLog(
      'editou',
      'financeiro',
      `Parcela ${updated.numero}/${updated.total_parcelas} marcada como paga (R$ ${updated.valor?.toFixed(2)} — ${meio})`,
      id,
    )
    return updated
  },

  /** Reabre uma parcela (correção de baixa errada). */
  async desmarcarPago(id: string): Promise<ParcelaFinanceira> {
    const updated = await pb.collection('financeiro_parcelas').update<ParcelaFinanceira>(id, {
      status: 'aberta',
      data_pagamento: '',
      meio_pagamento: '',
      pago_por: '',
    })
    registrarLog(
      'editou',
      'financeiro',
      `Parcela ${updated.numero} reaberta (estorno da baixa)`,
      id,
    )
    return updated
  },

  /**
   * Editar parcela (mig 0098): valor e/ou vencimento, com rastro de quem/quando
   * editou. Não mexe em status nem na baixa — isso segue pelos botões próprios.
   */
  async editar(
    id: string,
    dados: { valor: number; vencimento: string },
  ): Promise<ParcelaFinanceira> {
    const updated = await pb.collection('financeiro_parcelas').update<ParcelaFinanceira>(id, {
      valor: dados.valor,
      vencimento: isoDate(dados.vencimento),
      editada_em: new Date().toISOString(),
      editada_por: usuarioAtualId(),
    })
    registrarLog(
      'editou',
      'financeiro',
      `Parcela ${updated.numero}/${updated.total_parcelas} editada (R$ ${updated.valor?.toFixed(2)}, venc. ${somenteData(updated.vencimento)})`,
      id,
    )
    return updated
  },

  /**
   * Excluir parcela — EXCLUSÃO LÓGICA (mig 0098): a parcela fica no banco com
   * rastro de quem excluiu e quando; some apenas das listagens (filtros acima).
   */
  async excluir(id: string): Promise<ParcelaFinanceira> {
    const updated = await pb.collection('financeiro_parcelas').update<ParcelaFinanceira>(id, {
      excluida_em: new Date().toISOString(),
      excluida_por: usuarioAtualId(),
    })
    registrarLog(
      'excluiu',
      'financeiro',
      `Parcela ${updated.numero}/${updated.total_parcelas} excluída (registro mantido com rastro)`,
      id,
    )
    return updated
  },

  /** Uma parcela está atrasada? Aberta com vencimento antes de hoje. */
  estaAtrasada(p: ParcelaFinanceira, hoje = hojeIso()): boolean {
    return p.status === 'aberta' && somenteData(p.vencimento) < hoje
  },

  /**
   * C2 — grava a emissão do recibo (Receita Saúde) nos campos recibo_* da
   * parcela (migração 0064). Na parcela existem EXATAMENTE estes 4 campos de
   * recibo: recibo_emitido, recibo_emitido_em, recibo_numero e
   * recibo_marcado_por — nada mais é gravado aqui.
   */
  async marcarRecibo(id: string, dados: { numero?: string }): Promise<ParcelaFinanceira> {
    const updated = await pb.collection('financeiro_parcelas').update<ParcelaFinanceira>(id, {
      recibo_emitido: true,
      recibo_emitido_em: new Date().toISOString(),
      recibo_numero: dados.numero || '',
      recibo_marcado_por: usuarioAtualId(),
    })
    registrarLog(
      'editou',
      'financeiro',
      `Recibo (Receita Saúde) emitido da parcela ${updated.numero}/${updated.total_parcelas} (R$ ${updated.valor?.toFixed(2)})`,
      id,
    )
    return updated
  },

  /** C2 — devolve a parcela para pendente de recibo (zera os 4 campos). */
  async desmarcarRecibo(id: string): Promise<ParcelaFinanceira> {
    const updated = await pb.collection('financeiro_parcelas').update<ParcelaFinanceira>(id, {
      recibo_emitido: false,
      recibo_emitido_em: '',
      recibo_numero: '',
      recibo_marcado_por: '',
    })
    registrarLog(
      'editou',
      'financeiro',
      `Marcação de recibo removida da parcela ${updated.numero}/${updated.total_parcelas}`,
      id,
    )
    return updated
  },
}

// =================== PARCELAS DE DESPESA ===================
export const parcelasDespesaService = {
  async getAll(): Promise<ParcelaDespesa[]> {
    return await pb.collection('financeiro_parcelas_despesa').getFullList<ParcelaDespesa>({
      expand: 'despesa,despesa.categoria,despesa.lancado_por,pago_por',
      sort: 'vencimento,-created',
    })
  },

  async getByDespesa(despesaId: string): Promise<ParcelaDespesa[]> {
    return await pb.collection('financeiro_parcelas_despesa').getFullList<ParcelaDespesa>({
      filter: `despesa = "${despesaId}"`,
      sort: 'numero',
    })
  },

  /** Baixa uma parcela de despesa e reabre o restante (estorno). */
  async marcarPago(
    id: string,
    meio: MeioPagamento,
    dataPagamento: string,
  ): Promise<ParcelaDespesa> {
    const updated = await pb.collection('financeiro_parcelas_despesa').update<ParcelaDespesa>(id, {
      status: 'paga',
      meio_pagamento: meio,
      data_pagamento: dataPagamento.includes('T') ? dataPagamento : dataPagamentoDe(dataPagamento),
    })
    registrarLog(
      'editou',
      'financeiro',
      `Parcela ${updated.numero}/${updated.total_parcelas} da despesa paga (R$ ${updated.valor?.toFixed(2)} — ${meio})`,
      id,
    )
    return updated
  },

  async desmarcarPago(id: string): Promise<ParcelaDespesa> {
    const updated = await pb.collection('financeiro_parcelas_despesa').update<ParcelaDespesa>(id, {
      status: 'aberta',
      meio_pagamento: '',
      data_pagamento: '',
    })
    registrarLog('editou', 'financeiro', `Parcela de despesa ${updated.numero} reaberta`, id)
    return updated
  },
}

// =================== CATEGORIAS DE DESPESA ===================
export const categoriasDespesaService = {
  async getAll(apenasAtivas = false): Promise<CategoriaDespesa[]> {
    return await pb.collection('financeiro_categorias_despesa').getFullList<CategoriaDespesa>({
      filter: apenasAtivas ? 'ativa = true' : '',
      sort: 'ordem,nome',
    })
  },

  async create(data: { nome: string; ativa?: boolean; ordem?: number }): Promise<CategoriaDespesa> {
    const created = await pb.collection('financeiro_categorias_despesa').create<CategoriaDespesa>({
      nome: data.nome.trim(),
      ativa: data.ativa ?? true,
      ordem: data.ordem ?? 99,
    })
    registrarLog('criou', 'financeiro', `Criou categoria de despesa "${created.nome}"`, created.id)
    return created
  },

  async update(id: string, data: Partial<CategoriaDespesa>): Promise<CategoriaDespesa> {
    const updated = await pb
      .collection('financeiro_categorias_despesa')
      .update<CategoriaDespesa>(id, data)
    registrarLog(
      'editou',
      'financeiro',
      `Editou categoria de despesa "${updated.nome}"`,
      updated.id,
    )
    return updated
  },

  async delete(id: string, info?: string): Promise<boolean> {
    const ok = await pb.collection('financeiro_categorias_despesa').delete(id)
    registrarLog(
      'excluiu',
      'financeiro',
      `Excluiu categoria de despesa${info ? ` "${info}"` : ` (id ${id})`}`,
      id,
    )
    return ok
  },
}

// =================== DESPESAS ===================
export const despesasService = {
  async getAll(): Promise<Despesa[]> {
    return await pb.collection('financeiro_despesas').getFullList<Despesa>({
      expand: 'categoria,lancado_por,pago_por',
      sort: 'vencimento,-created',
    })
  },

  async create(data: {
    descricao: string
    categoria?: string
    valor: number
    vencimento: string
    fornecedor?: string
    meio_pagamento?: MeioPagamento
    num_parcelas?: number
    recorrente_mensal?: boolean
  }): Promise<Despesa> {
    const numParcelas = Math.max(1, Math.min(12, Math.round(data.num_parcelas || 1)))
    const created = await pb.collection('financeiro_despesas').create<Despesa>({
      descricao: data.descricao.trim(),
      categoria: data.categoria || '',
      valor: data.valor,
      vencimento: isoDate(data.vencimento),
      status: 'aberta',
      fornecedor: (data.fornecedor || '').trim(),
      meio_pagamento: data.meio_pagamento || '',
      num_parcelas: numParcelas,
      recorrente_mensal: data.recorrente_mensal ?? false,
      lancado_por: usuarioAtualId(),
    })
    registrarLog(
      'criou',
      'financeiro',
      `Lançou despesa "${created.descricao}" de R$ ${created.valor?.toFixed(2)}${numParcelas > 1 ? ` em ${numParcelas}x` : ''}`,
      created.id,
    )

    // Parcelamento: 1x não cria filhas (a própria despesa é a parcela única).
    if (numParcelas > 1) {
      const valores = dividirEmParcelas(data.valor, numParcelas)
      const vencimentos = vencimentosParcelas(data.vencimento, numParcelas)
      for (let i = 0; i < numParcelas; i++) {
        await pb.collection('financeiro_parcelas_despesa').create<ParcelaDespesa>({
          despesa: created.id,
          numero: i + 1,
          total_parcelas: numParcelas,
          valor: valores[i],
          vencimento: isoDate(vencimentos[i]),
          status: 'aberta',
        })
      }
    }
    return created
  },

  /** Lança a despesa do mês seguinte a partir de uma recorrente paga. */
  async criarProximaRecorrencia(despesa: Despesa): Promise<Despesa> {
    // C5 — recorrência mensal no mesmo dia (31/jan → 28/29 fev), não +30 dias.
    const proximoVencimento = mesmoDiaMesSeguinte(despesa.vencimento, 1)
    return this.create({
      descricao: despesa.descricao,
      categoria: despesa.categoria,
      valor: despesa.valor,
      vencimento: proximoVencimento,
      fornecedor: despesa.fornecedor,
      meio_pagamento: despesa.meio_pagamento,
      recorrente_mensal: true,
    })
  },

  async marcarPago(id: string, meio: MeioPagamento, dataPagamento: string): Promise<Despesa> {
    const updated = await pb.collection('financeiro_despesas').update<Despesa>(id, {
      status: 'paga',
      meio_pagamento: meio,
      data_pagamento: dataPagamento.includes('T') ? dataPagamento : dataPagamentoDe(dataPagamento),
      pago_por: usuarioAtualId(),
    })
    registrarLog(
      'editou',
      'financeiro',
      `Despesa "${updated.descricao}" marcada como paga (R$ ${updated.valor?.toFixed(2)})`,
      id,
    )
    return updated
  },

  async desmarcarPago(id: string): Promise<Despesa> {
    const updated = await pb.collection('financeiro_despesas').update<Despesa>(id, {
      status: 'aberta',
      meio_pagamento: '',
      data_pagamento: '',
    })
    registrarLog('editou', 'financeiro', `Despesa "${updated.descricao}" reaberta`, id)
    return updated
  },

  async delete(id: string, info?: string): Promise<boolean> {
    const ok = await pb.collection('financeiro_despesas').delete(id)
    registrarLog(
      'excluiu',
      'financeiro',
      `Excluiu despesa${info ? ` "${info}"` : ` (id ${id})`}`,
      id,
    )
    return ok
  },
}
