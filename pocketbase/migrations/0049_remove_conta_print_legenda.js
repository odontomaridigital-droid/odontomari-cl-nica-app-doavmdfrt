/// <reference path="../pb_data/types.d.ts" />

/**
 * 0049 — APAGA a conta TEMPORÁRIA criada pela 0048 só para fotografar a legenda
 * da agenda.
 *
 * POR QUÊ: a conta existiu apenas para o print no preview. Ela NUNCA deve chegar
 * em produção: como publicar aplica as migrations no backend de produção, esta
 * remoção precisa estar no repositório ANTES de qualquer publicação.
 *
 * Trava por e-mail E confere que o papel é `leitura` (a conta certa). Idempotente.
 * Falha de propósito se a conta continuar existindo depois da exclusão.
 */
migrate(
  (app) => {
    var email = 'teste.print.legenda@odontomari.invalid'
    var conta = null
    try {
      conta = app.findAuthRecordByEmail('_pb_users_auth_', email)
    } catch (e) {
      conta = null
    }
    if (!conta) {
      console.log('[0049] conta temporária de print já não existe — nada a apagar')
      return
    }
    var idAntes = conta.id
    if (conta.email() !== email) {
      throw new Error('o e-mail não confere com a conta alvo — nada foi apagado')
    }
    if (conta.get('role') !== 'leitura') {
      throw new Error('a conta alvo não é a de leitura — nada foi apagado')
    }
    app.delete(conta)

    var depois = null
    try {
      depois = app.findAuthRecordByEmail('_pb_users_auth_', email)
    } catch (e) {
      depois = null
    }
    if (depois) {
      throw new Error('a conta temporária de print continuou existindo: ' + idAntes)
    }
    console.log('[0049] conta temporária de print apagada: ' + idAntes)
  },
  (app) => {
    // down: não recria a conta temporária de propósito
  },
)
