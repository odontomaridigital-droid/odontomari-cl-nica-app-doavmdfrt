/**
 * 0100 — preferencias_tour: guardo, POR USUÁRIO, as telas cujo passo a passo
 * (tour guiado) já foi visto.
 *
 * POR QUE EXISTE: o tour guardava "já vi" só no localStorage do navegador.
 * Em máquina compartilhada (recepção e dentista no mesmo computador) o estado
 * era do DISPOSITIVO, não da pessoa — e em navegador restrito sem localStorage
 * o tour voltava TODA vez que a tela abria. Agora é um registro no PocketBase
 * por usuário + tela, com índice único impedindo duplicidade.
 *
 * O frontend continua com o localStorage como cache de PRIMEIRA LEITURA
 * (ver src/services/tours.ts): quem já viu num dispositivo não reabre lá
 * mesmo sem internet; ao marcar como visto, grava no servidor E no cache.
 *
 * Regras de acesso: cada usuário lê e escreve SOMENTE os seus registros
 * (usuario = @request.auth.id em todas as operações).
 */
migrate(
  (app) => {
    // Idempotente por nome: se já existe (replay de cópia do projeto), sai.
    try {
      app.findCollectionByNameOrId('preferencias_tour')
      return
    } catch (_) {
      // não existe — cria abaixo
    }

    const collection = new Collection({
      name: 'preferencias_tour',
      type: 'base',
      listRule: "@request.auth.id != '' && usuario = @request.auth.id",
      viewRule: "@request.auth.id != '' && usuario = @request.auth.id",
      createRule: "@request.auth.id != '' && usuario = @request.auth.id",
      updateRule: "@request.auth.id != '' && usuario = @request.auth.id",
      deleteRule: "@request.auth.id != '' && usuario = @request.auth.id",
      fields: [
        {
          name: 'usuario',
          type: 'relation',
          required: true,
          collectionId: '_pb_users_auth_',
          cascadeDelete: true,
          maxSelect: 1,
        },
        { name: 'tela', type: 'text', required: true, min: 1, max: 60 },
        { name: 'visto_em', type: 'date', required: true },
        { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
        { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
      ],
      indexes: [
        'CREATE UNIQUE INDEX idx_preferencias_tour_usuario_tela ON preferencias_tour (usuario, tela)',
      ],
    })
    app.save(collection)
  },
  (app) => {
    try {
      const collection = app.findCollectionByNameOrId('preferencias_tour')
      app.delete(collection)
    } catch (_) {
      // nada a reverter
    }
  },
)
