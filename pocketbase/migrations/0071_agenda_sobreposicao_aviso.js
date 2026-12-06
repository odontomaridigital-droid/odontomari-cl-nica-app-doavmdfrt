/// <reference path="../pb_data/types.d.ts" />

// 0071 — Agenda: sobreposição vira AVISO (decisão do dono, 25/11/2026) e o log
// de remarcação passa a ser aceito.
//
// POR QUÊ (dois pontos):
//   1. O hook c3_c4_agenda recusava a consulta quando o horário sobrepunha
//      outra. A clínica trabalha com duas cadeiras e encaixes: travar impede o
//      uso real. Agora o servidor DETECTA a sobreposição, GRAVA normalmente e
//      registra na auditoria "Gravou com sobreposição de horário — ...".
//      Continuam bloqueando: data bloqueada na agenda, faixa bloqueada e fim de
//      semana sem desbloqueio.
//   2. O log de remarcação ("remarcou") nunca entrou na auditoria: o valor não
//      existe no select `acao` de logs_auditoria, então o servidor recusava a
//      gravação em silêncio (o try/catch do hook engolia o erro). Esta migração
//      inclui o valor, sem remover nenhum dos existentes.
//
// Idempotente: só acrescenta valores que faltam no select; se já estiverem
// todos lá, não grava nada.
migrate(
  (app) => {
    let col
    try {
      col = app.findCollectionByNameOrId('logs_auditoria')
    } catch (_) {
      return // coleção ausente nesta cópia: nada a fazer
    }

    const campoAcao = col.fields.getByName('acao')
    if (campoAcao) {
      const atuais = campoAcao.values || []
      const finais = []
      for (let i = 0; i < atuais.length; i++) finais.push(atuais[i])
      let mudou = false
      // remarcou: mudança de data/hora de uma consulta existente (S4)
      if (finais.indexOf('remarcou') === -1) {
        finais.push('remarcou')
        mudou = true
      }
      if (mudou) {
        campoAcao.values = finais
        app.save(col)
      }
    }

    // Verificação: a migração falha de propósito se o valor não estiver lá.
    const conferido = app.findCollectionByNameOrId('logs_auditoria').fields.getByName('acao')
    let achou = false
    for (let i = 0; i < conferido.values.length; i++) {
      if (conferido.values[i] === 'remarcou') achou = true
    }
    if (!achou) {
      throw new Error('não foi possível incluir "remarcou" no select acao de logs_auditoria')
    }
  },
  (app) => {
    let col
    try {
      col = app.findCollectionByNameOrId('logs_auditoria')
    } catch (_) {
      return
    }
    const campoAcao = col.fields.getByName('acao')
    if (!campoAcao) return
    const restantes = []
    const atuais = campoAcao.values || []
    for (let i = 0; i < atuais.length; i++) {
      if (atuais[i] !== 'remarcou') restantes.push(atuais[i])
    }
    campoAcao.values = restantes
    app.save(col)
  },
)
