/// <reference path="../pb_data/types.d.ts" />

/**
 * 0029 — Conta de LEITURA para os bots (decisão do dono, 23/11/2026).
 *
 * POR QUÊ: os bots trocavam credencial de administrador entre si a cada
 * consulta. Credencial de admin circulando é o mesmo que não ter controle.
 * O dono aprovou uma conta por projeto que só LÊ.
 *
 * O QUE MUDA:
 *   - Papel novo `leitura` no select `role` de users.
 *   - create/update/delete de TODA coleção passam a negar o papel leitura,
 *     na forma `(@request.auth.role != 'leitura') && (<regra atual>)`.
 *     Quem já escrevia continua escrevendo exatamente igual.
 *   - users: a conta de leitura vê só o próprio registro (listar usuários
 *     exporia o e-mail da equipe) e não pode editar nem apagar.
 *   - logs_auditoria fica FORA: trilha de auditoria não abre para credencial
 *     de bot que circula entre assistentes.
 *
 * SENHA: não está neste arquivo. Vem de $secrets.get('LEITURA_PASSWORD').
 */
migrate(
  (app) => {
    var papel = 'leitura'
    var email = 'leitura.odontomari@faithsystem.com.br'
    var prefixo = "(@request.auth.role != 'leitura') && ("
    var sufixo = ')'

    // 1) papel no select role, conferido após gravar
    var colUsers = app.findCollectionByNameOrId('_pb_users_auth_')
    var campoRole = colUsers.fields.getByName('role')
    if (!campoRole) {
      throw new Error('coleção users sem o campo role')
    }
    var lista = []
    var i
    for (i = 0; i < campoRole.values.length; i++) {
      lista.push(campoRole.values[i])
    }
    if (lista.indexOf(papel) === -1) {
      lista.push(papel)
      campoRole.values = lista
      app.save(colUsers)
      var conferido = app.findCollectionByNameOrId('_pb_users_auth_').fields.getByName('role')
      var achou = false
      for (i = 0; i < conferido.values.length; i++) {
        if (conferido.values[i] === papel) {
          achou = true
        }
      }
      if (!achou) {
        throw new Error('não foi possível incluir o papel leitura no select role')
      }
    }

    // 2) nega escrita ao papel leitura em todas as coleções de dados
    var nomes = [
      'tipos_atendimento',
      'pacientes',
      'configuracoes',
      'bloqueios_agenda',
      'consultas',
      'prontuarios',
      'orcamentos',
      'anamneses',
      'medicamentos',
      'receitas',
      'odontograma',
      'anamnese_modelos',
      'documentos_modelos',
      'documentos_emitidos',
      'campanhas',
      'conteudos',
      'receita_modelos',
      'procedimentos',
      'maquinas',
      'condicoes_pagamento',
      'contas_receber',
      'mensagens_automaticas',
      'envios_mensagem',
      'esterilizacoes',
      'pacotes_esterilizados',
      'monitoramentos_esterilizacao',
    ]
    for (i = 0; i < nomes.length; i++) {
      var col = app.findCollectionByNameOrId(nomes[i])
      if (col.createRule === null) {
        col.createRule = prefixo + "@request.auth.id != ''" + sufixo
      } else if (col.createRule !== '') {
        col.createRule = prefixo + col.createRule + sufixo
      } else {
        col.createRule = "@request.auth.role != 'leitura'"
      }
      if (col.updateRule === null) {
        col.updateRule = prefixo + "@request.auth.id != ''" + sufixo
      } else if (col.updateRule !== '') {
        col.updateRule = prefixo + col.updateRule + sufixo
      } else {
        col.updateRule = "@request.auth.role != 'leitura'"
      }
      if (col.deleteRule === null) {
        col.deleteRule = prefixo + "@request.auth.id != ''" + sufixo
      } else if (col.deleteRule !== '') {
        col.deleteRule = prefixo + col.deleteRule + sufixo
      } else {
        col.deleteRule = "@request.auth.role != 'leitura'"
      }
      app.save(col)
    }

    // 3) users: leitura enxerga só a si, e não escreve
    var us = app.findCollectionByNameOrId('_pb_users_auth_')
    us.listRule =
      "(@request.auth.role = 'leitura' && id = @request.auth.id) || (@request.auth.role != 'leitura' && (" +
      us.listRule +
      '))'
    us.viewRule = us.listRule
    us.updateRule = prefixo + us.updateRule + sufixo
    us.deleteRule = prefixo + us.deleteRule + sufixo
    app.save(us)

    // 4) a conta (idempotente)
    var existente = null
    try {
      existente = app.findAuthRecordByEmail('_pb_users_auth_', email)
    } catch (e) {
      existente = null
    }
    if (!existente) {
      var senha = $secrets.get('LEITURA_PASSWORD') || ''
      if (senha.length < 16) {
        throw new Error('segredo LEITURA_PASSWORD ausente ou curto demais')
      }
      var conta = new Record(app.findCollectionByNameOrId('_pb_users_auth_'))
      conta.setEmail(email)
      conta.setPassword(senha)
      conta.setVerified(true)
      conta.set('name', 'Leitura - Odontomari (bots)')
      conta.set('role', papel)
      app.save(conta)
    }
  },
  (app) => {
    var papel = 'leitura'
    var email = 'leitura.odontomari@faithsystem.com.br'
    var prefixo = "(@request.auth.role != 'leitura') && ("

    try {
      app.delete(app.findAuthRecordByEmail('_pb_users_auth_', email))
    } catch (e) {}

    function desnegar(r) {
      if (r === null) {
        return null
      }
      if (r === "@request.auth.role != 'leitura'") {
        return ''
      }
      if (r.indexOf(prefixo) === 0) {
        return r.substring(prefixo.length, r.length - 1)
      }
      return r
    }

    var nomes = [
      'tipos_atendimento',
      'pacientes',
      'configuracoes',
      'bloqueios_agenda',
      'consultas',
      'prontuarios',
      'orcamentos',
      'anamneses',
      'medicamentos',
      'receitas',
      'odontograma',
      'anamnese_modelos',
      'documentos_modelos',
      'documentos_emitidos',
      'campanhas',
      'conteudos',
      'receita_modelos',
      'procedimentos',
      'maquinas',
      'condicoes_pagamento',
      'contas_receber',
      'mensagens_automaticas',
      'envios_mensagem',
      'esterilizacoes',
      'pacotes_esterilizados',
      'monitoramentos_esterilizacao',
    ]
    var i
    for (i = 0; i < nomes.length; i++) {
      var col = app.findCollectionByNameOrId(nomes[i])
      col.createRule = desnegar(col.createRule)
      col.updateRule = desnegar(col.updateRule)
      col.deleteRule = desnegar(col.deleteRule)
      app.save(col)
    }

    var us = app.findCollectionByNameOrId('_pb_users_auth_')
    us.listRule = "@request.auth.id != ''"
    us.viewRule = "@request.auth.id != ''"
    us.updateRule = desnegar(us.updateRule)
    us.deleteRule = desnegar(us.deleteRule)
    app.save(us)

    var campoRole = us.fields.getByName('role')
    if (campoRole) {
      var restantes = []
      for (i = 0; i < campoRole.values.length; i++) {
        if (campoRole.values[i] !== papel) {
          restantes.push(campoRole.values[i])
        }
      }
      campoRole.values = restantes
      app.save(us)
    }
  },
)
