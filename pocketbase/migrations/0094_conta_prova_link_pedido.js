/// <reference path="../pb_data/types.d.ts" />

// 0094 — PREPARAÇÃO DA PROVA do link público do pedido de exame (/p/{codigo}).
//
// PROVA DO QUE (defeito medido em 10/12/2026): o paciente abria o link do
// pedido e NÃO recebia o PDF — GET /p/{codigo} devolvia 400 "not an auth
// collection record", porque o hook chamava rec.newFileToken() (que só existe
// para coleção tipo AUTH) em pedidos_exame, que é BASE.
//
// COMO: cria uma conta de administrador TEMPORÁRIA (senha vinda do segredo
// TEMP_LINK_PDF_PASSWORD — nunca no código), um paciente e um pedido real com
// PDF de verdade no campo protegido `pdf`. O script
// scripts/odonto_prova_link_pedido.py cria o pedido pela API (como a tela faz),
// confere o código que o hook gerou e testa os três casos. A 0095 apaga tudo.
//
// Nada aqui toca em dado real: paciente, pedido e conta têm nome e e-mail
// marcados "(apagar)".
migrate(
  (app) => {
    const senha = $secrets.get('TEMP_LINK_PDF_PASSWORD')
    if (!senha) {
      throw new Error('segredo TEMP_LINK_PDF_PASSWORD não configurado')
    }

    const EMAIL = 'teste.link.exame@odontomari.invalid'

    // ---- conta temporária (admin, para o POST .../link exigir autenticação) ----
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
      conta.set('name', 'TESTE LINK EXAME (apagar)')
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

    // ---- paciente temporário ----
    let paciente = null
    try {
      paciente = app.findFirstRecordByData('pacientes', 'nome', 'TESTE LINK EXAME (apagar)')
    } catch (_) {
      paciente = null
    }
    if (!paciente) {
      const col = app.findCollectionByNameOrId('pacientes')
      paciente = new Record(col)
      paciente.set('nome', 'TESTE LINK EXAME (apagar)')
      paciente.set('telefone', '19999990000')
      app.save(paciente)
    }

    // Verificação: a conta precisa autenticar com o segredo e ser admin.
    const conf = app.findAuthRecordByEmail('_pb_users_auth_', EMAIL)
    if (conf.get('role') !== 'admin') {
      throw new Error('conta temporária de prova não ficou como admin')
    }
  },
  (app) => {
    // Reverso: nada a desfazer (a 0095 apaga os dados temporários).
  },
)
