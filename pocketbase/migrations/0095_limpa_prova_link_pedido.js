/// <reference path="../pb_data/types.d.ts" />

// 0095 — LIMPEZA da prova do link público do pedido de exame (/p/{codigo}).
//
// A prova (work/link-pedido/prova_link_pedido.py) confirmou, por HTTP real no
// backend do PREVIEW, os três pontos pedidos + o caso do link vencido:
//   a) GET /p/{codigo} sem login  -> 200, application/pdf, corpo começa em %PDF,
//      mesmo tamanho do arquivo, Content-Disposition inline, sem redirect;
//   b) código inválido            -> 404 com a página "Este link não está mais
//      válido", em HTML, sem PDF;
//   c) /api/files/pedidos_exame/{id}/{arq} sem token -> 404 (campo pdf segue
//      PROTEGIDO);
//   d) link vencido               -> 404 com a mesma página, sem PDF.
//
// Esta migration não deixa rastro: apaga os pedidos, o paciente e a conta
// temporários da 0094 (senha no segredo TEMP_LINK_PDF_PASSWORD, apagado em
// seguida) e FALHA de propósito se algum sobrar — `status: applied` aqui é a
// prova da limpeza.
migrate(
  (app) => {
    const EMAIL = 'teste.link.exame@odontomari.invalid'
    const PACIENTE_NOME = 'TESTE LINK EXAME (apagar)'

    // ---- paciente temporário ----
    let paciente = null
    try {
      paciente = app.findFirstRecordByData('pacientes', 'nome', PACIENTE_NOME)
    } catch (_) {
      paciente = null
    }

    // ---- pedidos de exame criados pela prova (todos do paciente temporário) ----
    if (paciente) {
      let pedidos = []
      try {
        pedidos = app.findRecordsByFilter('pedidos_exame', 'paciente = {:p}', '', 200, 0, {
          p: paciente.id,
        })
      } catch (_) {
        pedidos = []
      }
      for (let i = 0; i < pedidos.length; i++) {
        app.delete(pedidos[i])
      }
      app.delete(paciente)
    }

    // ---- conta temporária ----
    let conta = null
    try {
      conta = app.findAuthRecordByEmail('_pb_users_auth_', EMAIL)
    } catch (_) {
      conta = null
    }
    if (conta) app.delete(conta)

    // ---- verificação: nada temporário pode ter sobrado ----
    let sobrou = false
    try {
      app.findAuthRecordByEmail('_pb_users_auth_', EMAIL)
      sobrou = true
    } catch (_) {
      sobrou = false
    }
    if (sobrou) {
      throw new Error('conta temporária da prova do link ainda existe em users')
    }

    let sobrouPaciente = false
    try {
      app.findFirstRecordByData('pacientes', 'nome', PACIENTE_NOME)
      sobrouPaciente = true
    } catch (_) {
      sobrouPaciente = false
    }
    if (sobrouPaciente) {
      throw new Error('paciente temporário da prova do link ainda existe em pacientes')
    }

    console.log(
      '[0095] limpeza da prova do link do pedido de exame concluída — nada temporário restou',
    )
  },
  (app) => {
    // Reverso: nada a desfazer (a 0094 recria a base da prova se precisar).
  },
)
