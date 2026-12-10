/// <reference path="../pb_data/types.d.ts" />

/**
 * 0092 — pedidos_exame ganha os campos de sistema `created` e `updated`.
 *
 * POR QUÊ (defeito medido em 10/12/2026, ficha do paciente não abria):
 * a 0090 criou a coleção sem os dois campos autodate que TODAS as outras
 * coleções têm. Consequência:
 *   GET .../pedidos_exame/records?sort=created  → 400 "Something went wrong"
 * e o serviço do app (src/services/pedidosExame.ts) ordenava justamente por
 * `-created`. A chamada morria dentro do Promise.all de src/pages/Prontuario.tsx,
 * o catch exibia "Erro ao carregar prontuário" e o `paciente` nunca era
 * definido — a ficha de QUALQUER paciente caía em "Paciente não encontrado".
 * Não era permissão: acontecia igual com a conta admin.
 *
 * O QUE FAZ: acrescenta `created` (autodate, onCreate) e `updated` (autodate,
 * onCreate + onUpdate) em `pedidos_exame`, no mesmo formato das outras coleções
 * (ver 0002_create_base_collections.js). A 0090 está APLICADA e não é editada,
 * conforme a regra do runbook.
 *
 * O QUE NÃO FAZ: não mexe em regra de acesso, não apaga nem altera registro
 * nenhum, não toca em outras coleções. Os pedidos já existentes ficam com
 * created/updated vazios (autodate só carimba em criação/edição) — a ordenação
 * do app passou a usar `-id`, que não depende disso.
 *
 * IDEMPOTENTE e com PROVA: se o campo já existir, não recria; no fim relê a
 * coleção e FALHA de propósito se algum dos dois não estiver gravado.
 */
migrate(
  (app) => {
    var col = app.findCollectionByNameOrId('pedidos_exame')

    var nomes = ['created', 'updated']
    var i
    for (i = 0; i < nomes.length; i++) {
      var existente = null
      try {
        existente = col.fields.getByName(nomes[i])
      } catch (_) {
        existente = null
      }
      if (!existente) {
        col.fields.add(
          new AutodateField({
            name: nomes[i],
            onCreate: true,
            onUpdate: nomes[i] === 'updated',
          }),
        )
      }
    }
    app.save(col)

    // prova: relê do banco e exige os dois campos
    var conferido = app.findCollectionByNameOrId('pedidos_exame')
    for (i = 0; i < nomes.length; i++) {
      var achou = null
      try {
        achou = conferido.fields.getByName(nomes[i])
      } catch (_) {
        achou = null
      }
      if (!achou) {
        throw new Error('pedidos_exame continua sem o campo ' + nomes[i])
      }
    }
  },
  (app) => {
    // down: remove os dois campos (o restante da coleção fica intacto)
    var col = app.findCollectionByNameOrId('pedidos_exame')
    var nomes = ['created', 'updated']
    for (var i = 0; i < nomes.length; i++) {
      var f = null
      try {
        f = col.fields.getByName(nomes[i])
      } catch (_) {
        f = null
      }
      if (f) {
        col.fields.removeByName(nomes[i])
      }
    }
    app.save(col)
  },
)
