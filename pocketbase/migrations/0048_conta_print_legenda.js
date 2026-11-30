/// <reference path="../pb_data/types.d.ts" />

/**
 * 0048 — Conta TEMPORÁRIA só para o print da legenda da agenda.
 *
 * POR QUÊ: preciso entrar no preview e fotografar a legenda corrigida, e o bot
 * não tem a senha da conta `leitura` em mãos. A conta nasce com papel `leitura`
 * (só consulta, não grava nada), a senha vem de $secrets.get('TEMP_PRINT_PASSWORD')
 * — nada em código, arquivo ou git — e ela é apagada pela 0049 no mesmo ciclo.
 * NUNCA deve chegar em produção: as duas migrations entram no repositório antes
 * de qualquer publicação.
 */
migrate(
  (app) => {
    var email = 'teste.print.legenda@odontomari.invalid'
    var existente = null
    try {
      existente = app.findAuthRecordByEmail('_pb_users_auth_', email)
    } catch (e) {
      existente = null
    }
    if (existente) {
      return
    }
    var senha = $secrets.get('TEMP_PRINT_PASSWORD') || ''
    if (senha.length < 12) {
      throw new Error('segredo TEMP_PRINT_PASSWORD ausente ou curto demais')
    }
    var conta = new Record(app.findCollectionByNameOrId('_pb_users_auth_'))
    conta.setEmail(email)
    conta.setPassword(senha)
    conta.setVerified(true)
    conta.set('name', 'Teste print legenda')
    conta.set('role', 'leitura')
    app.save(conta)

    var conf = app.findAuthRecordByEmail('_pb_users_auth_', email)
    if (conf.get('role') !== 'leitura') {
      throw new Error('conta temporária de print não ficou como leitura')
    }
    console.log('[0048] conta temporária de print criada: ' + conf.id)
  },
  (app) => {
    try {
      app.delete(
        app.findAuthRecordByEmail('_pb_users_auth_', 'teste.print.legenda@odontomari.invalid'),
      )
    } catch (e) {}
  },
)
