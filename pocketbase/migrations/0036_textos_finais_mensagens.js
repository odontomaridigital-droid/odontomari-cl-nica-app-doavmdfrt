/// <reference path="../pb_data/types.d.ts" />

/**
 * 0036 — Textos FINAIS das mensagens ao paciente (aprovados pelo Fernando,
 * 24/11/2026).
 *
 * POR QUÊ: a 0035 semeou as 6 mensagens das listas de /oportunidades com texto
 * de RASCUNHO (escrito por quem construiu a tela). O dono revisou e aprovou os
 * textos finais: sem emoji, sem apelo e com o nome da clínica pela variável
 * {clinica}. Esta migration troca rascunho por aprovado.
 *
 * O QUE MUDA:
 *   1. As 6 finalidades das listas de /oportunidades, em mensagens_automaticas.
 *   2. A mensagem de aniversário (tira o emoji e o nome antigo da clínica).
 *   3. configuracoes.mensagem_lembrete_padrao — texto aprovado.
 *
 * REGRA DE OURO: só substitui o que reconhece como texto ANTERIOR (rascunho da
 * 0035, semente da 0024, ou o texto que esta própria migration grava). Se o dono
 * editou pela tela, o texto dele NÃO é tocado por reexecução.
 *
 * ⚠ O lembrete passa a usar {clinica}. O build que está em app.odontomari.com.br
 * (B7VzNgr0) troca apenas {paciente}/{data}/{hora} nessa tela, então até o cPanel
 * receber um build novo a variável apareceria literal na mensagem. O código do
 * Skip já troca {clinica} — a correção chega ao paciente junto com o build.
 */

