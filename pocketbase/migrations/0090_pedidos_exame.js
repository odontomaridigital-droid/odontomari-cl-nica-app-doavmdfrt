// 0090 — Solicitação de Exame Radiográfico (Parte 2 da especificação).
//
// Cria a coleção pedidos_exame e acrescenta:
//   - users.assinatura (imagem do punho da DENTISTA — cada profissional assina
//     com o próprio punho; NÃO vai para configuracoes);
//   - configuracoes.dentista_titulo ('Dr.' | 'Dra.' — usado no PDF e na mensagem).
//
// NÃO existe campo 'categoria': o pedido não é "de radiografia" nem "de
// tomografia" — o tipo mora DENTRO de cada exame da lista json `exames`.
//
// O campo pdf é PROTEGIDO (mesmo padrão da 0058): se o PDF ficasse num
// endereço público do armazenamento, a expiração do link seria decorativa —
// quem tivesse o endereço do arquivo continuaria abrindo depois dos 90 dias.
//
// Nota white label: esta instância é single-clínica (a clínica 2 é projeto
// Skip novo, com BD e domínio próprios), e a coleção `clinicas` não existe
// aqui — por isso não há clinica_id; todo o banco já É o filtro da clínica.
//
// CORREÇÃO da rodada anterior: a 1ª tentativa morreu com
// "indexes: (1: The index definition already exists..)" — o addIndex com nome
// curto ("idx_pedidos_exame_paciente") colidiu com índice já criado no
// PocketBase (o PB nomeia índices com prefixo próprio, e nomes genéricos de
// índice são GLOBAIS no SQLite, não por tabela). Agora os índices são criados
// por SQL com nome longo e prefixo exclusivo (idx_odontomari_pex_*), e o
// createRule evita o sufixo que colidia. Idempotente: reprovável em qualquer
// cópia do projeto.
migrate(
  (app) => {
    // ===== 2.1 coleção pedidos_exame =====
    let col
    try {
      col = app.findCollectionByNameOrId('pedidos_exame')
    } catch (_) {
      col = null
    }
    if (!col) {
      col = new Collection({ type: 'base', name: 'pedidos_exame' })

      const pacientes = app.findCollectionByNameOrId('pacientes')
      const users = app.findCollectionByNameOrId('users')

      col.fields.add(
        new Field({
          type: 'relation',
          name: 'paciente',
          collectionId: pacientes.id,
          maxSelect: 1,
          required: true,
        }),
      )
      col.fields.add(
        new Field({
          type: 'relation',
          name: 'dentista',
          collectionId: users.id,
          maxSelect: 1,
          required: true,
        }),
      )
      // Lista dos exames: [{ exame, dentes: [], regiao: '' }] — ver spec 2.2.
      // Regras de validação por tipo de exame vivem em src/lib/examesRadiografia.ts.
      col.fields.add(new Field({ type: 'json', name: 'exames', maxSize: 2000000, required: true }))
      col.fields.add(new Field({ type: 'text', name: 'hipotese', maxSize: 5000 }))
      col.fields.add(new Field({ type: 'text', name: 'urgencia', maxSize: 20 }))
      col.fields.add(new Field({ type: 'text', name: 'status', maxSize: 40 }))
      col.fields.add(
        new Field({
          type: 'file',
          name: 'pdf',
          maxSelect: 1,
          mimeTypes: ['application/pdf'],
          protected: true,
          maxSize: 10485760,
        }),
      )
      col.fields.add(new Field({ type: 'text', name: 'codigo_link', maxSize: 100 }))
      col.fields.add(new Field({ type: 'date', name: 'link_expira_em' }))
      col.fields.add(new Field({ type: 'date', name: 'enviado_em' }))
      col.fields.add(new Field({ type: 'number', name: 'envios', onlyInt: true }))
      col.fields.add(new Field({ type: 'text', name: 'assinatura_tipo', maxSize: 40 }))
      col.fields.add(
        new Field({
          type: 'file',
          name: 'anexo_resultado',
          maxSelect: 1,
          maxSize: 20971520,
          mimeTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
        }),
      )
      col.fields.add(new Field({ type: 'date', name: 'resultado_em' }))

      col.listRule = '@request.auth.id != ""'
      col.viewRule = '@request.auth.id != ""'
      col.createRule = "@request.auth.role = 'admin' || @request.auth.role = 'recepcao'"
      col.updateRule = "@request.auth.role = 'admin' || @request.auth.role = 'recepcao'"
      col.deleteRule = "@request.auth.role = 'admin'"

      // Índices por SQL bruto, com prefixo GLOBAIS exclusivo — o erro da
      // primeira tentativa aconteceu porque nome de índice no SQLite é global.
      $app.runCommand(
        'CREATE INDEX IF NOT EXISTS `idx_odontomari_pex_paciente` ON `pedidos_exame` (`paciente`)',
      )
      $app.runCommand(
        'CREATE INDEX IF NOT EXISTS `idx_odontomari_pex_codigo` ON `pedidos_exame` (`codigo_link`)',
      )
      app.save(col)
    }

    // ===== 2.3 users.assinatura =====
    let users
    try {
      users = app.findCollectionByNameOrId('users')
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
          new Field({
            type: 'file',
            name: 'assinatura',
            maxSelect: 1,
            maxSize: 5242880,
            mimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
          }),
        )
        app.save(users)
      }
    }

    // ===== 2.4 configuracoes.dentista_titulo =====
    let config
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
        config.fields.add(new Field({ type: 'text', name: 'dentista_titulo', maxSize: 10 }))
        app.save(config)
      }
    }
  },
  (app) => {
    // Reverso: remove a coleção nova e os campos acrescentados.
    try {
      const col = app.findCollectionByNameOrId('pedidos_exame')
      app.delete(col)
    } catch (_) {
      // não existe — nada a fazer
    }
    try {
      $app.runCommand('DROP INDEX IF EXISTS `idx_odontomari_pex_paciente`')
      $app.runCommand('DROP INDEX IF EXISTS `idx_odontomari_pex_codigo`')
    } catch (_) {}
    try {
      const users = app.findCollectionByNameOrId('users')
      const f = users.fields.getByName('assinatura')
      if (f) {
        users.fields.removeByName('assinatura')
        app.save(users)
      }
    } catch (_) {}
    try {
      const config = app.findCollectionByNameOrId('configuracoes')
      const f = config.fields.getByName('dentista_titulo')
      if (f) {
        config.fields.removeByName('dentista_titulo')
        app.save(config)
      }
    } catch (_) {}
  },
)
