// 0090 — Solicitação de Exame Radiográfico (rodada 1 da especificação).
//
// Cria a coleção pedidos_exame e acrescenta:
//   - users.assinatura (imagem do punho da DENTISTA — cada profissional assina
//     com o próprio punho; NÃO vai para configuracoes);
//   - configuracoes.dentista_titulo ('Dr.' | 'Dra.' — usado no PDF e na mensagem).
//
// NÃO existe campo 'categoria': o pedido não é "de radiografia" nem "de
// tomografia" — o tipo mora DENTRO de cada exame da lista json `exames`
// (regras por tipo em src/lib/examesRadiografia.ts).
//
// O campo pdf é PROTEGIDO (mesmo padrão da 0058/0077): se o PDF ficasse num
// endereço público do armazenamento, a expiração do link seria decorativa —
// quem tivesse o endereço do arquivo continuaria abrindo depois do vencimento.
// O JSVM não garante a opção `protected` no construtor do FileField: ela é
// atribuída DEPOIS de criar o campo (padrão da 0077).
//
// Índices: nome de índice no SQLite é GLOBAL (não por tabela). A 1ª tentativa
// morreu com "index definition already exists" porque reutilizou nomes curtos
// já usados por outras coleções. Aqui os índices nascem com prefixo exclusivo
// idx_odontomari_pex_*, criados por SQL bruto com IF NOT EXISTS (idempotente).
//
// Nota white label: instância single-clínica — a coleção `clinicas` não existe
// e todo o banco já É o filtro da clínica, por isso não há clinica_id.
migrate(
  (app) => {
    // ===== coleção pedidos_exame =====
    let col = null
    try {
      col = app.findCollectionByNameOrId('pedidos_exame')
    } catch (_) {
      col = null
    }
    if (!col) {
      const pacientes = app.findCollectionByNameOrId('pacientes')
      const users = app.findCollectionByNameOrId('_pb_users_auth_')

      col = new Collection({ type: 'base', name: 'pedidos_exame' })

      col.fields.add(
        new RelationField({
          name: 'paciente',
          collectionId: pacientes.id,
          maxSelect: 1,
          required: true,
        }),
      )
      col.fields.add(
        new RelationField({
          name: 'dentista',
          collectionId: users.id,
          maxSelect: 1,
          required: true,
        }),
      )
      // Lista dos exames: [{ exame, dentes: [], regiao: '' }].
      col.fields.add(new JSONField({ name: 'exames', maxSize: 2000000, required: true }))
      col.fields.add(new TextField({ name: 'hipotese', max: 5000 }))
      col.fields.add(new TextField({ name: 'urgencia', max: 20 }))
      // novo | enviado | resultado_recebido — texto livre para não exigir
      // migração nova a cada estado novo do fluxo.
      col.fields.add(new TextField({ name: 'status', max: 40 }))
      const pdfField = new FileField({
        name: 'pdf',
        maxSelect: 1,
        maxSize: 10485760, // 10 MB
        mimeTypes: ['application/pdf'],
      })
      pdfField.protected = true
      col.fields.add(pdfField)
      col.fields.add(new TextField({ name: 'codigo_link', max: 100 }))
      col.fields.add(new DateField({ name: 'link_expira_em' }))
      col.fields.add(new DateField({ name: 'enviado_em' }))
      col.fields.add(new NumberField({ name: 'envios', onlyInt: true }))
      // 'digital' (punho cadastrado) | 'manuscrita' (assinado depois de impresso)
      col.fields.add(new TextField({ name: 'assinatura_tipo', max: 40 }))
      const anexoField = new FileField({
        name: 'anexo_resultado',
        maxSelect: 1,
        maxSize: 20971520, // 20 MB
        mimeTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
      })
      col.fields.add(anexoField)
      col.fields.add(new DateField({ name: 'resultado_em' }))

      col.listRule = "@request.auth.id != ''"
      col.viewRule = "@request.auth.id != ''"
      col.createRule = "@request.auth.role = 'admin' || @request.auth.role = 'recepcao'"
      col.updateRule = "@request.auth.role = 'admin' || @request.auth.role = 'recepcao'"
      col.deleteRule = "@request.auth.role = 'admin'"

      app.save(col)

      // Índices por SQL bruto, prefixo exclusivo (global no SQLite).
      app
        .db()
        .newQuery(
          'CREATE INDEX IF NOT EXISTS `idx_odontomari_pex_paciente` ON `pedidos_exame` (`paciente`)',
        )
        .execute()
      app
        .db()
        .newQuery(
          'CREATE INDEX IF NOT EXISTS `idx_odontomari_pex_codigo` ON `pedidos_exame` (`codigo_link`)',
        )
        .execute()
    }

    // ===== users.assinatura =====
    let users = null
    try {
      users = app.findCollectionByNameOrId('_pb_users_auth_')
    } catch (_) {
      users = null
    }
    if (users) {
      let campoAssinatura = null
      try {
        campoAssinatura = users.fields.getByName('assinatura')
      } catch (_) {
        campoAssinatura = null
      }
      if (!campoAssinatura) {
        users.fields.add(
          new FileField({
            name: 'assinatura',
            maxSelect: 1,
            maxSize: 5242880, // 5 MB
            mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
          }),
        )
        app.save(users)
      }
    }

    // ===== configuracoes.dentista_titulo =====
    let config = null
    try {
      config = app.findCollectionByNameOrId('configuracoes')
    } catch (_) {
      config = null
    }
    if (config) {
      let campoTitulo = null
      try {
        campoTitulo = config.fields.getByName('dentista_titulo')
      } catch (_) {
        campoTitulo = null
      }
      if (!campoTitulo) {
        config.fields.add(new TextField({ name: 'dentista_titulo', max: 10 }))
        app.save(config)
      }
    }
  },
  (app) => {
    // Reverso: remove a coleção nova, os índices e os campos acrescentados.
    try {
      const col = app.findCollectionByNameOrId('pedidos_exame')
      app.delete(col)
    } catch (_) {
      // não existe — nada a fazer
    }
    try {
      app.db().newQuery('DROP INDEX IF EXISTS `idx_odontomari_pex_paciente`').execute()
      app.db().newQuery('DROP INDEX IF EXISTS `idx_odontomari_pex_codigo`').execute()
    } catch (_) {}
    try {
      const users = app.findCollectionByNameOrId('_pb_users_auth_')
      let f = null
      try {
        f = users.fields.getByName('assinatura')
      } catch (_) {
        f = null
      }
      if (f) {
        users.fields.removeByName('assinatura')
        app.save(users)
      }
    } catch (_) {}
    try {
      const config = app.findCollectionByNameOrId('configuracoes')
      let f = null
      try {
        f = config.fields.getByName('dentista_titulo')
      } catch (_) {
        f = null
      }
      if (f) {
        config.fields.removeByName('dentista_titulo')
        app.save(config)
      }
    } catch (_) {}
  },
)
