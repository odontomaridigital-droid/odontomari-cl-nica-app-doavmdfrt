/// <reference path="../pb_data/types.d.ts" />

/**
 * 0044 — Rebaixa a conta TEMPORÁRIA de medição de `admin` para `recepcao`.
 *
 * POR QUÊ: para conferir em produção que o botão "Mensagens/Editar" aparece na
 * tela de Oportunidades eu preciso entrar com um perfil que NÃO seja `leitura`
 * (esse vê a tela em modo consulta e o botão fica escondido de propósito). A
 * 0043 deixou a conta como `admin`; `recepcao` é o menor perfil que mostra o
 * botão — não dá acesso à gestão de usuários nem a configuração da clínica.
 *
 * A conta é apagada pela 0045 assim que a conferência terminar.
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
      return // conta ausente: nada a fazer (não é erro de migration)
    }
    conta.set('role', 'recepcao')
    app.save(conta)

    var conf = app.findAuthRecordByEmail('_pb_users_auth_', email)
    if (conf.get('role') !== 'recepcao') {
      throw new Error('conta de medição não ficou como recepcao')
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
