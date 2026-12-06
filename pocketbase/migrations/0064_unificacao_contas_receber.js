// 0064 — C2 (Fase 2 do Plano de Correções Revisado): UNIFICAÇÃO DAS CONTAS A RECEBER.
//
// O sistema passa a ter UMA estrutura de recebíveis: financeiro_receitas +
// financeiro_parcelas (o "sistema novo", já usado pela aba Financeiro).
// A coleção antiga contas_receber fica CONGELADA: nenhuma escrita (create,
// update, delete) é permitida a nenhum perfil; a leitura permanece para
// consulta histórica. A barreira em dobro também existe em hook (servidor).
//
// Campos novos em financeiro_parcelas, equivalentes aos que Recibos/Resumo do
// IR usava em contas_receber (mapa C2, recomendação de unificação):
//   · recibo_emitido, recibo_emitido_em, recibo_numero, recibo_marcado_por,
//     sem_recibo, sem_recibo_motivo — controle do Receita Saúde;
//   · condicao, maquina, taxa_percentual, valor_liquido — condição de
//     pagamento no aceite do Planejamento (cartão/máquina/repasse).
//
// Migração de DADOS: contas_receber foi verificada VAZIA em produção e preview
// antes desta migração (backup JSON no repositório em
// pocketbase/backups/backup_c2_contas_a_receber.json), portanto não há o que
// copiar; o bloco de cópia abaixo fica como garantia idempotente caso algum
// registro tenha surgido entre o backup e a aplicação.
//
// Idempotente: campos só são criados se não existirem; regras só trocam se
// ainda forem as antigas; cópia de dados pula coleções vazias.
migrate(
  (app) => {
    // ---------- 1) Campos de recibo + condição em financeiro_parcelas ----------
    let parcelas
    try {
      parcelas = app.findCollectionByNameOrId('financeiro_parcelas')
    } catch (_) {
      parcelas = null
    }
    if (parcelas) {
      const nomesExistentes = {}
      for (const f of parcelas.fields) {
        nomesExistentes[f.name] = true
      }

      function temCampo(nome) {
        return !!nomesExistentes[nome]
      }

      // PocketBase exige o ID interno da coleção no campo relation — busca os
      // IDs reais pelo nome (o erro anterior usava o NOME no collectionId).
      const idUsers = '_pb_users_auth_'
      const idCondicoes = app.findCollectionByNameOrId('condicoes_pagamento').id
      const idMaquinas = app.findCollectionByNameOrId('maquinas').id

      // Na JSVM, fields.add exige um core.Field construído; o construtor genérico
      // Field(dados) aceita objeto com name/type/opções e desserializa via JSON.
      function addField(dados) {
        if (temCampo(dados.name)) return
        parcelas.fields.add(new Field(dados))
        nomesExistentes[dados.name] = true
      }

      addField({ name: 'recibo_emitido', type: 'bool' })
      addField({ name: 'recibo_emitido_em', type: 'date' })
      addField({ name: 'recibo_numero', type: 'text' })
      addField({
        name: 'recibo_marcado_por',
        type: 'relation',
        collectionId: idUsers,
        maxSelect: 1,
      })
      addField({ name: 'sem_recibo', type: 'bool' })
      addField({ name: 'sem_recibo_motivo', type: 'text' })
      addField({ name: 'condicao', type: 'relation', collectionId: idCondicoes, maxSelect: 1 })
      addField({ name: 'maquina', type: 'relation', collectionId: idMaquinas, maxSelect: 1 })
      addField({ name: 'taxa_percentual', type: 'number' })
      addField({ name: 'valor_liquido', type: 'number' })

      app.save(parcelas)
    }

    // ---------- 2) Congelar a coleção antiga contas_receber ----------
    // Regra null = ninguém (nem admin do app) escreve; só o servidor
    // (superuser interno) poderia, e o hook recusa. Leitura mantida.
    let contas
    try {
      contas = app.findCollectionByNameOrId('contas_receber')
    } catch (_) {
      contas = null
    }
    if (contas) {
      if (contas.createRule !== null) {
        contas.createRule = null
      }
      if (contas.updateRule !== null) {
        contas.updateRule = null
      }
      if (contas.deleteRule !== null) {
        contas.deleteRule = null
      }
      app.save(contas)
    }

    // ---------- 3) Migração de dados (garantia; esperado 0 registros) ----------
    // Para cada registro que existir em contas_receber, cria o equivalente no
    // sistema novo: um financeiro_receitas (1 por planejamento) com parcelas 1:1.
    if (contas) {
      const antigas = app.findRecordsByFilter('contas_receber', '', '-vencimento', 5000, 0)
      if (antigas.length > 0) {
        // Agrupa por planejamento (orcamento) — 1 recebimento novo por grupo.
        const porOrcamento = {}
        for (const conta of antigas) {
          const chave = conta.getString('orcamento') || '(avulso:' + conta.id + ')'
          if (!porOrcamento[chave]) {
            porOrcamento[chave] = []
          }
          porOrcamento[chave].push(conta)
        }

        for (const chave in porOrcamento) {
          const grupo = porOrcamento[chave]
          // Já unificado antes (reexecução)? pula o grupo inteiro.
          const orcamentoId = grupo[0].getString('orcamento')
          if (orcamentoId !== '') {
            const jaTem = app.findRecordsByFilter(
              'financeiro_receitas',
              'orcamento = {:o}',
              '',
              1,
              0,
              { o: orcamentoId },
            )
            if (jaTem.length > 0) {
              continue
            }
          }

          const primeira = grupo[0]
          const total = grupo.reduce((s, c) => s + c.getFloat('valor'), 0)
          const nova = new Record(app.findCollectionByNameOrId('financeiro_receitas'))
          nova.set('paciente', primeira.getString('paciente'))
          nova.set('orcamento', orcamentoId)
          nova.set('area', '')
          nova.set(
            'descricao',
            primeira.getString('descricao') || 'Recebimento unificado (C2) do planejamento',
          )
          nova.set('valor_total', total)
          nova.set('num_parcelas', grupo.length)
          nova.set('meio_pagamento', 'dinheiro')
          nova.set('observacoes', 'Migrado da coleção antiga contas_receber na unificação C2.')
          nova.set('lancado_por', '')
          app.save(nova)

          for (const conta of grupo) {
            const parcela = new Record(app.findCollectionByNameOrId('financeiro_parcelas'))
            parcela.set('receita', nova.id)
            parcela.set('numero', conta.getInt('parcela') || 1)
            parcela.set('total_parcelas', conta.getInt('total_parcelas') || grupo.length)
            parcela.set('valor', conta.getFloat('valor'))
            parcela.set('vencimento', conta.getDateTime('vencimento'))
            const recebida = conta.getString('status') === 'recebido'
            parcela.set('status', recebida ? 'paga' : 'aberta')
            if (recebida) {
              parcela.set('data_pagamento', conta.getDateTime('pago_em'))
            }
            parcela.set('meio_pagamento', '')
            parcela.set('taxa_percentual', conta.getFloat('taxa_percentual'))
            parcela.set('valor_liquido', conta.getFloat('valor_liquido'))
            parcela.set('condicao', conta.getString('condicao'))
            parcela.set('maquina', conta.getString('maquina'))
            parcela.set('recibo_emitido', conta.getBool('recibo_emitido'))
            if (conta.getString('recibo_emitido_em') !== '') {
              parcela.set('recibo_emitido_em', conta.getDateTime('recibo_emitido_em'))
            }
            parcela.set('recibo_numero', conta.getString('recibo_numero'))
            parcela.set('recibo_marcado_por', conta.getString('recibo_marcado_por'))
            parcela.set('sem_recibo', conta.getBool('sem_recibo'))
            parcela.set('sem_recibo_motivo', conta.getString('sem_recibo_motivo'))
            app.save(parcela)
          }
        }
      }
    }
  },
  (app) => {
    // Reverso: devolve as regras antigas de contas_receber e remove os campos
    // criados (os dados migrados em financeiro_* permanecem).
    let contas
    try {
      contas = app.findCollectionByNameOrId('contas_receber')
    } catch (_) {
      return
    }
    contas.createRule = "(@request.auth.role != 'leitura') && (@request.auth.id != '')"
    contas.updateRule = "(@request.auth.role != 'leitura') && (@request.auth.id != '')"
    contas.deleteRule =
      "(@request.auth.role != 'leitura') && (@request.auth.id != '' && @request.auth.role = 'admin')"
    app.save(contas)

    let parcelas
    try {
      parcelas = app.findCollectionByNameOrId('financeiro_parcelas')
    } catch (_) {
      return
    }
    const recibo = [
      'recibo_emitido',
      'recibo_emitido_em',
      'recibo_numero',
      'recibo_marcado_por',
      'sem_recibo',
      'sem_recibo_motivo',
      'condicao',
      'maquina',
      'taxa_percentual',
      'valor_liquido',
    ]
    for (const nome of recibo) {
      try {
        const f = parcelas.fields.getByName(nome)
        if (f) {
          parcelas.fields.removeByName(nome)
        }
      } catch (_) {
        // campo inexistente — nada a remover
      }
    }
    app.save(parcelas)
  },
)
