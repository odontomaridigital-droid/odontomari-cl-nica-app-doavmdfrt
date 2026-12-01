migrate(
  (app) => {
    // Correções de interpretação da IA de ditado: pares "o que a dentista fala /
    // o que a IA escreveu errado" → "como a IA deve entender de agora em diante".
    // Mesmas regras das configurações: leitura para autenticados, escrita só admin.
    const correcoes = new Collection({
      name: 'correcoes_ia',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      updateRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      deleteRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      fields: [
        { name: 'texto_dito', type: 'text', required: true },
        { name: 'entendimento_correto', type: 'text', required: true },
        { name: 'ativo', type: 'bool' },
        { name: 'autor', type: 'relation', collectionId: '_pb_users_auth_', maxSelect: 1 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_correcoes_ia_ativo ON correcoes_ia (ativo)',
        'CREATE INDEX idx_correcoes_ia_created ON correcoes_ia (created)',
      ],
    })
    app.save(correcoes)
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId('correcoes_ia'))
    } catch (_) {}
  },
)
