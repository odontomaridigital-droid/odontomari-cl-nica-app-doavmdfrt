/// <reference path="../pb_data/types.d.ts" />

/**
 * 0034 — Nome correto da clínica e da dentista nas mensagens ao paciente.
 * (pedido do MarkeOdonto, aprovado pelo Fernando em 24/11/2026)
 *
 * POR QUÊ: o site oficial passou a dizer "Consultório Odontomari" em 22/11/2026
 * e o app ficou para trás. Toda mensagem de WhatsApp saía com o nome errado, e o
 * texto do lembrete tinha o nome escrito à mão — trocar só a configuração não
 * resolveria aquela mensagem.
 *
 * O QUE MUDA (coleção `configuracoes`):
 *   1. nome_clinica:  "Clínica Odontomari"  -> "Consultório Odontomari"
 *   2. dentista_nome: nome civil completo    -> "Dra. Marinalva Cordeiro"
 *      O nome civil completo não deve aparecer em mensagem ao paciente.
 *   3. mensagem_lembrete_padrao: nome correto no texto e passa a oferecer
 *      remarcar (o texto anterior não oferecia).
 *
 * ⚠ POR QUE O TEXTO DO LEMBRETE NÃO USA {clinica} AINDA: o build que está no ar
 * em app.odontomari.com.br é anterior à correção da tela de Lembretes, e aquela
 * tela substituía só {paciente}, {data} e {hora} — com {clinica} no texto o
 * paciente receberia a palavra "{clinica}" literal. O código já foi corrigido;
 * a variável entra no texto na mesma publicação em que o build novo subir. Até
 * lá o nome correto vai escrito no texto, que funciona nos dois builds.
 *
 * REVERSÍVEL: o down volta os três valores anteriores.
 */
migrate(
  (app) => {
    // Constantes dentro do callback: no runtime do PocketBase o que é declarado
    // no topo do arquivo não é visível dentro do migrate.
    var NOME_CLINICA = 'Consultório Odontomari'
    var DENTISTA_NOME = 'Dra. Marinalva Cordeiro'
    var TEXTO_LEMBRETE =
      'Olá {paciente}, confirmamos sua consulta no Consultório Odontomari no dia {data} às {hora}. Para confirmar ou remarcar, responda esta mensagem.'

    var col = app.findCollectionByNameOrId('configuracoes')

    // O `valor` é campo JSON gravado pelo app como string serializada. Dependendo
    // de como o runtime devolve, pode vir com as aspas do JSON em volta — daí a
    // normalização: serve para gravar e para conferir.
    function normalizar(v) {
      var s = String(v === null || v === undefined ? '' : v)
      s = s.replace(/^\s+/, '').replace(/\s+$/, '')
      if (s.length > 1 && s.charAt(0) === '"' && s.charAt(s.length - 1) === '"') {
        s = s.substring(1, s.length - 1)
      }
      return s
    }

    function gravar(chave, valor) {
      var rec = null
      try {
        rec = app.findFirstRecordByData('configuracoes', 'chave', chave)
      } catch (e) {
        rec = null
      }
      if (!rec) {
        rec = new Record(col)
        rec.set('chave', chave)
      }
      rec.set('valor', JSON.stringify(valor))
      app.save(rec)
    }

    function ler(chave) {
      var rec = app.findFirstRecordByData('configuracoes', 'chave', chave)
      return normalizar(rec.get('valor'))
    }

    gravar('nome_clinica', NOME_CLINICA)
    gravar('dentista_nome', DENTISTA_NOME)
    gravar('mensagem_lembrete_padrao', TEXTO_LEMBRETE)

    // ---- PROVA 1: o que ficou gravado é o que foi pedido ----
    if (ler('nome_clinica') !== NOME_CLINICA) {
      throw new Error('nome_clinica nao ficou como esperado: [' + ler('nome_clinica') + ']')
    }
    if (ler('dentista_nome') !== DENTISTA_NOME) {
      throw new Error('dentista_nome nao ficou como esperado: [' + ler('dentista_nome') + ']')
    }
    if (ler('mensagem_lembrete_padrao') !== TEXTO_LEMBRETE) {
      throw new Error(
        'mensagem_lembrete_padrao nao ficou como esperado: [' +
          ler('mensagem_lembrete_padrao') +
          ']',
      )
    }

    // ---- PROVA 2: a mensagem do lembrete renderiza com o nome certo ----
    var lembrete = ler('mensagem_lembrete_padrao')
      .split('{paciente}')
      .join('Maria Souza')
      .split('{primeiro_nome}')
      .join('Maria')
      .split('{data}')
      .join('25/11/2026')
      .split('{hora}')
      .join('09:00')

    var esperadoLembrete =
      'Olá Maria Souza, confirmamos sua consulta no Consultório Odontomari no dia 25/11/2026 às 09:00. Para confirmar ou remarcar, responda esta mensagem.'
    if (lembrete !== esperadoLembrete) {
      throw new Error('lembrete renderizou diferente do esperado: [' + lembrete + ']')
    }

    // ---- PROVA 3: {primeiro_nome} + {clinica} + {dentista} juntos ----
    var teste = 'Olá {primeiro_nome}! Aqui é da equipe do {clinica}, falando em nome de {dentista}.'
      .split('{primeiro_nome}')
      .join('Maria')
      .split('{clinica}')
      .join(ler('nome_clinica'))
      .split('{dentista}')
      .join(ler('dentista_nome'))

    var testeEsperado =
      'Olá Maria! Aqui é da equipe do Consultório Odontomari, falando em nome de Dra. Marinalva Cordeiro.'
    if (teste !== testeEsperado) {
      throw new Error('teste de variaveis renderizou diferente: [' + teste + ']')
    }

    // ---- PROVA 4: sem nome antigo e sem nome civil completo ----
    var tudo = lembrete + ' | ' + teste
    if (tudo.indexOf('Clínica Odontomari') !== -1) {
      throw new Error('ainda ha o nome antigo da clinica em mensagem ao paciente')
    }
    if (tudo.indexOf('Marinalva Freitas da Silva Cordeiro') !== -1) {
      throw new Error('ha nome civil completo da dentista em mensagem ao paciente')
    }

    console.log('[0034] nome_clinica=' + ler('nome_clinica'))
    console.log('[0034] dentista_nome=' + ler('dentista_nome'))
    console.log('[0034] lembrete=' + lembrete)
    console.log('[0034] teste_variaveis=' + teste)
  },
  (app) => {
    var col = app.findCollectionByNameOrId('configuracoes')

    function gravar(chave, valor) {
      var rec = null
      try {
        rec = app.findFirstRecordByData('configuracoes', 'chave', chave)
      } catch (e) {
        rec = null
      }
      if (!rec) {
        rec = new Record(col)
        rec.set('chave', chave)
      }
      rec.set('valor', JSON.stringify(valor))
      app.save(rec)
    }

    gravar('nome_clinica', 'Clínica Odontomari')
    gravar('dentista_nome', 'Marinalva Freitas da Silva Cordeiro')
    gravar(
      'mensagem_lembrete_padrao',
      'Olá {paciente}, confirmamos sua consulta odontológica na Clínica Odontomari no dia {data} às {hora}. Para confirmar ou remarcar, por favor responda esta mensagem.',
    )
  },
)
