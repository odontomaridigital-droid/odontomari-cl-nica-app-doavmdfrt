/// <reference path="../pb_data/types.d.ts" />

/**
 * 0057 — Finalidade `faltas_recorrentes` nos envios de mensagem.
 *
 * POR QUÊ: a lista "Faltas e desmarcações repetidas" do Painel de
 * Oportunidades registra o envio da mensagem de reativação em
 * `envios_mensagem`, mas o select `finalidade` ainda não aceitava o valor
 * (só aniversario|retorno|pos_operatorio|outro) — o registro falhava.
 *
 * O QUE MUDA: o select `finalidade` de `envios_mensagem` ganha o valor
 * `faltas_recorrentes`, mantendo os quatro que já existiam.
 *
 * IDEMPOTENTE: se o valor já estiver lá, a migração é no-op.
 */

var VALOR_NOVO = 'faltas_recorrentes'

migrate(
  (app) => {
    var col = app.findCollectionByNameOrId('envios_mensagem')
    var campo = col.fields.getByName('finalidade')
    if (!campo) {
      throw new Error('envios_mensagem sem o campo finalidade')
    }

    var jaTem = false
    var i
    for (i = 0; i < campo.values.length; i++) {
      if (campo.values[i] === VALOR_NOVO) {
        jaTem = true
        break
      }
    }
    if (!jaTem) {
      campo.values.push(VALOR_NOVO)
      app.save(col)
    }

    // Prova: reabre e falha se o valor não gravou
    var conferido = app.findCollectionByNameOrId('envios_mensagem')
    var campoConferido = conferido.fields.getByName('finalidade')
    var ok = false
    for (var j = 0; j < campoConferido.values.length; j++) {
      if (campoConferido.values[j] === VALOR_NOVO) {
        ok = true
        break
      }
    }
    if (!ok) {
      throw new Error('select finalidade de envios_mensagem sem ' + VALOR_NOVO)
    }
  },
  (app) => {
    // down: tira só o valor novo (registros gravados com ele travam o delete —
    // por isso o down é melhor evitado com dados reais; fica pela simetria)
    var col = app.findCollectionByNameOrId('envios_mensagem')
    var campo = col.fields.getByName('finalidade')
    if (campo) {
      var restantes = []
      for (var k = 0; k < campo.values.length; k++) {
        if (campo.values[k] !== VALOR_NOVO) {
          restantes.push(campo.values[k])
        }
      }
      campo.values = restantes
      app.save(col)
    }
  },
)
