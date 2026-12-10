// Organiza um texto livre ditado, de qualquer campo do sistema.
//
// O prontuário tem o seu próprio hook (prontuario_estruturar), que separa o
// ditado em procedimentos/anotações/dente. Os outros campos — queixa do
// agendamento, observação do orçamento, mensagem, receita — precisam de outra
// coisa: um texto ÚNICO, limpo e clínico, no lugar do que foi falado.
//
// Rota: POST /backend/v1/texto/organizar
// Corpo: { texto, contexto }
//   contexto = para que serve o campo, em palavras simples. Ex.: "queixa
//   principal do paciente no agendamento", "observação do orçamento".
routerAdd(
  'POST',
  '/backend/v1/texto/organizar',
  (e) => {
    const body = e.requestInfo().body || {}
    const texto = (body.texto || '').toString().trim()
    const contexto = (body.contexto || 'observação').toString().trim()

    if (!texto) {
      throw new BadRequestError('Envie o texto ditado.')
    }
    if (texto.length > 4000) {
      throw new BadRequestError('O ditado passou de 4000 caracteres. Divida em partes.')
    }

    let instrucoes = [
      'Você organiza textos ditados numa clínica odontológica brasileira.',
      'Quem dita é a dentista ou a recepção, falando rápido, com repetições e erros de transcrição.',
      `O texto será usado como: ${contexto}.`,
      '',
      'Devolva SOMENTE o texto final, pronto para gravar no campo. Sem JSON, sem aspas, sem markdown, sem comentários.',
      '',
      'Regras:',
      '- Escreva em português do Brasil, com clareza e concisão.',
      '- Corrija a pontuação e as repetições do falante.',
      '- Use termos clínicos corretos quando o sentido for óbvio (ex.: "canal" -> "tratamento endodôntico").',
      '- Preserve TODA a informação dita. Não invente nada e não acrescente condutas que não foram faladas.',
      '- Não comece com "Paciente relata que" se o ditado já começa assim; não repita a mesma ideia.',
      '- Se o texto tiver mais de uma ideia, separe em frases.',
      '- Tamanho parecido com o do ditado: encurte a fala, nunca o conteúdo.',
      '- NUNCA devolva vazio. Se o ditado não tiver sentido clínico, devolva o texto original apenas corrigido.',
    ].join('\n')

    // Correções cadastradas pela dentista ("quando ouvir X, entenda Y").
    //
    // TUDO INLINE, de propósito: a JSVM (goja) executa o callback em outro VM,
    // que NÃO vê funções declaradas no topo do arquivo nem em outro arquivo de
    // hook. Foi exatamente isso que quebrou todos os campos: a chamada a
    // correcoesIaParaPrompt() estourava ReferenceError em toda requisição.
    //
    // A busca é opcional e NUNCA derruba o ditado: sem as correções (ou com
    // erro na busca), a IA organiza o texto só com o conhecimento geral.
    try {
      const registrosCorrecao = $app.findRecordsByFilter(
        'correcoes_ia',
        'ativo = true',
        '-created',
        50,
        0,
      )
      const linhasCorrecao = []
      for (let iCorrecao = 0; iCorrecao < registrosCorrecao.length; iCorrecao++) {
        const dito = (registrosCorrecao[iCorrecao].getString('texto_dito') || '').trim()
        const certo = (registrosCorrecao[iCorrecao].getString('entendimento_correto') || '').trim()
        if (!dito || !certo) continue
        linhasCorrecao.push('- Quando ouvir "' + dito + '", entenda "' + certo + '".')
      }
      if (linhasCorrecao.length > 0) {
        instrucoes +=
          '\n\nCORREÇÕES REGISTRADAS PELA DENTISTA (regras da clínica, valem mais do que o seu ' +
          'conhecimento geral — aplique sempre que aparecer no ditado):\n' +
          linhasCorrecao.join('\n')
      }
    } catch (errCorrecao) {
      console.log('texto_organizar: correcoes_ia indisponivel, seguindo sem elas: ' + errCorrecao)
    }

    const resposta = $ai.chat({
      model: 'fast',
      messages: [
        { role: 'system', content: instrucoes },
        { role: 'user', content: texto },
      ],
    })

    let organizado = (resposta.choices[0].message.content || '').trim()

    // O modelo pode devolver o texto cercado por ``` ... ```
    const cerca = organizado.match(/```[a-z]*\s*([\s\S]*?)```/)
    if (cerca) organizado = cerca[1].trim()

    // Tira aspas que o modelo às vezes coloca em volta do texto todo
    if (
      (organizado.startsWith('"') && organizado.endsWith('"')) ||
      (organizado.startsWith('“') && organizado.endsWith('”'))
    ) {
      organizado = organizado.slice(1, -1).trim()
    }

    // Rede de segurança: nunca devolver vazio — devolve o que a pessoa falou.
    if (!organizado) {
      return e.json(200, { ok: true, organizado: false, texto })
    }

    // GUARDA DAS VARIÁVEIS ENTRE CHAVES ({paciente}, {data}, {hora}, {tipo}...).
    //
    // Alguns campos usam variáveis que o sistema substitui depois (lembrete de
    // consulta). Se a organização sumir com uma delas, a mensagem sai quebrada
    // sem ninguém perceber. Então: comparada com o ditado original, qualquer
    // variável que EXISTIA e não vier de volta (ou vier escrita diferente) faz
    // a organização ser DESCARTADA — devolve o ditado cru, nunca quebra.
    const chavesDe = function (t) {
      const achadas = {}
      const re = /\{([^{}\n]+)\}/g
      let m
      while ((m = re.exec(t)) !== null) {
        achadas[m[1].trim().toLowerCase()] = true
      }
      return achadas
    }
    const originais = chavesDe(texto)
    const nomesOriginais = Object.keys(originais)
    if (nomesOriginais.length > 0) {
      const devolvidas = chavesDe(organizado)
      const faltando = []
      for (let iV = 0; iV < nomesOriginais.length; iV++) {
        if (!devolvidas[nomesOriginais[iV]]) faltando.push(nomesOriginais[iV])
      }
      if (faltando.length > 0) {
        console.log(
          'texto_organizar: variaveis perdidas na organizacao (' +
            faltando.join(', ') +
            ') — devolvendo o ditado original sem organizar',
        )
        return e.json(200, { ok: true, organizado: false, texto: texto })
      }
    }

    return e.json(200, { ok: true, organizado: true, texto: organizado })
  },
  $apis.requireAuth(),
)
