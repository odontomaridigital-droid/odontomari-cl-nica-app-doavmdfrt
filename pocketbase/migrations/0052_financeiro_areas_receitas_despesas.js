migrate(
  (app) => {
    // Financeiro da clínica: áreas de receita, receitas com parcelas, categorias
    // de despesa e despesas. Áreas vêm preenchidas pelo sistema (como os
    // procedimentos) e ficam editáveis em Configurações.
    //
    // Receita tem parcelas (1x–12x) e o status da receita é DERIVADO das parcelas:
    // aberta enquanto houver parcela aberta, paga quando todas forem pagas.
    // Regras de acesso: leitura/escrita para quem estiver autenticado, como no
    // restante do app (recepção pode lançar e marcar pago — decisão da dona).

    const REGRAS_FIN = {
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
    }

    const AREAS_SEED = [
      { nome: 'Cirurgia', ordem: 1 },
      { nome: 'Prótese', ordem: 2 },
      { nome: 'Endodontia', ordem: 3 },
      { nome: 'Estética/Clareamento', ordem: 4 },
      { nome: 'Dentística', ordem: 5 },
      { nome: 'Prevenção/Limpeza', ordem: 6 },
      { nome: 'Manutenção', ordem: 7 },
      { nome: 'Consulta', ordem: 8 },
    ]

    const CATEGORIAS_SEED = [
      { nome: 'Materiais', ordem: 1 },
      { nome: 'Laboratório', ordem: 2 },
      { nome: 'Aluguel', ordem: 3 },
      { nome: 'Folha', ordem: 4 },
      { nome: 'Impostos', ordem: 5 },
      { nome: 'Outros', ordem: 6 },
    ]

    // ============ 1. Áreas de receita (contas a receber) ============
    const areas = new Collection({
      name: 'financeiro_areas_receita',
      type: 'base',
      ...REGRAS_FIN,
      fields: [
        { name: 'nome', type: 'text', required: true, max: 120 },
        { name: 'ativa', type: 'bool' },
        { name: 'ordem', type: 'number', onlyInt: true, min: 0 },
        { name: 'created', type: 'autodate', onCreate: true },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_fin_areas_ordem ON financeiro_areas_receita (ordem)'],
    })
    app.save(areas)

    // ============ 2. Receitas ============
    const receitas = new Collection({
      name: 'financeiro_receitas',
      type: 'base',
      ...REGRAS_FIN,
      fields: [
        {
          name: 'paciente',
          type: 'relation',
          collectionId: app.findCollectionByNameOrId('pacientes').id,
          maxSelect: 1,
          cascadeDelete: false,
        },
        {
          // Planejamento de origem (opcional) — a coleção interna segue com o nome
          // histórico "orcamentos".
          name: 'orcamento',
          type: 'relation',
          collectionId: app.findCollectionByNameOrId('orcamentos').id,
          maxSelect: 1,
          cascadeDelete: false,
        },
        {
          name: 'area',
          type: 'relation',
          collectionId: areas.id,
          maxSelect: 1,
          cascadeDelete: false,
        },
        { name: 'descricao', type: 'text', required: true, max: 300 },
        { name: 'valor_total', type: 'number', required: false, min: 0 },
        { name: 'num_parcelas', type: 'number', onlyInt: true, min: 1, max: 12 },
        {
          name: 'meio_pagamento',
          type: 'select',
          required: true,
          maxSelect: 1,
          values: ['dinheiro', 'pix', 'cartao_credito', 'cartao_debito', 'cheque', 'boleto'],
        },
        { name: 'observacoes', type: 'text' },
        { name: 'created', type: 'autodate', onCreate: true },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_fin_receitas_paciente ON financeiro_receitas (paciente)',
        'CREATE INDEX idx_fin_receitas_orcamento ON financeiro_receitas (orcamento)',
        'CREATE INDEX idx_fin_receitas_area ON financeiro_receitas (area)',
        'CREATE INDEX idx_fin_receitas_created ON financeiro_receitas (created)',
      ],
    })
    app.save(receitas)

    // ============ 3. Parcelas das receitas ============
    const parcelas = new Collection({
      name: 'financeiro_parcelas',
      type: 'base',
      ...REGRAS_FIN,
      fields: [
        {
          name: 'receita',
          type: 'relation',
          collectionId: receitas.id,
          maxSelect: 1,
          cascadeDelete: true,
        },
        { name: 'numero', type: 'number', onlyInt: true, required: true, min: 1, max: 12 },
        { name: 'total_parcelas', type: 'number', onlyInt: true, required: true, min: 1, max: 12 },
        { name: 'valor', type: 'number', required: false, min: 0 },
        { name: 'vencimento', type: 'date', required: true },
        {
          name: 'status',
          type: 'select',
          required: true,
          maxSelect: 1,
          values: ['aberta', 'paga'],
        },
        { name: 'data_pagamento', type: 'date' },
        {
          name: 'meio_pagamento',
          type: 'select',
          maxSelect: 1,
          values: ['dinheiro', 'pix', 'cartao_credito', 'cartao_debito', 'cheque', 'boleto'],
        },
        { name: 'created', type: 'autodate', onCreate: true },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_fin_parcelas_receita ON financeiro_parcelas (receita)',
        'CREATE INDEX idx_fin_parcelas_venc ON financeiro_parcelas (vencimento)',
        'CREATE INDEX idx_fin_parcelas_status ON financeiro_parcelas (status)',
      ],
    })
    app.save(parcelas)

    // ============ 4. Categorias de despesa ============
    const categorias = new Collection({
      name: 'financeiro_categorias_despesa',
      type: 'base',
      ...REGRAS_FIN,
      fields: [
        { name: 'nome', type: 'text', required: true, max: 120 },
        { name: 'ativa', type: 'bool' },
        { name: 'ordem', type: 'number', onlyInt: true, min: 0 },
        { name: 'created', type: 'autodate', onCreate: true },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: ['CREATE INDEX idx_fin_categorias_ordem ON financeiro_categorias_despesa (ordem)'],
    })
    app.save(categorias)

    // ============ 5. Despesas ============
    const despesas = new Collection({
      name: 'financeiro_despesas',
      type: 'base',
      ...REGRAS_FIN,
      fields: [
        { name: 'descricao', type: 'text', required: true, max: 300 },
        {
          name: 'categoria',
          type: 'relation',
          collectionId: categorias.id,
          maxSelect: 1,
          cascadeDelete: false,
        },
        { name: 'valor', type: 'number', required: false, min: 0 },
        { name: 'vencimento', type: 'date', required: true },
        {
          name: 'status',
          type: 'select',
          required: true,
          maxSelect: 1,
          values: ['aberta', 'paga'],
        },
        { name: 'data_pagamento', type: 'date' },
        {
          name: 'meio_pagamento',
          type: 'select',
          maxSelect: 1,
          values: ['dinheiro', 'pix', 'cartao_credito', 'cartao_debito', 'cheque', 'boleto'],
        },
        // Recorrente mensal: quando paga, a tela oferece lançar o próximo mês.
        { name: 'recorrente_mensal', type: 'bool' },
        { name: 'created', type: 'autodate', onCreate: true },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_fin_despesas_vencimento ON financeiro_despesas (vencimento)',
        'CREATE INDEX idx_fin_despesas_status ON financeiro_despesas (status)',
      ],
    })
    app.save(despesas)

    // ============ 6. Sementes idempotentes ============
    for (const a of AREAS_SEED) {
      try {
        app.findFirstRecordByData('financeiro_areas_receita', 'nome', a.nome)
      } catch (_) {
        const rec = new Record(areas)
        rec.set('nome', a.nome)
        rec.set('ativa', true)
        rec.set('ordem', a.ordem)
        app.save(rec)
      }
    }

    for (const c of CATEGORIAS_SEED) {
      try {
        app.findFirstRecordByData('financeiro_categorias_despesa', 'nome', c.nome)
      } catch (_) {
        const rec = new Record(categorias)
        rec.set('nome', c.nome)
        rec.set('ativa', true)
        rec.set('ordem', c.ordem)
        app.save(rec)
      }
    }
  },
  (app) => {
    // down
  },
)
