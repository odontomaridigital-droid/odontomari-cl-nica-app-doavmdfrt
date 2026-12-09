/// <reference path="../pb_data/types.d.ts" />

// 0075 — PREPARAÇÃO DA PROVA do "Organizar com IA" (conta temporária).
//
// PROVA DO QUE: que POST /backend/v1/texto/organizar e
// POST /backend/v1/prontuario/estruturar voltam a responder 200 com o texto
// organizado depois da correção do ReferenceError (`correcoesIaParaPrompt is
// not defined`) nos hooks — e que a correção cadastrada em `correcoes_ia` é
// aplicada ao texto devolvido.
//
// COMO: cria uma conta TEMPORÁRIA de administrador (senha vinda do segredo
// TEMP_ORGANIZAR_PASSWORD — nunca no código) e uma correção da IA de teste em
// `correcoes_ia`. A 0076 apaga as duas e falha de propósito se alguma sobrar.
//
// Admin porque a criação em `correcoes_ia` exige papel admin nas regras da
// coleção, e é a mesma conta que faz o teste HTTP.
migrate(
  (app) => {
    const senha = $secrets.get('TEMP_ORGANIZAR_PASSWORD')
    if (!senha) {
      throw new Error('segredo TEMP_ORGANIZAR_PASSWORD não configurado')
    }

    const EMAIL = 'teste.organizar.ia@odontomari.invalid'

    // ---- conta temporária (admin, some na 0076) ----
    let conta = null
    try {
      conta = app.findAuthRecordByEmail('_pb_users_auth_', EMAIL)
    } catch (_) {
      conta = null
    }
    if (!conta) {
      const users = app.findCollectionByNameOrId('_pb_users_auth_')
      conta = new Record(users)
      conta.set('email', EMAIL)
      conta.set('emailVisibility', false)
      conta.set('verified', true)
      conta.set('name', 'TESTE ORGANIZAR IA (apagar)')
      conta.set('role', 'admin')
      conta.set('inativo', false)
      conta.setPassword(senha)
      conta.set('passwordConfirm', senha)
      app.save(conta)
    } else {
      conta.setPassword(senha)
      conta.set('passwordConfirm', senha)
      conta.set('role', 'admin')
      conta.set('inativo', false)
      app.save(conta)
    }

    // ---- correção da IA de teste ----
    // O texto ditado e o entendimento são inventados e sem sentido clínico de
    // propósito: se aparecerem no texto devolvido, foi a correção que agiu.
    let correcao = null
    try {
      correcao = app.findFirstRecordByData('correcoes_ia', 'texto_dito', 'canal do dente de teste')
    } catch (_) {
      correcao = null
    }
    if (!correcao) {
      const col = app.findCollectionByNameOrId('correcoes_ia')
      correcao = new Record(col)
      correcao.set('texto_dito', 'canal do dente de teste')
      correcao.set('entendimento_correto', 'tratamento endodôntico UNICO do dente de teste')
      correcao.set('ativo', true)
      correcao.set('autor', conta.id)
      app.save(correcao)
    }

    // Verificação: a conta precisa existir como admin, com a correção ativa.
    const conf = app.findAuthRecordByEmail('_pb_users_auth_', EMAIL)
    if (conf.get('role') !== 'admin') {
      throw new Error('conta temporária de prova não ficou como admin')
    }
    const confCorrecao = app.findFirstRecordByData(
      'correcoes_ia',
      'texto_dito',
      'canal do dente de teste',
    )
    if (!confCorrecao.getBool('ativo')) {
      throw new Error('correção de prova não ficou ativa')
    }
  },
  (app) => {
    // Reverso: nada a desfazer (a 0076 apaga os dados temporários).
  },
)
