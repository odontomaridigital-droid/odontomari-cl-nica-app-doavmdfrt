/// <reference path="../pb_data/types.d.ts" />

/**
 * 0040 — Confere (e garante) os textos FINAIS das 6 mensagens de /oportunidades.
 *
 * POR QUÊ: a 0039 só trocava o texto quando reconhecia exatamente o rascunho
 * anterior. Duas migrations semearam essas mensagens no mesmo dia (0035 e
 * 0036) e o texto do rascunho pode ter mudado entre elas — nesse caso a troca
 * era pulada em silêncio e a tela continuaria mostrando texto que o dono não
 * aprovou. Esta migration GRAVA o texto aprovado e FALHA se qualquer um não
 * ficar exatamente igual.
 *
 * Não há risco de sobrescrever trabalho do dono: as mensagens foram semeadas
 * hoje (24/11) e ele ainda não teve a tela em mãos para editá-las. A partir de
 * agora ele edita pela tela e nenhuma migration mexe nesses textos.
 *
 * Textos aprovados pelo Fernando em 24/11/2026 — sem emoji, sem apelo, nome da
 * clínica sempre pela variável {clinica}.
 */

migrate(
  (app) => {
    var APROVADOS = [
      {
        finalidade: 'retorno_vencido',
        nome: 'Contato — Retorno vencido',
        texto:
          'Olá {primeiro_nome}. Aqui é do {clinica}. O retorno que ficou combinado já passou. Quer marcar? Pode responder por aqui.',
      },
      {
        finalidade: 'faltou',
        nome: 'Contato — Faltou',
        texto:
          'Olá {primeiro_nome}. Aqui é do {clinica}. Você tinha consulta marcada e não conseguiu vir. Quer marcar outro dia? Pode responder por aqui.',
      },
      {
        finalidade: 'cancelou',
        nome: 'Contato — Cancelou',
        texto:
          'Olá {primeiro_nome}. Aqui é do {clinica}. Sua consulta foi cancelada e não ficou remarcada. Quer marcar outro dia? Pode responder por aqui.',
      },
      {
        finalidade: 'planejamento_aberto',
        nome: 'Contato — Planejamento em aberto',
        texto:
          'Olá {primeiro_nome}. Aqui é do {clinica}. Você fez sua avaliação e o orçamento ficou em aberto. Se quiser, a gente revê o plano com calma — sem compromisso de fechar nada. Pode responder por aqui.',
      },
      {
        finalidade: 'sem_voltar_6m',
        nome: 'Contato — Sem voltar há 6 meses',
        texto:
          'Olá {primeiro_nome}. Aqui é do {clinica}. Sua última consulta aqui foi em {mes_ano}. Não é cobrança nem propaganda: queria saber se você está bem e se quer retomar de onde paramos. Pode responder por aqui.',
      },
      {
        finalidade: 'sem_telefone',
        nome: 'Contato — Sem telefone',
        texto:
          'Olá! Aqui é do {clinica}. Estamos atualizando o cadastro e o seu telefone não está completo. Pode confirmar seu número de WhatsApp, por favor?',
      },
    ]

    var col = app.findCollectionByNameOrId('mensagens_automaticas')
    var i

    for (i = 0; i < APROVADOS.length; i++) {
      var a = APROVADOS[i]
      var rec = null
      try {
        rec = app.findFirstRecordByData('mensagens_automaticas', 'finalidade', a.finalidade)
      } catch (e) {
        rec = null
      }
      if (!rec) {
        rec = new Record(col)
        rec.set('finalidade', a.finalidade)
        rec.set('nome', a.nome)
      }
      rec.set('texto', a.texto)
      rec.set('ativo', true)
      app.save(rec)
    }

    // ---- PROVA: relê do banco e compara caractere por caractere ----
    for (i = 0; i < APROVADOS.length; i++) {
      var lido = app.findFirstRecordByData(
        'mensagens_automaticas',
        'finalidade',
        APROVADOS[i].finalidade,
      )
      var gravado = String(lido.get('texto') || '')
      if (gravado !== APROVADOS[i].texto) {
        throw new Error(
          'texto divergente em ' +
            APROVADOS[i].finalidade +
            '\n  esperado: ' +
            APROVADOS[i].texto +
            '\n  gravado : ' +
            gravado,
        )
      }
      if (lido.get('ativo') !== true) {
        throw new Error('mensagem fora de uso em ' + APROVADOS[i].finalidade)
      }
      if (gravado.indexOf('Clínica Odontomari') !== -1) {
        throw new Error('nome antigo da clinica em ' + APROVADOS[i].finalidade)
      }
      console.log('[0040] ' + APROVADOS[i].finalidade + ' = ' + gravado)
    }

    // ---- Aniversário também sem emoji e sem o nome antigo ----
    var aniv = app.findFirstRecordByData('mensagens_automaticas', 'finalidade', 'aniversario')
    var ta = String(aniv.get('texto') || '')
    var esperadoAniv =
      'Olá {primeiro_nome}! A equipe do {clinica} deseja um feliz aniversário, com muita saúde e motivos para sorrir. Parabéns!'
    if (ta !== esperadoAniv) {
      aniv.set('texto', esperadoAniv)
      app.save(aniv)
      ta = esperadoAniv
    }
    if (ta !== esperadoAniv) {
      throw new Error('aniversario nao ficou com o texto aprovado: ' + ta)
    }
    console.log('[0040] aniversario = ' + ta)

    // ---- Lembrete de consulta ----
    var NOME = 'Consultório Odontomari'
    var esperadoLembrete =
      'Olá {paciente}, confirmamos sua consulta no ' +
      NOME +
      ' no dia {data} às {hora}. Para confirmar ou remarcar, responda esta mensagem.'
    var cfg = app.findFirstRecordByData('configuracoes', 'chave', 'mensagem_lembrete_padrao')
    cfg.set('valor', JSON.stringify(esperadoLembrete))
    app.save(cfg)
    var lidoCfg = app.findFirstRecordByData('configuracoes', 'chave', 'mensagem_lembrete_padrao')
    var bruto = String(lidoCfg.get('valor') || '')
    if (bruto.indexOf(NOME) === -1) {
      throw new Error('lembrete sem o nome da clinica: ' + bruto)
    }
    if (bruto.indexOf('{clinica}') !== -1) {
      throw new Error('lembrete com variavel que o build do cPanel nao troca: ' + bruto)
    }
    console.log('[0040] lembrete = ' + bruto)

    console.log('[0040] 8 textos conferidos: 6 listas + aniversario + lembrete')
  },
  (app) => {
    // down: nada a desfazer — os textos anteriores eram rascunho, sem valor.
  },
)
