migrate(
  (app) => {
    // Contas a Pagar: fornecedor da despesa (texto livre, para consulta e
    // WhatsApp) e parcelamento (a despesa-pai guarda o total; as filhas, o
    // vencimento de cada parcela). Campos opcionais e idempotentes — a
    // migração é no-op segura se rodar de novo.
    const despesas = app.findCollectionByNameOrId('financeiro_despesas')

    if (!despesas.fields.getByName('fornecedor')) {
      despesas.fields.add(new TextField({ name: 'fornecedor', max: 160 }))
    }
    if (!despesas.fields.getByName('despesa_pai')) {
      despesas.fields.add(
        new RelationField({
          name: 'despesa_pai',
          collectionId: despesas.id,
          maxSelect: 1,
          cascadeDelete: false,
        }),
      )
    }
    if (!despesas.fields.getByName('valor_total')) {
      despesas.fields.add(new NumberField({ name: 'valor_total', min: 0 }))
    }
    if (!despesas.fields.getByName('num_parcelas')) {
      despesas.fields.add(new NumberField({ name: 'num_parcelas', onlyInt: true, min: 1, max: 12 }))
    }

    app.save(despesas)

    app
      .db()
      .newQuery(
        'CREATE INDEX IF NOT EXISTS idx_fin_despesas_pai ON financeiro_despesas (despesa_pai)',
      )
      .execute()
    app
      .db()
      .newQuery(
        'CREATE INDEX IF NOT EXISTS idx_fin_despesas_data_pag ON financeiro_despesas (data_pagamento)',
      )
      .execute()
  },
  (app) => {
    const despesas = app.findCollectionByNameOrId('financeiro_despesas')
    for (const f of ['fornecedor', 'despesa_pai', 'valor_total', 'num_parcelas']) {
      if (despesas.fields.getByName(f)) despesas.fields.removeByName(f)
    }
    app.save(despesas)
  },
)
