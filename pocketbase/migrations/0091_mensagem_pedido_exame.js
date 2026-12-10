/// <reference path="../pb_data/types.d.ts" />

/**
 * 0091 — Mensagem do pedido de exame vai para Configurações → Mensagens.
 *
 * POR QUÊ: o texto do WhatsApp do pedido de exame estava FIXO no código
 * (src/lib/exameMensagem.ts). O dono não conseguia editar — e o pedido já
 * nasceu com dois modelos (normal e urgente), que precisam do mesmo tratamento
 * das outras mensagens da clínica: um registro em mensagens_automaticas, ativo
 * por finalidade, editável na tela.
 *
 * O QUE MUDA:
 *   1. O select `finalidade` ganha `pedido_exame` e `pedido_exame_urgente`,
 *      MANTENDO todos os valores que já existiam.
 *   2. Semeia uma mensagem ATIVA por finalidade, com as variáveis
 *      {primeiro_nome}, {clinica}, {titulo_dentista}, {dentista},
 *      {lista_exames} e {link_pedido}. As variáveis são trocadas na hora do
 *      envio; o texto aprovado é o mesmo que estava no código.
 *
 * O QUE NÃO MUDA: nenhum disparo automático — a tela abre o wa.me com o texto
 * pronto, como nas outras mensagens.
 *
 * IDEMPOTENTE: se a clínica já tiver mensagem da finalidade (o dono pode ter
 * cadastrado antes), o texto dela NÃO é sobrescrito.
 */

var FINALIDADES_NOVAS = ['pedido_exame', 'pedido_exame_urgente']

var SEMENTES = [
  {
    nome: 'Pedido de exame — Radiografia',
    finalidade: 'pedido_exame',
    texto:
      'Olá, {primeiro_nome}! Aqui é do {clinica}. {titulo_dentista} {dentista} solicitou:\n{lista_exames}\nÉ só abrir o link e mostrar na clínica de imagem: {link_pedido}\nQualquer dúvida, é só chamar aqui.',
  },
  {
    nome: 'Pedido de exame — Radiografia urgente',
    finalidade: 'pedido_exame_urgente',
    texto:
      'Olá, {primeiro_nome}! Aqui é do {clinica}. {titulo_dentista} {dentista} fez uma solicitação urgente:\n{lista_exames}\nÉ só abrir o link e mostrar na clínica de imagem: {link_pedido}\nQualquer dúvida, é só chamar aqui.',
  },
]

migrate(
  (app) => {
    var col = app.findCollectionByNameOrId('mensagens_automaticas')
    var campo = col.fields.getByName('finalidade')
    if (!campo) {
      throw new Error('mensagens_automaticas sem o campo finalidade')
    }

    // 1) abre o select para as duas finalidades novas, sem perder as antigas
    var valores = []
    var i
    for (i = 0; i < campo.values.length; i++) {
      valores.push(campo.values[i])
    }
    for (i = 0; i < FINALIDADES_NOVAS.length; i++) {
      if (valores.indexOf(FINALIDADES_NOVAS[i]) === -1) {
        valores.push(FINALIDADES_NOVAS[i])
      }
    }
    campo.values = valores
    app.save(col)

    // 2) semente — uma mensagem ativa por finalidade; texto do dono nunca é
    // sobrescrito
    for (i = 0; i < SEMENTES.length; i++) {
      var s = SEMENTES[i]
      var jaTem = null
      try {
        jaTem = app.findFirstRecordByData('mensagens_automaticas', 'finalidade', s.finalidade)
      } catch (e) {
        jaTem = null
      }
      if (jaTem) {
        continue
      }
      var rec = new Record(col)
      rec.set('nome', s.nome)
      rec.set('finalidade', s.finalidade)
      rec.set('texto', s.texto)
      rec.set('ativo', true)
      app.save(rec)
    }

    // 3) prova: reabre e falha se o select não gravou o que devia
    var conferido = app.findCollectionByNameOrId('mensagens_automaticas')
    var campoConferido = conferido.fields.getByName('finalidade')
    for (i = 0; i < FINALIDADES_NOVAS.length; i++) {
      var achou = false
      for (var j = 0; j < campoConferido.values.length; j++) {
        if (campoConferido.values[j] === FINALIDADES_NOVAS[i]) {
          achou = true
        }
      }
      if (!achou) {
        throw new Error('select finalidade sem o valor ' + FINALIDADES_NOVAS[i])
      }
      var registro = null
      try {
        registro = app.findFirstRecordByData(
          'mensagens_automaticas',
          'finalidade',
          FINALIDADES_NOVAS[i],
        )
      } catch (e) {
        registro = null
      }
      if (!registro) {
        throw new Error('sem mensagem para a finalidade ' + FINALIDADES_NOVAS[i])
      }
    }
  },
  (app) => {
    // down: remove só as sementes com nome exato e tira os valores do select
    var col = app.findCollectionByNameOrId('mensagens_automaticas')
    for (var i = 0; i < SEMENTES.length; i++) {
      try {
        var rec = app.findFirstRecordByData('mensagens_automaticas', 'nome', SEMENTES[i].nome)
        app.delete(rec)
      } catch (e) {}
    }
    var campo = col.fields.getByName('finalidade')
    if (campo) {
      var restantes = []
      for (var k = 0; k < campo.values.length; k++) {
        if (FINALIDADES_NOVAS.indexOf(campo.values[k]) === -1) {
          restantes.push(campo.values[k])
        }
      }
      campo.values = restantes
      app.save(col)
    }
  },
)
