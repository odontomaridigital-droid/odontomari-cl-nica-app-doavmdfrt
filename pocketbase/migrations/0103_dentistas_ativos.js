// 0103 — MULTI-DENTISTA PARTE 1: quem é dentista e quem está ATIVO.
//
// Até aqui o app inteiro pressupunha UMA dentista (a dona da clínica). A
// usuária pediu a Parte 1 do multi-dentista: cadastro de dentistas em
// Configurações com interruptor ativo/desativado, e uma inteligência que conta
// só dentistas ATIVOS — com 1 ativo o app continua parecendo só dela (nenhuma
// tela mostra campo de dentista); com 2+ ativos, os pontos de escolha aparecem.
//
// DECISÃO DE MODELAGEM (fechada com a usuária): dentista é o PRÓPRIO usuário
// (`users`). NÃO criamos coleção nova — os campos de dentista já vivem em
// `users` desde as migrations 0096/0101 (CRO, CPF, nascimento, especialidade).
// Faltava exatamente o que a Parte 1 pede:
//   eh_dentista    (bool) — separa dentistas de recepção/leitura/suporte.
//   dentista_ativo (bool) — o interruptor. A inteligência conta só os ativos;
//                           desligar não apaga cadastro nem histórico.
// Ambos NÃO são `hidden`: não são dado pessoal (LGPD não se aplica) e a aba
// Dentistas precisa lê-los para montar a lista e o interruptor.
//
// RÉGUA HISTÓRICA (pedida verbatim): "Registros até hoje atribuídos à dentista
// Mari". Consultas, planejamentos de tratamento e receitas existentes não têm
// campo de dentista — pertencem à clínica e NÃO são tocados (nada é apagado).
// O que a régua faz aqui: a dentista Mari (conta admin ORIGINAL da instalação,
// a primeira criada e ainda ativa — usuária confirmou que ela é a dona do CRO
// 108613/SP) nasce como dentista ATIVA. Assim, antes de qualquer cadastro novo
// a contagem é 1 ativo e o app inteiro segue se comportando como hoje.
// Contas de suporte/integração nascem DEPOIS dela — por isso a régua é "o
// primeiro admin criado", e não "qualquer admin".
//
// Idempotente: campo que já existe não é tocado; flag já ligada não é
// religada; banco vazio é no-op.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('_pb_users_auth_')

    let criouCampo = false

    if (!users.fields.getByName('eh_dentista')) {
      users.fields.add(new BoolField({ name: 'eh_dentista' }))
      criouCampo = true
    }
    if (!users.fields.getByName('dentista_ativo')) {
      users.fields.add(new BoolField({ name: 'dentista_ativo' }))
      criouCampo = true
    }

    if (criouCampo) app.save(users)

    // ===== Régua: o admin ORIGINAL (primeiro criado, ainda ativo) é a dentista
    // da clínica e nasce ATIVA. Em banco novo/limpo, se não houver admin
    // ativo, não há o que marcar — a dentista se cadastra na aba depois.
    try {
      const admins = app.findRecordsByFilter(
        'users',
        "role = 'admin' && inativo != true",
        'created',
        0,
        0,
      )
      if (admins.length > 0) {
        const original = admins[0]
        const jaEh = Boolean(original.get('eh_dentista'))
        const jaAtiva = Boolean(original.get('dentista_ativo'))
        if (!jaEh || !jaAtiva) {
          original.set('eh_dentista', true)
          original.set('dentista_ativo', true)
          app.save(original)
        }
      }
    } catch (_) {
      // Nunca derruba a migration por causa da régua: os campos já existem e a
      // dentista pode ser marcada na aba manualmente.
    }
  },
  (app) => {
    // DOWN: remove só os campos desta migration. As flags gravadas nos
    // registros somem com o campo (comportamento do PocketBase) — não há
    // histórico de dentistas apagado aqui além delas.
    try {
      const users = app.findCollectionByNameOrId('_pb_users_auth_')
      let mudou = false
      for (const nome of ['eh_dentista', 'dentista_ativo']) {
        if (users.fields.getByName(nome)) {
          users.fields.removeByName(nome)
          mudou = true
        }
      }
      if (mudou) app.save(users)
    } catch (_) {}
  },
)
