/// <reference path="../pb_data/types.d.ts" />

/**
 * 0043 — Dá papel `admin` à conta TEMPORÁRIA de medição.
 *
 * POR QUÊ: a conta `leitura` vê /oportunidades em modo consulta, e a tela
 * ESCONDE o botão "Mensagens/Editar" para esse papel. Para conferir que o
 * botão aparece (e que a mensagem sai com "Consultório Odontomari") a conta
 * precisa poder editar. É a mesma conta da 0042, apagada pela 0044 no fim do
 * ciclo — nada de conta nova.
 */
migrate(
  (app) => {
    var email = 'teste.medicao.oportunidades@odontomari.invalid'
    var conta = null
    try {
      conta = app.findAuthRecordByEmail('_pb_users_auth_', email)
    } catch (e) {
      conta = null
    }
    if (!conta) {
      throw new Error('conta de medição não existe — nada a elevar')
    }
    conta.set('role', 'admin')
    app.save(conta)

    var conf = app.findAuthRecordByEmail('_pb_users_auth_', email)
    if (conf.get('role') !== 'admin') {
      throw new Error('conta de medição não ficou admin')
    }
  },
  (app) => {
    try {
      var c = app.findAuthRecordByEmail(
        '_pb_users_auth_',
        'teste.medicao.oportunidades@odontomari.invalid',
      )
      c.set('role', 'leitura')
      app.save(c)
    } catch (e) {}
  },
)
