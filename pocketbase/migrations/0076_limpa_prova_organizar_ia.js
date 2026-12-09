/// <reference path="../pb_data/types.d.ts" />

// 0076 — LIMPEZA da prova do "Organizar com IA" (apaga o que a 0075 criou).
//
// A prova (scripts/odontomari_prova_organizar_ia.py) confirmou, por HTTP real
// no backend de PRODUÇÃO:
//   1. POST /backend/v1/texto/organizar      -> 200, texto organizado
//   2. POST /backend/v1/prontuario/estruturar -> 200, campos separados
//   3. correção de `correcoes_ia` cadastrada -> aplicada no texto devolvido
//   4. busca indisponível                     -> 200 com o texto limpo
//   5. texto vazio                            -> 400 "Envie o texto ditado."
//
// Esta migration não deixa rastro: apaga a correção de teste (texto inventado,
// que poluiria o prompt real da dentista) e a conta temporária. Falha de
// propósito se alguma sobrar — `status: applied` aqui é a prova da limpeza.
migrate(
  (app) => {
    const EMAIL = 'teste.organizar.ia@odontomari.invalid'

    // ---- correção de teste (o texto inventado não pode ficar no prompt) ----
    let correcao = null
    try {
      correcao = app.findFirstRecordByData('correcoes_ia', 'texto_dito', 'canal do dente de teste')
    } catch (_) {
      correcao = null
    }
    if (correcao) app.delete(correcao)

    // ---- conta temporária ----
    let conta = null
    try {
      conta = app.findAuthRecordByEmail('_pb_users_auth_', EMAIL)
    } catch (_) {
      conta = null
    }
    if (conta) app.delete(conta)

    // Verificação: nada temporário pode ter sobrado.
    let sobrouConta = false
    try {
      app.findAuthRecordByEmail('_pb_users_auth_', EMAIL)
      sobrouConta = true
    } catch (_) {
      sobrouConta = false
    }
    if (sobrouConta) {
      throw new Error('conta temporária de prova do Organizar com IA ainda existe em users')
    }

    let sobrouCorrecao = false
    try {
      app.findFirstRecordByData('correcoes_ia', 'texto_dito', 'canal do dente de teste')
      sobrouCorrecao = true
    } catch (_) {
      sobrouCorrecao = false
    }
    if (sobrouCorrecao) {
      throw new Error('correção de teste ainda existe em correcoes_ia')
    }

    console.log('[0076] limpeza da prova do Organizar com IA concluída — nada temporário restou')
  },
  (app) => {
    // Reverso: nada a desfazer (a 0075 recria a base da prova se precisar).
  },
)
