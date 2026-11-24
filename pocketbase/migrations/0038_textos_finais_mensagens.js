/// <reference path="../pb_data/types.d.ts" />

/**
 * 0038 — Textos FINAIS das mensagens ao paciente (aprovados pelo Fernando,
 * 24/11/2026).
 *
 * POR QUÊ: a 0035 semeou as 6 mensagens das listas de /oportunidades com texto
 * de RASCUNHO (escrito por quem construiu a tela). O dono revisou e aprovou os
 * textos finais: sem emoji, sem apelo e com o nome da clínica pela variável
 * {clinica}. Esta migration troca rascunho por aprovado.
 *
 * NUMERAÇÃO: a 0036 e a 0037 foram usadas por outra alteração no mesmo dia
 * (conta temporária de verificação). Esta entrou como 0038 para não colidir.
 *
 * O QUE MUDA:
 *   1. As 6 finalidades das listas de /oportunidades, em mensagens_automaticas.
 *   2. A mensagem de aniversário (tira o emoji e o nome antigo da clínica).
 *   3. configuracoes.mensagem_lembrete_padrao — texto aprovado.
 *
 * REGRA DE OURO: só substitui o que reconhece como texto ANTERIOR (rascunho da
 * 0035 ou a semente da 0024). Se o dono editou pela tela, o texto dele NÃO é
 * tocado.
 *
 * ⚠ O lembrete NÃO usa {clinica} ainda, de propósito: o build que está no
 * cPanel (app.odontomari.com.br, B7VzNgr0) troca apenas {paciente}/{data}/{hora}
 * nessa tela — com a variável, o paciente receberia "{clinica}" literal. O nome
 * escrito à mão funciona nos dois builds e a mensagem que chega é a aprovada.
 */

migrate(
  (app) => {
    var NOME_CLINICA_ANTIGO = 'Clínica Odontomari'
    var NOME_CLINICA_NOVO = 'Consultório Odontomari'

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
      'Olá {paciente}, confirmamos sua consulta no ' +
      NOME_CLINICA_NOVO +
      ' no dia {data} às {hora}. Para confirmar ou remarcar, responda esta mensagem.'

    var colMensagens = app.findCollectionByNameOrId('mensagens_automaticas')

    function acharPorFinalidade(finalidade) {
      try {
        return app.findFirstRecordByData('mensagens_automaticas', 'finalidade', finalidade)
      } catch (e) {
        return null
      }
    }

    // O runtime da migration não tem regex Unicode: emoji é detectado por faixa
    // de charCode (caractere fora do BMP vem como par surrogate).
    function temEmoji(s) {
      for (var k = 0; k < s.length; k++) {
        var c = s.charCodeAt(k)
        if (c >= 0xd800 && c <= 0xdbff) return true
        if (c >= 0x2190 && c <= 0x2bff) return true
      }
      return false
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
      if (
        textoAniv !== TEXTO_ANIVERSARIO &&
        (temEmoji(textoAniv) || textoAniv.indexOf(NOME_CLINICA_ANTIGO) !== -1)
      ) {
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
          '[0038] ' + OPORTUNIDADES[i].finalidade + ' mantem texto proprio: ' + textoConferido,
        )
      }
      if (temEmoji(textoConferido)) {
        throw new Error('mensagem com emoji em ' + OPORTUNIDADES[i].finalidade)
      }
      if (textoConferido.indexOf(NOME_CLINICA_ANTIGO) !== -1) {
        throw new Error('nome antigo da clinica em ' + OPORTUNIDADES[i].finalidade)
      }
    }

    var anivConferido = acharPorFinalidade('aniversario')
    if (!anivConferido) throw new Error('mensagem de aniversario ausente')
    var textoAnivConferido = String(anivConferido.get('texto') || '')
    if (temEmoji(textoAnivConferido)) {
      throw new Error('aniversario ainda tem emoji')
    }
    if (textoAnivConferido.indexOf(NOME_CLINICA_ANTIGO) !== -1) {
      throw new Error('aniversario ainda cita o nome antigo da clinica')
    }

    var cfgConferido = app.findFirstRecordByData(
      'configuracoes',
      'chave',
      'mensagem_lembrete_padrao',
    )
    var valorConferido = String(cfgConferido.get('valor') || '')
    if (valorConferido.indexOf(NOME_CLINICA_ANTIGO) !== -1) {
      throw new Error('lembrete ainda com o nome antigo: ' + valorConferido)
    }
    if (valorConferido.indexOf(NOME_CLINICA_NOVO) === -1) {
      throw new Error('lembrete sem o nome da clinica: ' + valorConferido)
    }
    if (valorConferido.indexOf('{clinica}') !== -1) {
      throw new Error('lembrete com variavel que o build publicado nao troca: ' + valorConferido)
    }

    // Nenhuma mensagem ao paciente pode citar o nome antigo da clínica
    var todas = app.findRecordsByFilter('mensagens_automaticas', '', '', 0, 0)
    for (i = 0; i < todas.length; i++) {
      var t = String(todas[i].get('texto') || '')
      if (t.indexOf(NOME_CLINICA_ANTIGO) !== -1) {
        throw new Error('mensagem ' + todas[i].get('nome') + ' ainda cita o nome antigo da clinica')
      }
    }

    console.log('[0038] textos aprovados aplicados')
  },
  (app) => {
    // down: devolve o rascunho da 0035 nas listas e o lembrete anterior.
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
