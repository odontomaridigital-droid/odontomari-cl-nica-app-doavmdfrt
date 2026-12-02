// Auditoria dos detalhes de pagamento (pedido da dona: "quando, o quê,
// referente a qual planejamento, quem lançou e quem deu a baixa"):
// - lancado_por em financeiro_receitas e financeiro_despesas (quem lançou)
// - pago_por em financeiro_parcelas e financeiro_parcelas_despesa (quem deu a
//   baixa) e em financeiro_despesas (baixa direta, sem parcelas)
// Idempotente: só adiciona o campo se ele ainda não existir.
// Migração 0054 já é imutável — este arquivo só muta o estado que ela criou.

migrate(
  (app) => {
    const alvos = [
      { colecao: 'financeiro_receitas', campo: 'lancado_por' },
      { colecao: 'financeiro_despesas', campo: 'lancado_por' },
      { colecao: 'financeiro_parcelas', campo: 'pago_por' },
      { colecao: 'financeiro_parcelas_despesa', campo: 'pago_por' },
      { colecao: 'financeiro_despesas', campo: 'pago_por' },
    ]
    for (const { colecao, campo } of alvos) {
      const col = app.findCollectionByNameOrId(colecao)
      if (!col.fields.getByName(campo)) {
        col.fields.add(
          new RelationField({
            name: campo,
            collectionId: '_pb_users_auth_',
            maxSelect: 1,
            cascadeDelete: false,
          }),
        )
        app.save(col)
      }
    }
  },
  (app) => {
    const alvos = [
      { colecao: 'financeiro_receitas', campo: 'lancado_por' },
      { colecao: 'financeiro_despesas', campo: 'lancado_por' },
      { colecao: 'financeiro_parcelas', campo: 'pago_por' },
      { colecao: 'financeiro_parcelas_despesa', campo: 'pago_por' },
      { colecao: 'financeiro_despesas', campo: 'pago_por' },
    ]
    for (const { colecao, campo } of alvos) {
      const col = app.findCollectionByNameOrId(colecao)
      const f = col.fields.getByName(campo)
      if (f) {
        col.fields.removeByName(campo)
        app.save(col)
      }
    }
  },
)