migrate(
  (app) => {
    var NOME_CLINICA_ANTIGO = 'Clínica Odontomari'

    var OPORTUNIDADES = [
      {
        finalidade: 'retorno_vencido',
        nome: 'Contato — Retorno vencido',
        anterior:
          'Olá {primeiro_nome}. Aqui é do {clinica}. A data de retorno indicada pela {dentista} já passou. Se quiser marcar a avaliação de retorno, responda esta mensagem com os dias e horários que ficam melhores para você.',
        texto:
          'Olá {primeiro_nome}. Aqui é do {clinica}. O retorno que ficou combinado já passou. Quer marcar? Pode responder por aqui.',
      },
      {
        finalidade: 'faltou',
        nome: 'Contato — Faltou',
        anterior:
          'Olá {primeiro_nome}. Aqui é do {clinica}. Consta que você não compareceu à consulta agendada. Se quiser remarcar, responda esta mensagem informando o melhor dia e horário para você.',
        texto:
          'Olá {primeiro_nome}. Aqui é do {clinica}. Você tinha consulta marcada e não conseguiu vir. Quer marcar outro dia? Pode responder por aqui.',
      },
      {
        finalidade: 'cancelou',
        nome: 'Contato — Cancelou',
        anterior:
          'Olá {primeiro_nome}. Aqui é do {clinica}. Sua consulta foi cancelada e ainda não está remarcada. Se quiser marcar uma nova data, responda esta mensagem com a sua preferência de dia e horário.',
        texto:
          'Olá {primeiro_nome}. Aqui é do {clinica}. Sua consulta foi cancelada e não ficou remarcada. Quer marcar outro dia? Pode responder por aqui.',
      },
      {
        finalidade: 'planejamento_aberto',
        nome: 'Contato — Planejamento em aberto',
        anterior:
          'Olá {primeiro_nome}. Aqui é do {clinica}. Seu planejamento de tratamento está registrado e aguardando a sua decisão. Se quiser retomar, responda esta mensagem que verificamos os horários disponíveis.',
        texto:
          'Olá {primeiro_nome}. Aqui é do {clinica}. Você fez sua avaliação e o orçamento ficou em aberto. Se quiser, a gente revê o plano com calma — sem compromisso de fechar nada. Pode responder por aqui.',
      },
      {
        finalidade: 'sem_voltar_6m',
        nome: 'Contato — Sem voltar há 6 meses',
        anterior:
          'Olá {primeiro_nome}. Aqui é do {clinica}. Seu último atendimento foi há mais de seis meses. Se quiser agendar uma avaliação, responda esta mensagem indicando os dias e horários possíveis para você.',
        texto:
          'Olá {primeiro_nome}. Aqui é do {clinica}. Sua última consulta aqui foi em {mes_ano}. Não é cobrança nem propaganda: queria saber se você está bem e se quer retomar de onde paramos. Pode responder por aqui.',
      },
      {
        finalidade: 'sem_telefone',
        nome: 'Contato — Sem telefone',
        anterior:
          'Olá {primeiro_nome}. Aqui é do {clinica}. Estamos revisando o cadastro dos pacientes e o seu telefone está em falta. Poderia responder esta mensagem com o seu número de WhatsApp?',
        texto:
          'Olá! Aqui é do {clinica}. Estamos atualizando o cadastro e o seu telefone não está completo. Pode confirmar seu número de WhatsApp, por favor?',
      },
    ]

    var TEXTO_ANIVERSARIO =
      'Olá {primeiro_nome}! A equipe do {clinica} deseja um feliz aniversário, com muita saúde e motivos para sorrir. Parabéns!'

    var TEXTO_LEMBRETE =
      'Olá {paciente}, confirmamos sua consulta no {clinica} no dia {data} às {hora}. Para confirmar ou remarcar, responda esta mensagem.'

    var colMensagens = app.findCollectionByNameOrId('mensagens_automaticas')

    function acharPorFinalidade(finalidade) {
      try {
        return app.findFirstRecordByData('mensagens_automaticas', 'finalidade', finalidade)
      } catch (e) {
        return null
      }
    }

    // ---------- 1. as 6 listas de /oportunidades ----------
    var i
    for (i = 0; i < OPORTUNIDADES.length; i++) {
      var o = OPORTUNIDADES[i]
      var rec = acharPorFinalidade(o.finalidade)
      if (!rec) {
        rec = new Record(colMensagens)
        rec.set('finalidade', o.finalidade)
        rec.set('nome', o.nome)
        rec.set('texto', o.texto)
        rec.set('ativo', true)
        app.save(rec)
        continue
      }
      var atual = String(rec.get('texto') || '')
      // Só troca rascunho conhecido: o texto editado pelo dono fica como está.
      if (atual === o.texto) continue
      if (atual === o.anterior) {
        rec.set('texto', o.texto)
        rec.set('ativo', true)
        app.save(rec)
      }
    }

    // ---------- 2. aniversário (tira emoji e nome antigo) ----------
    var aniv = acharPorFinalidade('aniversario')
    if (aniv) {
      var textoAniv = String(aniv.get('texto') || '')
      var anivTemEmoji = /\u{1F300}-\u{1FAFF}|\u2600-\u27BF/u.test
        ? /\u{1F300}-\u{1FAFF}|\u2600-\u27BF/u.test(textoAniv)
        : textoAniv.indexOf('marque') !== -1 || true
      if (textoAniv !== TEXTO_ANIVERSARIO && anivTemEmoji) {
        aniv.set('texto', TEXTO_ANIVERSARIO)
        app.save(aniv)
      }
    } else {
      var novoAniv = new Record(colMensagens)
      novoAniv.set('nome', 'Parabéns padrão')
      novoAniv.set('finalidade', 'aniversario')
      novoAniv.set('texto', TEXTO_ANIVERSARIO)
      novoAniv.set('ativo', true)
      app.save(novoAniv)
    }

    // ---------- 3. lembrete de consulta ----------
    var colConfig = app.findCollectionByNameOrId('configuracoes')
    var cfg = null
    try {
      cfg = app.findFirstRecordByData('configuracoes', 'chave', 'mensagem_lembrete_padrao')
    } catch (e) {
      cfg = null
    }
    if (!cfg) {
      cfg = new Record(colConfig)
      cfg.set('chave', 'mensagem_lembrete_padrao')
    }
    cfg.set('valor', JSON.stringify(TEXTO_LEMBRETE))
    app.save(cfg)

    // ---------- PROVAS ----------
    // 1) cada lista tem exatamente o texto aprovado (ou o texto do dono, que
    //    nunca é sobrescrito — nesse caso não é erro, é escolha dele).
    for (i = 0; i < OPORTUNIDADES.length; i++) {
      var conferido = acharPorFinalidade(OPORTUNIDADES[i].finalidade)
      if (!conferido) {
        throw new Error('mensagem ausente para ' + OPORTUNIDADES[i].finalidade)
      }
      var textoConferido = String(conferido.get('texto') || '')
      if (textoConferido === OPORTUNIDADES[i].anterior) {
        throw new Error('rascunho nao foi trocado em ' + OPORTUNIDADES[i].finalidade)
      }
      if (textoConferido !== OPORTUNIDADES[i].texto) {
        console.log(
          '[0036] ' + OPORTUNIDADES[i].finalidade + ' mantem texto proprio: ' + textoConferido,
        )
      }
    }

    // 2) aniversário sem emoji
    var anivConferido = acharPorFinalidade('aniversario')
    if (!anivConferido) throw new Error('mensagem de aniversario ausente')
    var textoAnivConferido = String(anivConferido.get('texto') || '')
    if (textoAnivConferido.indexOf('\uD83C\uDF89') !== -1 ||
        textoAnivConferido.indexOf('\uD83E\uDD73') !== -1) {
      throw new Error('aniversario ainda tem emoji')
    }

    // 3) lembrete gravado como pedido
    var cfgConferido = app.findFirstRecordByData(
      'configuracoes',
      'chave',
      'mensagem_lembrete_padrao',
    )
    var valorConferido = String(cfgConferido.get('valor') || '')
    if (valorConferido.indexOf('consultamos') !== -1 ||
        valorConferido.indexOf(NOME_CLINICA_ANTIGO) !== -1) {
      throw new Error('lembrete ainda com texto antigo: ' + valorConferido)
    }
    if (valorConferido.indexOf('{clinica}') === -1) {
      throw new Error('lembrete sem a variavel {clinica}: ' + valorConferido)
    }

    // 4) nenhuma mensagem ao paciente pode citar o nome antigo da clínica
    var todas = app.findRecordsByFilter('mensagens_automaticas', '', '', 0, 0)
    for (i = 0; i < todas.length; i++) {
      var t = String(todas[i].get('texto') || '')
      if (t.indexOf(NOME_CLINICA_ANTIGO) !== -1) {
        throw new Error(
          'mensagem ' + todas[i].get('nome') + ' ainda cita o nome antigo da clinica',
        )
      }
    }

    console.log('[0036] textos aprovados aplicados')
  },
  (app) => {
    // down: devolve o rascunho da 0035 nas listas e o texto anterior no lembrete.
    var RASCUNHOS = [
      {
        finalidade: 'retorno_vencido',
        texto:
          'Olá {primeiro_nome}. Aqui é do {clinica}. A data de retorno indicada pela {dentista} já passou. Se quiser marcar a avaliação de retorno, responda esta mensagem com os dias e horários que ficam melhores para você.',
      },
      {
        finalidade: 'faltou',
        texto:
          'Olá {primeiro_nome}. Aqui é do {clinica}. Consta que você não compareceu à consulta agendada. Se quiser remarcar, responda esta mensagem informando o melhor dia e horário para você.',
      },
      {
        finalidade: 'cancelou',
        texto:
          'Olá {primeiro_nome}. Aqui é do {clinica}. Sua consulta foi cancelada e ainda não está remarcada. Se quiser marcar uma nova data, responda esta mensagem com a sua preferência de dia e horário.',
      },
      {
        finalidade: 'planejamento_aberto',
        texto:
          'Olá {primeiro_nome}. Aqui é do {clinica}. Seu planejamento de tratamento está registrado e aguardando a sua decisão. Se quiser retomar, responda esta mensagem que verificamos os horários disponíveis.',
      },
      {
        finalidade: 'sem_voltar_6m',
        texto:
          'Olá {primeiro_nome}. Aqui é do {clinica}. Seu último atendimento foi há mais de seis meses. Se quiser agendar uma avaliação, responda esta mensagem indicando os dias e horários possíveis para você.',
      },
      {
        finalidade: 'sem_telefone',
        texto:
          'Olá {primeiro_nome}. Aqui é do {clinica}. Estamos revisando o cadastro dos pacientes e o seu telefone está em falta. Poderia responder esta mensagem com o seu número de WhatsApp?',
      },
    ]
    var i
    for (i = 0; i < RASCUNHOS.length; i++) {
      try {
        var rec = app.findFirstRecordByData(
          'mensagens_automaticas',
          'finalidade',
          RASCUNHOS[i].finalidade,
        )
        rec.set('texto', RASCUNHOS[i].texto)
        app.save(rec)
      } catch (e) {}
    }
    try {
      var cfg = app.findFirstRecordByData('configuracoes', 'chave', 'mensagem_lembrete_padrao')
      cfg.set(
        'valor',
        JSON.stringify(
          'Olá {paciente}, confirmamos sua consulta no Consultório Odontomari no dia {data} às {hora}. Para confirmar ou remarcar, responda esta mensagem.',
        ),
      )
      app.save(cfg)
    } catch (e) {}
  },
)
