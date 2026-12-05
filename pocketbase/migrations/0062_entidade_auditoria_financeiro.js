// 0062 — Item S4 do Plano de Correções Revisado: log de auditoria gerado no
// SERVIDOR, completo para o financeiro.
//
// POR QUÊ: o campo "entidade" da coleção logs_auditoria é um select que só
// aceita 9 valores — o código tentava gravar mais tipos e o servidor recusava
// EM SILÊNCIO, então todo lançamento financeiro (recebimentos, despesas,
// parcelas, baixas) fugia do log de auditoria.
//
// O QUE: amplia o select "entidade" para cobrir as seis coleções financeiro_*
// (cada uma com um valor próprio, para o log dizer exatamente qual cadastro
// mudou), além de "recusa_financeiro" (tentativa negada pela regra do servidor,
// gravada pelos hooks) e "usuario" (controle de acesso). Todos os valores
// anteriores são PRESERVADOS — o select é regravado com a união antiga + nova.
//
// Idempotente: em base vazia (migração 0009 não rodou) cria a coleção inteira
// já com a lista completa; em base cheia só amplia se faltar valor. O reverso
// devolve a lista original de 9 valores (só roda limpo porque um log recém-
// gravado com valor novo seria apagado antes pela rotina de 6 meses — e, na
// prática, o reverso desta migração nunca roda em produção).
//
// Junto com esta migração entram os hooks em pocketbase/hooks/auditoria_
// financeiro.js: gravam o log no servidor em toda escrita financeiro_* e
// registram as recusas.
migrate(
  (app) => {
    const VALORES_ANTIGOS = [
      'paciente',
      'consulta',
      'planejamento',
      'receita',
      'anamnese',
      'medicamento',
      'tipo_atendimento',
      'configuracoes',
      'bloqueio',
    ]

    const VALORES_NOVOS = [
      // cobre financeiro (S4): um valor por coleção financeiro_*
      'financeiro_receita',
      'financeiro_parcela',
      'financeiro_despesa',
      'financeiro_parcela_despesa',
      'financeiro_area_receita',
      'financeiro_categoria_despesa',
      // tentativa negada pela regra do servidor (sem flag, conta de leitura…)
      'recusa_financeiro',
      // controle de acesso (conta criada/alterada/desativada)
      'usuario',
      // mantidos para compatibilidade com registros antigos
      'procedimento',
      'mensagem',
      'maquina',
      'condicao',
      'financeiro',
      'prontuario',
    ]

    let col = null
    try {
      col = app.findCollectionByNameOrId('logs_auditoria')
    } catch (_) {
      col = null
    }

    if (!col) {
      // Base vazia: a migração 0009 ainda não rodou aqui — criar a coleção
      // já com a lista completa (o nome 'entidade' com todos os valores).
      const nova = new Collection({
        name: 'logs_auditoria',
        type: 'base',
        fields: [
          new TextField({ name: 'usuario_id', required: true }),
          new TextField({ name: 'usuario_nome', required: true }),
          new SelectField({
            name: 'papel',
            required: true,
            maxSelect: 1,
            values: ['admin', 'recepcao', 'leitura'],
          }),
          new SelectField({
            name: 'acao',
            required: true,
            maxSelect: 1,
            values: ['criou', 'editou', 'excluiu', 'login', 'recusou'],
          }),
          new SelectField({
            name: 'entidade',
            required: true,
            maxSelect: 1,
            values: [...VALORES_ANTIGOS, ...VALORES_NOVOS],
          }),
          new TextField({ name: 'registro_id' }),
          new TextField({ name: 'descricao', required: true }),
        ],
        listRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
        viewRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
        // create mantém a regra antiga: o registrarLog do frontend (paciente,
        // consulta, planejamento...) continua funcionando — o log do FINANCEIRO
        // é que passa a nascer nos hooks do servidor. Update/delete nulos:
        // append-only, ninguém edita nem apaga log pela API.
        createRule: "(@request.auth.role != 'leitura') && (@request.auth.id != '')",
        updateRule: null,
        deleteRule: null,
      })
      app.save(nova)
      return
    }

    // Base cheia: preservar os valores existentes e acrescentar os que faltam.
    const campo = col.fields.getByName('entidade')
    if (!campo) {
      col.fields.add(
        new SelectField({
          name: 'entidade',
          required: true,
          maxSelect: 1,
          values: [...VALORES_ANTIGOS, ...VALORES_NOVOS],
        }),
      )
      app.save(col)
      return
    }

    const atuais = campo.values || []
    const final = [...atuais]
    let mudou = false
    for (const valor of [...VALORES_ANTIGOS, ...VALORES_NOVOS]) {
      if (atuais.indexOf(valor) !== -1) continue
      final.push(valor)
      mudou = true
    }
    // Nunca regredir: se algum valor antigo sumiu (base estranha), devolve.
    for (const valor of VALORES_ANTIGOS) {
      if (final.indexOf(valor) !== -1) continue
      final.push(valor)
      mudou = true
    }
    if (!mudou) return
    campo.values = final
    app.save(col)

    // "acao" ganha "recusou" (tentativa negada pela regra do servidor) e
    // "papel" ganha "leitura" (a conta de leitura/bots também tenta lançar e a
    // recusa precisa ser registrada). Mesma lógica: união, nunca regressão.
    const campoAcao = col.fields.getByName('acao')
    if (campoAcao) {
      const finaisAcao = [...(campoAcao.values || [])]
      let mudouAcao = false
      for (const valor of ['criou', 'editou', 'excluiu', 'login', 'recusou']) {
        if (finaisAcao.indexOf(valor) !== -1) continue
        finaisAcao.push(valor)
        mudouAcao = true
      }
      if (mudouAcao) {
        campoAcao.values = finaisAcao
        app.save(col)
      }
    }

    const campoPapel = col.fields.getByName('papel')
    if (campoPapel) {
      const finaisPapel = [...(campoPapel.values || [])]
      let mudouPapel = false
      for (const valor of ['admin', 'recepcao', 'leitura']) {
        if (finaisPapel.indexOf(valor) !== -1) continue
        finaisPapel.push(valor)
        mudouPapel = true
      }
      if (mudouPapel) {
        campoPapel.values = finaisPapel
        app.save(col)
      }
    }
  },
  (app) => {
    // Reverso: volta a lista do select "entidade" para os 9 valores originais.
    let col = null
    try {
      col = app.findCollectionByNameOrId('logs_auditoria')
    } catch (_) {
      return
    }
    if (!col) return
    const campo = col.fields.getByName('entidade')
    if (!campo) return
    campo.values = [
      'paciente',
      'consulta',
      'planejamento',
      'receita',
      'anamnese',
      'medicamento',
      'tipo_atendimento',
      'configuracoes',
      'bloqueio',
    ]
    app.save(col)
  },
)
