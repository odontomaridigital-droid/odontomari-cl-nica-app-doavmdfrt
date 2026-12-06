// 0065 — C1/S5: NO-OP DOCUMENTADO (não aplicou regra nenhuma).
//
// ESTA MIGRAÇÃO NÃO FAZ NADA. Foi escrita com `async function migrate(db)` —
// sombra da global `migrate` do JSVM — e NUNCA chamou `migrate((app) => ...)`,
// então o PocketBase considera-a aplicada, mas nenhuma regra foi gravada
// (orcamentos/bloqueios_agenda seguiram no formato antigo e financeiro_*/anamneses
// seguiram com leitura aberta à conta de leitura).
//
// O conteúdo CORRIGIDO deste alinhamento vive na migração 0068
// (0068_c1_s5_alinhamento_permissoes.js), no formato correto
// (`migrate((app) => ...)` + `app.findCollectionByNameOrId` + `app.save`,
// convenção da 0064) e com as regras no padrão campo a campo da 0061.
//
// O código original é mantido abaixo apenas como registro do bug — NÃO
// remova nem "conserte" aqui: a correção na 0065 reexecutaria o bloco
// defeituoso num ambiente que já a tem aplicada (numeração deslocada +2).
//
// --- código original (inerte, nunca invocado) ---
async function migrate(db) {
  const REGRA_ESCRITA_FINANCEIRO =
    "@request.auth.id != '' && @request.auth.inativo != true && ( @request.auth.role = 'admin' || (@request.auth.role = 'recepcao' && @request.auth.pode_lancar_financeiro = true) )"
  const colecoesFinanceiro = [
    'financeiro_areas_receita',
    'financeiro_receitas',
    'financeiro_parcelas',
    'financeiro_categorias_despesa',
    'financeiro_despesas',
    'financeiro_parcelas_despesa',
  ]
  for (const nome of colecoesFinanceiro) {
    const col = db.findCollectionByNameOrId(nome)
    col.listRule =
      "@request.auth.id != '' && @request.auth.inativo != true && ( @request.auth.role = 'admin' || @request.auth.role = 'recepcao' )"
    col.viewRule = col.listRule
    col.createRule = REGRA_ESCRITA_FINANCEIRO
    col.updateRule = REGRA_ESCRITA_FINANCEIRO
    col.deleteRule =
      "@request.auth.id != '' && @request.auth.inativo != true && @request.auth.role = 'admin'"
    db.save(col)
  }
  const anamneses = db.findCollectionByNameOrId('anamneses')
  anamneses.listRule =
    "@request.auth.id != '' && @request.auth.inativo != true && ( @request.auth.role = 'admin' || @request.auth.role = 'recepcao' )"
  anamneses.viewRule = anamneses.listRule
  db.save(anamneses)
  const orcamentos = db.findCollectionByNameOrId('orcamentos')
  orcamentos.createRule =
    "@request.auth.id != '' && @request.auth.inativo != true && ( @request.auth.role = 'admin' || @request.auth.role = 'recepcao' )"
  orcamentos.updateRule = orcamentos.createRule
  db.save(orcamentos)
  const bloqueios = db.findCollectionByNameOrId('bloqueios_agenda')
  bloqueios.createRule = orcamentos.createRule
  bloqueios.updateRule = orcamentos.createRule
  db.save(bloqueios)
}
