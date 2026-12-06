/// <reference path="../pb_data/types.d.ts" />

// 0073 — LIMPEZA da prova da agenda (apaga tudo o que a 0072 criou).
//
// A prova (scripts/odontomari_prova_aviso_agenda.py) confirmou, por HTTP real
// no preview:
//   - data bloqueada       -> GRAVOU e registrou o aviso na auditoria
//   - sobreposição         -> GRAVOU e registrou o aviso
//   - fim de semana futuro -> RECUSOU (regra mantida, a pedido do dono)
//   - fim de semana antigo (histórico/importação) -> GRAVOU
//
// Esta migration não deixa rastro de teste na base: apaga as consultas do
// paciente temporário, os logs gerados pela conta temporária, o bloqueio, o
// tipo de atendimento, o paciente e a conta. O log do usuário de teste não é
// histórico da clínica.
//
// Verificação final: falha de propósito se a conta temporária ainda existir —
// `status: applied` nela é a prova de que a limpeza fechou.
migrate(
  (app) => {
    const EMAIL = 'teste.aviso.agenda@odontomari.invalid'

    let conta = null
    try {
      conta = app.findAuthRecordByEmail('_pb_users_auth_', EMAIL)
    } catch (_) {
      conta = null
    }

    let paciente = null
    try {
      paciente = app.findFirstRecordByData('pacientes', 'nome', 'TESTE AVISO AGENDA (apagar)')
    } catch (_) {
      paciente = null
    }

    // consultas do paciente de prova
    if (paciente) {
      const consultas = app.findRecordsByFilter('consultas', 'paciente = {:p}', '', 500, 0, {
        p: paciente.id,
      })
      for (let i = 0; i < consultas.length; i++) {
        app.delete(consultas[i])
      }
    }

    // logs gerados pela conta de prova
    if (conta) {
      const logs = app.findRecordsByFilter('logs_auditoria', 'usuario_id = {:u}', '', 1000, 0, {
        u: conta.id,
      })
      for (let i = 0; i < logs.length; i++) {
        app.delete(logs[i])
      }
    }

    let bloqueio = null
    try {
      bloqueio = app.findFirstRecordByFilter('bloqueios_agenda', 'motivo = "TESTE AVISO AGENDA"')
    } catch (_) {
      bloqueio = null
    }
    if (bloqueio) app.delete(bloqueio)

    let tipo = null
    try {
      tipo = app.findFirstRecordByData('tipos_atendimento', 'nome', 'TESTE AVISO AGENDA')
    } catch (_) {
      tipo = null
    }
    if (tipo) app.delete(tipo)

    if (paciente) app.delete(paciente)
    if (conta) app.delete(conta)

    let sobrou = false
    try {
      app.findAuthRecordByEmail('_pb_users_auth_', EMAIL)
      sobrou = true
    } catch (_) {
      sobrou = false
    }
    if (sobrou) {
      throw new Error('conta temporária de prova ainda existe em users')
    }
    console.log('[0073] limpeza da prova da agenda concluída — nada temporário restou')
  },
  (app) => {
    // Reverso: nada a desfazer (a 0072 recria a base da prova se precisar).
  },
)
