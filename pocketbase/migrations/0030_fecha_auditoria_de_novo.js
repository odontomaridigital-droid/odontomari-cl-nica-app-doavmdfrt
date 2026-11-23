/// <reference path="../pb_data/types.d.ts" />

/**
 * 0030 — Corrige regressão da 0029 (conta de leitura).
 *
 * O QUE ACONTECEU: a 0029 negava a escrita ao papel `leitura` embrulhando a
 * regra existente. Onde a regra era `null` (só superusuário/sistema), o
 * embrulho trocou o `null` por `@request.auth.id != ''` dentro do prefixo —
 * ou seja, ABRIU para qualquer usuário logado uma regra que era fechada.
 *
 * Onde isso pegou: `logs_auditoria.updateRule` e `logs_auditoria.deleteRule`.
 * Trilha de auditoria que qualquer usuário logado pode editar ou apagar não
 * serve para nada.
 *
 * O QUE FAZ: devolve as duas regras para `null` (fechadas), preservando a
 * negação do papel leitura na criação, que estava correta.
 */
migrate(
  (app) => {
    var col = app.findCollectionByNameOrId('logs_auditoria')
    col.updateRule = null
    col.deleteRule = null
    // criação continua negada ao papel leitura
    col.createRule = "(@request.auth.role != 'leitura') && (@request.auth.id != '')"
    app.save(col)
  },
  (app) => {
    var col = app.findCollectionByNameOrId('logs_auditoria')
    var prefixo = "(@request.auth.role != 'leitura') && ("
    col.updateRule = prefixo + "@request.auth.id != '')"
    col.deleteRule = prefixo + "@request.auth.id != '')"
    app.save(col)
  },
)
