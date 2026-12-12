/// <reference path="../pb_data/types.d.ts" />
/**
 * 0099 — Faces do dente: marca os procedimentos que EXIGEM faces no planejamento.
 *
 * Campo bool `exige_faces` na coleção `procedimentos` (opcional: nulo = não
 * exige — todos os procedimentos existentes continuam como estão). Recebem
 * true, por NOME EXATO (decisão da usuária):
 *   - Restauração de resina Pequena
 *   - Restauração de resina Média
 *   - Restauração de resina Grande
 *   - Restauração com ionômero de vidro
 *   - Onlay de Cerômero
 *
 * Convenção do projeto: construtores tipados do goja (BoolField com objeto de
 * opções, como na 0098 — nunca `new Field` genérico). Nada toca em dados de
 * pacientes.
 */
migrate(
  (app) => {
    const colecao = app.findCollectionByNameOrId('procedimentos')

    // Idempotente: só cria o campo se ainda não existe
    if (!colecao.fields.getByName('exige_faces')) {
      const campo = new BoolField({ name: 'exige_faces' })
      colecao.fields.add(campo)
      app.save(colecao)
    }

    // true nos 5 procedimentos, por nome exato
    const nomes = [
      'Restauração de resina Pequena',
      'Restauração de resina Média',
      'Restauração de resina Grande',
      'Restauração com ionômero de vidro',
      'Onlay de Cerômero',
    ]
    for (const nome of nomes) {
      const registros = app.findRecordsByFilter('procedimentos', 'nome = {:nome}', '', 0, 0, {
        nome,
      })
      for (const r of registros) {
        if (r.getBool('exige_faces')) continue
        r.set('exige_faces', true)
        app.save(r)
      }
    }
  },
  (app) => {
    const colecao = app.findCollectionByNameOrId('procedimentos')
    if (colecao.fields.getByName('exige_faces')) {
      colecao.fields.removeByName('exige_faces')
      app.save(colecao)
    }
  },
)
