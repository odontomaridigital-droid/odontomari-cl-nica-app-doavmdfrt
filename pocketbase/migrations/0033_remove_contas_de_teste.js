/// <reference path="../pb_data/types.d.ts" />

/**
 * 0033 — Remove as contas de teste da prova da gestão de usuários (23/11/2026).
 *
 * A 0032 criou três contas temporárias ('*.invalid') para provar por HTTP que
 * admin cria, admin redefine senha, usuário comum não redefine a de outro e
 * troca a própria. A prova passou; estas contas não podem ficar.
 *
 * São removidas por e-mail, com try/catch: a migration também roda em produção
 * no dia de publicar, onde elas nunca existiram, e não pode falhar por isso.
 * Nenhuma conta real da clínica é tocada — o filtro é o domínio .invalid e o
 * prefixo 'teste.gestao.'.
 */
migrate(
  (app) => {
    var emails = [
      'teste.gestao.admin@odontomari.invalid',
      'teste.gestao.comum@odontomari.invalid',
      'teste.gestao.novo@odontomari.invalid',
    ]
    var i
    for (i = 0; i < emails.length; i++) {
      try {
        app.delete(app.findAuthRecordByEmail('_pb_users_auth_', emails[i]))
      } catch (e) {}
    }

    // Conferência: nenhuma sobra pode continuar existindo.
    for (i = 0; i < emails.length; i++) {
      var restou = null
      try {
        restou = app.findAuthRecordByEmail('_pb_users_auth_', emails[i])
      } catch (e) {
        restou = null
      }
      if (restou) {
        throw new Error('conta de teste não foi removida: ' + emails[i])
      }
    }
  },
  (app) => {
    // Voltar atrás recriaria contas de teste — não faz sentido. Sem down.
  },
)
