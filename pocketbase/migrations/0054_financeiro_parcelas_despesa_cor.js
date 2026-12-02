migrate(
  (app) => {
    // Financeiro, parte 2: (1) a coleção de parcelas das despesas parceladas,
    // que a 0053 não chegou a criar mas o serviço já usa; (2) cor das áreas de
    // recebimento, para o dashboard destacar de onde vêm os ganhos. Ambos
    // idempotentes — a migração é no-op segura se rodar de novo.
    const despesas = app.findCollectionByNameOrId('financeiro_despesas')
    const parcelas = new Collection({
      name: 'financeiro_parcelas_despesa',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != ''",
      updateRule: "@request.auth.id != ''",
      deleteRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      fields: [
        {
          name: 'despesa',
          type: 'relation',
          collectionId: despesas.id,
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
        'CREATE INDEX idx_fin_parcelas_despesa_despesa ON financeiro_parcelas_despesa (despesa)',
        'CREATE INDEX idx_fin_parcelas_despesa_venc ON financeiro_parcelas_despesa (vencimento)',
      ],
    })
    // Nova coleção: tenta criar; se já existir (rodada anterior), só garante o
    // índice — nunca quebra o apply.
    try {
      app.save(parcelas)
    } catch (_) {
      // já existe
    }
    app
      .db()
      .newQuery(
        'CREATE INDEX IF NOT EXISTS idx_fin_parcelas_despesa_despesa ON financeiro_parcelas_despesa (despesa)',
      )
      .execute()

    const areas = app.findCollectionByNameOrId('financeiro_areas_receita')
    if (!areas.fields.getByName('cor')) {
      areas.fields.add(new TextField({ name: 'cor', max: 20 }))
    }
    app.save(areas)

    // Cores iniciais das 8 áreas semeadas (paleta fixa, uma por área).
    const CORES = {
      Cirurgia: 'vermelho',
      Prótese: 'roxo',
      Endodontia: 'azul',
      'Estética/Clareamento': 'rosa',
      Dentística: 'verde',
      'Prevenção/Limpeza': 'ciano',
      Manutenção: 'amarelo',
      Consulta: 'cinza',
    }
    const registros = app.findRecordsByFilter('financeiro_areas_receita', '', '', 500)
    for (const r of registros) {
      const cor = CORES[r.getString('nome')]
      if (cor && !r.getString('cor')) {
        r.set('cor', cor)
        app.save(r)
      }
    }
  },
  (app) => {
    const areas = app.findCollectionByNameOrId('financeiro_areas_receita')
    if (areas.fields.getByName('cor')) areas.fields.removeByName('cor')
    app.save(areas)
    // Parcelas de despesa ficam (dados reais podem existir).
  },
)
