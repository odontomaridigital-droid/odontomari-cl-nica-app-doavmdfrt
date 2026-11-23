/// <reference path="../pb_data/types.d.ts" />

/**
 * 0031 — Desativar usuário e proteger o papel contra auto-promoção.
 *
 * POR QUÊ (decisão do dono, 23/11/2026): "o usuário admin tem acesso e pode
 * mudar qualquer senha; os outros usuários podem mudar somente a própria senha".
 * Para isso a tela de Usuários precisa poder DESATIVAR alguém que saiu da
 * clínica sem apagar o histórico do que a pessoa fez.
 *
 * O CAMPO É `inativo`, NÃO `ativo` — de propósito:
 * o PocketBase grava `false` em todo registro existente quando um campo bool é
 * criado. Com `ativo`, os 512 pacientes continuariam intactos mas TODOS os
 * usuários da clínica nasceriam bloqueados e ninguém entraria no sistema.
 * Com `inativo`, ausente/false significa "pode entrar": ninguém é trancado por
 * acidente, e quem desativa marca `true` de forma explícita.
 *
 * TAMBÉM FECHA UM FURO: a regra de atualização era
 *   id = @request.auth.id || @request.auth.role = 'admin'
 * ou seja, qualquer pessoa autenticada podia reescrever o PRÓPRIO `role` pela
 * API e se promover a admin. Agora o próprio usuário continua editando o seu
 * registro (nome, avatar, senha), mas não pode trocar o próprio papel.
 */
migrate(
  (app) => {
    // 1) campo `inativo`
    var users = app.findCollectionByNameOrId('_pb_users_auth_')
    if (!users.fields.getByName('inativo')) {
      users.fields.add(new BoolField({ name: 'inativo' }))
      app.save(users)
    }
    var conferido = app.findCollectionByNameOrId('_pb_users_auth_').fields.getByName('inativo')
    if (!conferido) {
      throw new Error('não foi possível criar o campo inativo em users')
    }

    // 2) regra de atualização: ninguém muda o próprio papel
    var col = app.findCollectionByNameOrId('_pb_users_auth_')
    col.updateRule =
      "(@request.auth.role != 'leitura') && ( (@request.auth.id = id && @request.body.role:changed = false) || (@request.auth.role = 'admin') )"
    app.save(col)
  },
  (app) => {
    var col = app.findCollectionByNameOrId('_pb_users_auth_')
    col.updateRule =
      "(@request.auth.role != 'leitura') && (id = @request.auth.id || @request.auth.role = 'admin')"
    app.save(col)

    var users = app.findCollectionByNameOrId('_pb_users_auth_')
    if (users.fields.getByName('inativo')) {
      users.fields.removeByName('inativo')
      app.save(users)
    }
  },
)
