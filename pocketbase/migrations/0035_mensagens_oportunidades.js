/// <reference path="../pb_data/types.d.ts" />

/**
 * 0035 — As mensagens de contato das Oportunidades passam a morar no banco.
 *
 * (Registrada no Skip Cloud como 0035 por já existir uma 0034 de outro assunto.
 * Aplicada no preview em 24/11/2026.)
 *
 * POR QUÊ: os textos das 6 listas de /oportunidades estavam FIXOS no código
 * (função mensagemWhatsApp). O dono não conseguia editar; e os textos diziam
 * "Clínica Odontomari", tinham emoji e apelo ("Sentimos sua falta") — coisa
 * que ele vetou.
 *
 * O QUE MUDA:
 *   1. O select `finalidade` de mensagens_automaticas ganha as 6 finalidades
 *      das listas de oportunidade, MANTENDO as 4 que já existiam (o aniversário
 *      da Agenda continua funcionando).
 *   2. Uma mensagem ATIVA por finalidade, sem emoji e sem apelo, com as
 *      variáveis {primeiro_nome}, {clinica}, {dentista}, {telefone} e {mes_ano}.
 *      É rascunho: o dono troca o texto pela tela, sem depender de código.
 *
 * O QUE NÃO MUDA: nenhum disparo automático. A tela continua abrindo o wa.me
 * com o texto pronto; o envio é manual.
 *
 * IDEMPOTENTE: se já existir mensagem da finalidade, o texto NÃO é
 * sobrescrito — o que o dono editou nunca se perde por reexecução.
 */

var FINALIDADES_NOVAS = [
  'planejamento_aberto',
  'retorno_vencido',
  'faltou',
  'cancelou',
  'sem_voltar_6m',
  'sem_telefone',
]

var SEMENTES = [
  {
    nome: 'Contato — Planejamento em aberto',
    finalidade: 'planejamento_aberto',
    texto:
      'Olá {primeiro_nome}. Aqui é do {clinica}. Seu planejamento de tratamento está registrado e aguardando a sua decisão. Se quiser retomar, responda esta mensagem que verificamos os horários disponíveis.',
  },
  {
    nome: 'Contato — Retorno vencido',
    finalidade: 'retorno_vencido',
    texto:
      'Olá {primeiro_nome}. Aqui é do {clinica}. A data de retorno indicada pela {dentista} já passou. Se quiser marcar a avaliação de retorno, responda esta mensagem com os dias e horários que ficam melhores para você.',
  },
  {
    nome: 'Contato — Faltou',
    finalidade: 'faltou',
    texto:
      'Olá {primeiro_nome}. Aqui é do {clinica}. Consta que você não compareceu à consulta agendada. Se quiser remarcar, responda esta mensagem informando o melhor dia e horário para você.',
  },
  {
    nome: 'Contato — Cancelou',
    finalidade: 'cancelou',
    texto:
      'Olá {primeiro_nome}. Aqui é do {clinica}. Sua consulta foi cancelada e ainda não está remarcada. Se quiser marcar uma nova data, responda esta mensagem com a sua preferência de dia e horário.',
  },
  {
    nome: 'Contato — Sem voltar há 6 meses',
    finalidade: 'sem_voltar_6m',
    texto:
      'Olá {primeiro_nome}. Aqui é do {clinica}. Seu último atendimento foi em {mes_ano}. Se quiser agendar uma avaliação, responda esta mensagem indicando os dias e horários possíveis para você.',
  },
  {
    nome: 'Contato — Sem telefone',
    finalidade: 'sem_telefone',
    texto:
      'Olá {primeiro_nome}. Aqui é do {clinica}. Estamos revisando o cadastro dos pacientes e o seu telefone está em falta. Poderia responder esta mensagem com o seu número de WhatsApp?',
  },
]

migrate(
  (app) => {
    var col = app.findCollectionByNameOrId('mensagens_automaticas')
    var campo = col.fields.getByName('finalidade')
    if (!campo) {
      throw new Error('mensagens_automaticas sem o campo finalidade')
    }

    // 1) abre o select para as 6 finalidades das listas de oportunidade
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

    // 2) semente — uma mensagem ativa por finalidade
    for (i = 0; i < SEMENTES.length; i++) {
      var s = SEMENTES[i]
      var jaTem = null
      try {
        jaTem = app.findFirstRecordByData('mensagens_automaticas', 'finalidade', s.finalidade)
      } catch (e) {
        jaTem = null
      }
      if (jaTem) {
        continue // texto do dono nunca é sobrescrito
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
    }
  },
  (app) => {
    // down: remove apenas as sementes com nome exato e volta o select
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
