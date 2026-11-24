/// <reference path="../pb_data/types.d.ts" />

/**
 * 0036 — Conta TEMPORÁRIA de verificação da tela de Oportunidades.
 *
 * Só existe para eu abrir /oportunidades com um perfil que PODE editar (a conta
 * `leitura` vê a tela em modo consulta e esconde o botão). É apagada pela 0037
 * no mesmo ciclo; se a 0037 falhar, apague esta conta pelo painel.
 *
 * O papel `inativo` fica false e a senha vem de $secrets.get('TEMP_TESTE_PASSWORD')
 * — nenhuma senha em arquivo, no código ou no git. Falha de propósito se o
 * segredo não existir.
 */
migrate(
  (app) => {
    var email = 'teste.verificacao.mensagens@odontomari.invalid'
    var existente = null
    try {
      existente = app.findAuthRecordByEmail('_pb_users_auth_', email)
    } catch (e) {
      existente = null
    }
    if (existente) {
      return
    }
    var senha = $secrets.get('TEMP_TESTE_PASSWORD') || ''
    if (senha.length < 12) {
      throw new Error('segredo TEMP_TESTE_PASSWORD ausente ou curto demais')
    }
    var conta = new Record(app.findCollectionByNameOrId('_pb_users_auth_'))
    conta.setEmail(email)
    conta.setPassword(senha)
    conta.setVerified(true)
    conta.set('name', 'Teste verificação mensagens')
    conta.set('role', 'admin')
    app.save(conta)

    // prova: a conta existe e é admin
    var conf = app.findAuthRecordByEmail('_pb_users_auth_', email)
    if (conf.get('role') !== 'admin') {
      throw new Error('conta de verificação não ficou como admin')
    }
  },
  (app) => {
    try {
      app.delete(
        app.findAuthRecordByEmail(
          '_pb_users_auth_',
          'teste.verificacao.mensagens@odontomari.invalid',
        ),
      )
    } catch (e) {}
  },
)
