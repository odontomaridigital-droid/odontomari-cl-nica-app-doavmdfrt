/// <reference path="../pb_data/types.d.ts" />

/**
 * 0037 — Remove a conta TEMPORÁRIA de verificação criada pela 0036.
 *
 * A conta existia só para eu abrir /oportunidades com um perfil que PODE editar
 * (a conta `leitura` esconde o botão). A conferência foi feita em 24/11/2026 e a
 * conta não deve existir depois disso.
 *
 * Trava por id E e-mail: se o e-mail apontar para outra conta, nada é apagado.
 * Falha de propósito se a conta continuar existindo depois da exclusão.
 */
migrate(
  (app) => {
    var email = 'teste.verificacao.mensagens@odontomari.invalid'
    var conta = null
    try {
      conta = app.findAuthRecordByEmail('_pb_users_auth_', email)
    } catch (e) {
      conta = null
    }
    if (!conta) {
      return
    }
    var idAntes = conta.id
    if (conta.email() !== email) {
      throw new Error('o e-mail não confere com a conta alvo — nada foi apagado')
    }
    app.delete(conta)

    // prova: não pode mais existir
    var depois = null
    try {
      depois = app.findAuthRecordByEmail('_pb_users_auth_', email)
    } catch (e) {
      depois = null
    }
    if (depois) {
      throw new Error('a conta de verificação continuou existindo: ' + idAntes)
    }
  },
  (app) => {
    // down: não recria a conta temporária de propósito
  },
)
