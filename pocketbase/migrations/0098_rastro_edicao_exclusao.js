/// <reference path="../pb_data/types.d.ts" />
/**
 * 0098 — Rastro de edição/cancelamento/exclusão por registro (pedido da dentista).
 * Aditiva: só cria campos opcionais; receitas já tem excluida_em/excluida_por (0096).
 */
migrate(
  (app) => {
    const usersId = '_pb_users_auth_'

    const rastroEdicao = () => [
      new DateField({ name: 'editada_em' }),
      new RelationField({ name: 'editada_por', collectionId: usersId, maxSelect: 1 }),
    ]
    const rastroExclusao = () => [
      new DateField({ name: 'excluida_em' }),
      new RelationField({ name: 'excluida_por', collectionId: usersId, maxSelect: 1 }),
    ]

    const add = (nomeColecao, campos) => {
      const c = app.findCollectionByNameOrId(nomeColecao)
      for (const campo of campos) {
        if (c.fields.getByName(campo.name)) continue
        c.fields.add(campo)
      }
      app.save(c)
    }

    // 1. Evolução clínica: cancelamento lógico (registro médico nunca some)
    add('prontuarios', [
      new DateField({ name: 'cancelada_em' }),
      new RelationField({ name: 'cancelada_por', collectionId: usersId, maxSelect: 1 }),
    ])

    // 2. Anamnese: editar + excluir
    add('anamneses', [...rastroEdicao(), ...rastroExclusao()])

    // 4. Pedidos de exame: editar + excluir
    add('pedidos_exame', [...rastroEdicao(), ...rastroExclusao()])

    // 5. Documentos: editar + excluir
    add('documentos_emitidos', [...rastroEdicao(), ...rastroExclusao()])

    // 6. Financeiro do prontuário (parcelas de recebimento): editar + excluir
    add('financeiro_parcelas', [...rastroEdicao(), ...rastroExclusao()])

    // 7. Anexos: só excluir
    add('anexos', [...rastroExclusao()])
  },
  (app) => {
    const rm = (nomeColecao, nomes) => {
      const c = app.findCollectionByNameOrId(nomeColecao)
      for (const n of nomes) {
        if (c.fields.getByName(n)) c.fields.removeByName(n)
      }
      app.save(c)
    }
    rm('prontuarios', ['cancelada_em', 'cancelada_por'])
    rm('anamneses', ['editada_em', 'editada_por', 'excluida_em', 'excluida_por'])
    rm('pedidos_exame', ['editada_em', 'editada_por', 'excluida_em', 'excluida_por'])
    rm('documentos_emitidos', ['editada_em', 'editada_por', 'excluida_em', 'excluida_por'])
    rm('financeiro_parcelas', ['editada_em', 'editada_por', 'excluida_em', 'excluida_por'])
    rm('anexos', ['excluida_em', 'excluida_por'])
  },
)
