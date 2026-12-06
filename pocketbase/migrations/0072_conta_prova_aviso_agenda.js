/// <reference path="../pb_data/types.d.ts" />

// 0072 — PREPARAÇÃO DA PROVA (conta temporária, dados temporários).
//
// PROVA DO QUE: que a agenda, no servidor, GRAVA com aviso quando a data está
// bloqueada e quando há sobreposição de horário, e que só o FIM DE SEMANA
// (futuro) continua recusando.
//
// COMO: cria uma conta de administrador TEMPORÁRIA (senha vinda do segredo
// TEMP_AVISO_PASSWORD — nunca no código), um paciente, um tipo de atendimento
// e um bloqueio de dia inteiro numa segunda-feira futura. Depois o teste é
// feito por HTTP real e a 0073 APAGA tudo o que esta migration criou.
//
// A conta é admin só porque a tela de logs (e a API de logs_auditoria) exige
// administrador para ler — é a única forma de conferir que o aviso foi
// registrado.
migrate(
  (app) => {
    const senha = $secrets.get('TEMP_AVISO_PASSWORD')
    if (!senha) {
      throw new Error('segredo TEMP_AVISO_PASSWORD não configurado')
    }

    const EMAIL = 'teste.aviso.agenda@odontomari.invalid'

    // ---- conta temporária (admin, para ler a auditoria) ----
    let conta = null
    try {
      conta = app.findAuthRecordByEmail('_pb_users_auth_', EMAIL)
    } catch (_) {
      conta = null
    }
    if (!conta) {
      const users = app.findCollectionByNameOrId('_pb_users_auth_')
      conta = new Record(users)
      conta.set('email', EMAIL)
      conta.set('emailVisibility', false)
      conta.set('verified', true)
      conta.set('name', 'TESTE AVISO AGENDA (apagar)')
      conta.set('role', 'admin')
      conta.setPassword(senha)
      conta.set('passwordConfirm', senha)
      app.save(conta)
    } else {
      conta.setPassword(senha)
      conta.set('passwordConfirm', senha)
      conta.set('role', 'admin')
      conta.set('inativo', false)
      app.save(conta)
    }

    // ---- paciente temporário ----
    let paciente = null
    try {
      paciente = app.findFirstRecordByData('pacientes', 'nome', 'TESTE AVISO AGENDA (apagar)')
    } catch (_) {
      paciente = null
    }
    if (!paciente) {
      const col = app.findCollectionByNameOrId('pacientes')
      paciente = new Record(col)
      paciente.set('nome', 'TESTE AVISO AGENDA (apagar)')
      paciente.set('telefone', '19999990000')
      app.save(paciente)
    }

    // ---- tipo de atendimento temporário ----
    let tipo = null
    try {
      tipo = app.findFirstRecordByData('tipos_atendimento', 'nome', 'TESTE AVISO AGENDA')
    } catch (_) {
      tipo = null
    }
    if (!tipo) {
      const col = app.findCollectionByNameOrId('tipos_atendimento')
      tipo = new Record(col)
      tipo.set('nome', 'TESTE AVISO AGENDA')
      tipo.set('duracao_minutos', 30)
      tipo.set('valor', 0)
      tipo.set('ativo', true)
      app.save(tipo)
    }

    // ---- bloqueio de dia inteiro numa segunda-feira de 2027 ----
    // Data distante de propósito: se a clínica abrir a agenda enquanto a prova
    // roda, o dia aparece bloqueado por poucos minutos, e não em semana útil
    // próxima. A 0073 apaga este bloqueio.
    const DATA_BLOQUEADA = '2027-06-14 00:00:00.000Z'
    let bloqueio = null
    try {
      bloqueio = app.findFirstRecordByFilter('bloqueios_agenda', 'motivo = "TESTE AVISO AGENDA"')
    } catch (_) {
      bloqueio = null
    }
    if (!bloqueio) {
      const col = app.findCollectionByNameOrId('bloqueios_agenda')
      bloqueio = new Record(col)
      bloqueio.set('data', DATA_BLOQUEADA)
      bloqueio.set('dia_inteiro', true)
      bloqueio.set('tipo', 'bloqueio')
      bloqueio.set('motivo', 'TESTE AVISO AGENDA')
      app.save(bloqueio)
    }

    // Verificação: a conta precisa autenticar com o segredo.
    const conf = app.findAuthRecordByEmail('_pb_users_auth_', EMAIL)
    if (conf.get('role') !== 'admin') {
      throw new Error('conta temporária de prova não ficou como admin')
    }
  },
  (app) => {
    // Reverso: nada a desfazer (a 0073 apaga os dados temporários).
  },
)
