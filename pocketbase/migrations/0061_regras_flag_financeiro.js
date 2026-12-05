// 0061 — Fase 2 (parte A) do Plano de Correções Revisado: REGRAS no servidor
// para a flag "Pode lançar no financeiro" (itens C1 e S5, decisão registrada).
//
// Idempotente: só troca as regras se ainda forem as antigas.
//
// 1) users.update campo a campo: a flag pode_lancar_financeiro só pode ser
//    alterada pelo ADMIN — nem a própria recepção muda a dela (nem de outro).
//    A conta de leitura continua sem editar nada, e a regra antiga de
//    autoedição dos demais campos (sem mudar o papel) é preservada.
// 2) financeiro_* (create/update): escrita só de ADMIN ou de RECEPÇÃO com a
//    flag LIGADA. Qualquer outro caso é recusado — incluída a conta de leitura
//    (bots) e contas desativadas. Delete continua só admin. Leitura
//    (list/view) permanece como está.
// 3) users.create: a recepção que cria conta não pode entregar a flag ligada
//    (criar conta é exclusividade do admin; a regra já recusa leitura).
migrate(
  (app) => {
    let col
    try {
      col = app.findCollectionByNameOrId('users')
    } catch (_) {
      return
    }

    const FLAG = 'pode_lancar_financeiro'

    // ---------- users.update campo a campo ----------
    // Recepção autoeditando o cadastro: permitido só se a flag NÃO mudou.
    // Admin: pode tudo, inclusive alterar a flag de qualquer usuário.
    const updateRuleUsers =
      "(@request.auth.role != 'leitura') && ( " +
      '(@request.auth.id = id && @request.body.role:changed = false && @request.body.pode_lancar_financeiro:changed = false) || ' +
      "(@request.auth.role = 'admin') " +
      ')'
    if (col.updateRule !== updateRuleUsers) {
      col.updateRule = updateRuleUsers
      app.save(col)
    }

    // ---------- users.create: conta nova não nasce com a flag ligada ----------
    // (só admin cria conta, e o admin pode ligar a flag depois; a recepção
    // nunca chega aqui, mas a regra trava o valor por via das dúvidas)
    const createRuleUsers =
      "@request.auth.id != '' && @request.auth.role = 'admin' && @request.body.pode_lancar_financeiro = false"
    if (col.createRule !== createRuleUsers) {
      col.createRule = createRuleUsers
      app.save(col)
    }

    // ---------- financeiro_*: escrita restrita ----------
    // Admin sempre pode; recepção SÓ com a flag ligada no próprio cadastro;
    // conta de leitura e visitante nunca. Contas desativadas (inativo=true)
    // também ficam de fora.
    const escritaFinanceiro =
      "@request.auth.id != '' && @request.auth.inativo != true && ( " +
      "@request.auth.role = 'admin' || " +
      "(@request.auth.role = 'recepcao' && @request.auth.pode_lancar_financeiro = true) " +
      ')'

    const nomes = [
      'financeiro_areas_receita',
      'financeiro_receitas',
      'financeiro_parcelas',
      'financeiro_categorias_despesa',
      'financeiro_despesas',
      'financeiro_parcelas_despesa',
    ]
    for (const nome of nomes) {
      let fin
      try {
        fin = app.findCollectionByNameOrId(nome)
      } catch (_) {
        continue
      }
      // create/update: só admin ou recepção com flag
      if (fin.createRule !== escritaFinanceiro) {
        fin.createRule = escritaFinanceiro
      }
      if (fin.updateRule !== escritaFinanceiro) {
        fin.updateRule = escritaFinanceiro
      }
      // delete: continua exclusividade do admin (e não pode vir da conta de
      // leitura — igual à regra antiga)
      const deleteRuleFinanceiro =
        "@request.auth.id != '' && @request.auth.inativo != true && @request.auth.role = 'admin'"
      if (fin.deleteRule !== deleteRuleFinanceiro) {
        fin.deleteRule = deleteRuleFinanceiro
      }
      app.save(fin)
    }
  },
  (app) => {
    // Reverso: devolve as regras anteriores (antes da Fase 2).
    let col
    try {
      col = app.findCollectionByNameOrId('users')
    } catch (_) {
      return
    }
    col.updateRule =
      "(@request.auth.role != 'leitura') && ( (@request.auth.id = id && @request.body.role:changed = false) || (@request.auth.role = 'admin') )"
    col.createRule = "@request.auth.id != '' && @request.auth.role = 'admin'"
    app.save(col)

    const nomes = [
      'financeiro_areas_receita',
      'financeiro_receitas',
      'financeiro_parcelas',
      'financeiro_categorias_despesa',
      'financeiro_despesas',
      'financeiro_parcelas_despesa',
    ]
    for (const nome of nomes) {
      let fin
      try {
        fin = app.findCollectionByNameOrId(nome)
      } catch (_) {
        continue
      }
      fin.createRule = "@request.auth.id != ''"
      fin.updateRule = "@request.auth.id != ''"
      fin.deleteRule = "@request.auth.id != '' && @request.auth.role = 'admin'"
      app.save(fin)
    }
  },
)
