// Assinatura do paciente em tela (Item 1).
// O traço vira uma imagem (PNG base64) guardada junto do documento que o
// paciente confirma: Planejamento de Tratamento (aceite), anamnese e
// documentos/termos. Conformidade com o Código de Ética Odontológico.
//
// Em cada uma das três coleções:
//   assinatura_imagem  → PNG em data URL (base64), fundo branco
//   assinatura_data    → data/hora em que o paciente assinou
//   assinatura_paciente→ nome do paciente como aparecia na assinatura
//   assinatura_por     → usuário que registrou (recepção ou dentista)
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('_pb_users_auth_')

    const colecoes = ['orcamentos', 'anamneses', 'documentos_emitidos']

    for (const nome of colecoes) {
      const col = app.findCollectionByNameOrId(nome)

      if (!col.fields.getByName('assinatura_imagem')) {
        col.fields.add(
          new TextField({
            name: 'assinatura_imagem',
            maxSize: 900000, // ~600 KB de base64 — PNG comprimido do canvas
          }),
        )
      }
      if (!col.fields.getByName('assinatura_data')) {
        col.fields.add(new DateField({ name: 'assinatura_data' }))
      }
      if (!col.fields.getByName('assinatura_paciente')) {
        col.fields.add(new TextField({ name: 'assinatura_paciente', max: 200 }))
      }
      if (!col.fields.getByName('assinatura_por')) {
        col.fields.add(
          new RelationField({
            name: 'assinatura_por',
            collectionId: users.id,
            maxSelect: 1,
            cascadeDelete: false,
          }),
        )
      }

      app.save(col)
    }
  },
  (app) => {
    try {
      for (const nome of ['orcamentos', 'anamneses', 'documentos_emitidos']) {
        const col = app.findCollectionByNameOrId(nome)
        col.fields.removeByName('assinatura_imagem')
        col.fields.removeByName('assinatura_data')
        col.fields.removeByName('assinatura_paciente')
        col.fields.removeByName('assinatura_por')
        app.save(col)
      }
    } catch (_) {}
  },
)
