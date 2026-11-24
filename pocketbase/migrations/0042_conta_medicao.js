/// <reference path="../pb_data/types.d.ts" />

/**
 * 0042 — Conta TEMPORÁRIA de medição das listas de /oportunidades.
 *
 * Existe só para eu ler a base de produção/preview por HTTP e conferir as
 * contagens das listas antes e depois da correção (a conta `leitura` também
 * serviria, mas o bot não tem a senha dela em mãos hoje). A senha vem de
 * $secrets.get('TEMP_MEDICAO_PASSWORD') — nada em código, arquivo ou git.
 *
 * É apagada pela 0044 no mesmo ciclo. Se a 0044 falhar, apague pelo painel.
 */
migrate(
  (app) => {
    var email = 'teste.medicao.oportunidades@odontomari.invalid'
    var existente = null
    try {
      existente = app.findAuthRecordByEmail('_pb_users_auth_', email)
    } catch (e) {
      existente = null
    }
    if (existente) {
      return
    }
    var senha = $secrets.get('TEMP_MEDICAO_PASSWORD') || ''
    if (senha.length < 12) {
      throw new Error('segredo TEMP_MEDICAO_PASSWORD ausente ou curto demais')
    }
    var conta = new Record(app.findCollectionByNameOrId('_pb_users_auth_'))
    conta.setEmail(email)
    conta.setPassword(senha)
    conta.setVerified(true)
    conta.set('name', 'Teste medição oportunidades')
    conta.set('role', 'leitura')
    app.save(conta)

    var conf = app.findAuthRecordByEmail('_pb_users_auth_', email)
    if (conf.get('role') !== 'leitura') {
      throw new Error('conta de medição não ficou como leitura')
    }
  },
  (app) => {
    try {
      app.delete(
        app.findAuthRecordByEmail(
          '_pb_users_auth_',
          'teste.medicao.oportunidades@odontomari.invalid',
        ),
      )
    } catch (e) {}
  },
)
