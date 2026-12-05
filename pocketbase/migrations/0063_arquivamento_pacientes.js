// 0063 — S2 (Fase 2) do Plano de Correções Revisado: ARQUIVAMENTO de paciente
// (log de auditoria: a entidade "paciente" aceita as ações arquivou/desarquivou)
// no lugar da exclusão destrutiva.
//
// Campos novos na coleção pacientes:
//   - motivo_arquivamento (texto) — motivo OBRIGATÓRIO na tela
//   - arquivado_em (data)
//   - arquivado_por (texto) — nome de quem arquivou
//
// Regra de update CAMPO A CAMPO (padrão da migração 0061, flag do financeiro):
// a recepção continua podendo editar o cadastro comum, mas SÓ o administrador
// pode alterar os campos de arquivamento — nem a própria recepção consegue
// arquivar/desarquivar pela interface de programação.
// A exclusão de pacientes segue RECUSADA para todos (regra impossível "id = ''"
// da migração 0059 — reafirmada aqui para idempotência entre cópias).
migrate(
  (app) => {
    let col
    try {
      col = app.findCollectionByNameOrId('pacientes')
    } catch (_) {
      // Coleção não existe nesta cópia do projeto — nada a fazer aqui.
      return
    }

    const CAMPOS = ['motivo_arquivamento', 'arquivado_em', 'arquivado_por']
    let mudou = false

    // 1) Campos de arquivamento (todos opcionais — paciente ativo não tem nada).
    if (!col.fields.getByName('motivo_arquivamento')) {
      col.fields.add(new TextField({ name: 'motivo_arquivamento' }))
      mudou = true
    }
    if (!col.fields.getByName('arquivado_em')) {
      col.fields.add(new DateField({ name: 'arquivado_em' }))
      mudou = true
    }
    if (!col.fields.getByName('arquivado_por')) {
      col.fields.add(new TextField({ name: 'arquivado_por' }))
      mudou = true
    }
    if (mudou) app.save(col)

    // 3.1) Log de auditoria: aceitar "arquivou" e "desarquivou" na entidade
    //      paciente (padrão da migração 0062, que fez o mesmo no financeiro).
    const colLog = app.findCollectionByNameOrId('logs_auditoria')
    const campoAcao = colLog.fields.getByName('acao')
    if (campoAcao && !campoAcao.values.some((v) => v === 'arquivou')) {
      campoAcao.values.push('arquivou', 'desarquivou')
      app.save(colLog)
    }

    // 2) Exclusão continua impossível (S2: arquivamento em vez de exclusão).
    const regraSuspensa = "id = ''"
    if (col.deleteRule !== regraSuspensa) {
      col.deleteRule = regraSuspensa
      app.save(col)
    }

    // 3) Update campo a campo: recepção autoedita o cadastro COMUM, mas qualquer
    //    mudança nos campos de arquivamento é recusada; admin pode tudo.
    const updateRuleArquivamento =
      "(@request.auth.role != 'leitura') && ( " +
      "(@request.auth.id != '' && @request.body.motivo_arquivamento:changed = false && @request.body.arquivado_em:changed = false && @request.body.arquivado_por:changed = false) || " +
      "(@request.auth.role = 'admin') " +
      ')'
    if (col.updateRule !== updateRuleArquivamento) {
      col.updateRule = updateRuleArquivamento
      app.save(col)
    }
  },
  (app) => {
    // Reverso: remove os campos e devolve as regras anteriores.
    let col
    try {
      col = app.findCollectionByNameOrId('pacientes')
    } catch (_) {
      return
    }
    for (const campo of ['motivo_arquivamento', 'arquivado_em', 'arquivado_por']) {
      if (col.fields.getByName(campo)) {
        col.fields.removeByName(campo)
      }
    }
    col.deleteRule = "id = ''"
    col.updateRule = "(@request.auth.role != 'leitura') && (@request.auth.id != '')"
    app.save(col)
  },
)
