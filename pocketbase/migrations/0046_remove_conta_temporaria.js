/// <reference path="../pb_data/types.d.ts" />

/**
 * 0046 — APAGA a conta TEMPORÁRIA usada para medir e conferir as listas de
 * /oportunidades (0042 → 0044).
 *
 * POR QUÊ: essa conta existiu só para eu ler a base por HTTP e abrir a tela com
 * um perfil que enxerga o botão Mensagens/Editar. Ela NUNCA deve chegar em
 * produção: como a publicação aplica as migrations no backend de produção,
 * esta remoção precisa estar no repositório ANTES de publicar.
 *
 * Trava por id E e-mail. Idempotente: conta ausente não é erro. Falha de
 * propósito se a conta continuar existindo depois da exclusão.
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
      console.log('[0046] conta temporária já não existe — nada a apagar')
      return
    }
    var idAntes = conta.id
    if (conta.email() !== email) {
      throw new Error('o e-mail não confere com a conta alvo — nada foi apagado')
    }
    app.delete(conta)

    var depois = null
    try {
      depois = app.findAuthRecordByEmail('_pb_users_auth_', email)
    } catch (e) {
      depois = null
    }
    if (depois) {
      throw new Error('a conta temporária continuou existindo: ' + idAntes)
    }
    console.log('[0046] conta temporária apagada: ' + idAntes)
  },
  (app) => {
    // down: não recria a conta temporária de propósito
  },
)
