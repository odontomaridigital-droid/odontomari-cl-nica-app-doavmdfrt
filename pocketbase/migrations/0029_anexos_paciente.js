migrate(
  (app) => {
    const pacientesCol = app.findCollectionByNameOrId('pacientes')

    // Anexos do prontuário: radiografias, fotos e PDFs, por paciente.
    // Mesmas regras da anamnese: leitura para autenticados, escrita só admin.
    const anexos = new Collection({
      name: 'anexos',
      type: 'base',
      listRule: "@request.auth.id != ''",
      viewRule: "@request.auth.id != ''",
      createRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      updateRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      deleteRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      fields: [
        {
          name: 'paciente',
          type: 'relation',
          required: true,
          collectionId: pacientesCol.id,
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'titulo', type: 'text', required: true },
        { name: 'tipo', type: 'select', maxSelect: 1, values: ['imagem', 'pdf'] },
        { name: 'arquivo', type: 'file', required: true, maxSelect: 1, maxSize: 20971520 },
        { name: 'data', type: 'date', required: true },
        { name: 'observacao', type: 'text' },
        { name: 'autor', type: 'relation', collectionId: '_pb_users_auth_', maxSelect: 1 },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE INDEX idx_anexos_paciente ON anexos (paciente)',
        'CREATE INDEX idx_anexos_data ON anexos (data)',
      ],
    })
    app.save(anexos)
  },
  (app) => {
    try {
      app.delete(app.findCollectionByNameOrId('anexos'))
    } catch (_) {}
  },
)
