migrate(
  (app) => {
    // Condições de Recebimento no Planejamento (12/2026): desconto (tipo +
    // valor), a condição de recebimento como TEXTO escolhido na hora e o
    // total geral já com o desconto. Campos novos, todos opcionais —
    // planejamento antigo continua abrindo com o total simples dos itens.
    const col = app.findCollectionByNameOrId('orcamentos')
    if (!col.fields.getByName('desconto_tipo')) {
      col.fields.add(
        new SelectField({
          name: 'desconto_tipo',
          maxSelect: 1,
          values: ['percentual', 'valor'],
        }),
      )
    }
    if (!col.fields.getByName('desconto_valor')) {
      col.fields.add(new NumberField({ name: 'desconto_valor', min: 0 }))
    }
    if (!col.fields.getByName('condicao_recebimento')) {
      col.fields.add(new TextField({ name: 'condicao_recebimento', max: 200 }))
    }
    if (!col.fields.getByName('total_geral')) {
      col.fields.add(new NumberField({ name: 'total_geral', min: 0 }))
    }
    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('orcamentos')
    col.fields.removeByName('desconto_tipo')
    col.fields.removeByName('desconto_valor')
    col.fields.removeByName('condicao_recebimento')
    col.fields.removeByName('total_geral')
    app.save(col)
  },
)
