/// <reference path="../pb_data/types.d.ts" />

/**
 * 0032 — Contas TEMPORÁRIAS para a prova da gestão de usuários (23/11/2026).
 *
 * POR QUE EXISTE: a prova pedida pelo dono é por HTTP, não por código —
 * "admin cria e ele loga", "admin redefine a senha e a nova loga", "usuário
 * comum não redefine a de outro", "usuário comum troca a própria". Para isso é
 * preciso ter um administrador e um usuário comum autenticáveis, e eu não
 * tenho as senhas de ninguém da clínica (nem devo ter).
 *
 * TRAVA PARA PRODUÇÃO: a criação só acontece se o segredo TESTE_GESTAO_ATIVO
 * for exatamente 'sim'. Esse segredo existe SÓ no backend de preview. Quando
 * esta migration for aplicada em produção (no dia de publicar), o segredo não
 * existe lá, a guarda falha e NENHUMA conta de teste é criada.
 *
 * A senha vem de $secrets.get('TESTE_GESTAO_SENHA') — não está escrita aqui.
 * A migration 0033 apaga estas contas; nenhuma delas deve sobreviver.
 */
migrate(
  (app) => {
    var ativo = $secrets.get('TESTE_GESTAO_ATIVO') || ''
    if (ativo !== 'sim') {
      // Produção: nada a fazer.
      return
    }

    var senha = $secrets.get('TESTE_GESTAO_SENHA') || ''
    if (senha.length < 16) {
      throw new Error('segredo TESTE_GESTAO_SENHA ausente ou curto demais')
    }

    var users = app.findCollectionByNameOrId('_pb_users_auth_')
    var contas = [
      {
        email: 'teste.gestao.admin@odontomari.invalid',
        nome: 'TESTE Gestão Admin',
        papel: 'admin',
      },
      {
        email: 'teste.gestao.comum@odontomari.invalid',
        nome: 'TESTE Gestão Comum',
        papel: 'recepcao',
      },
    ]

    var i
    for (i = 0; i < contas.length; i++) {
      var c = contas[i]
      var existe = null
      try {
        existe = app.findAuthRecordByEmail('_pb_users_auth_', c.email)
      } catch (e) {
        existe = null
      }
      if (!existe) {
        var r = new Record(users)
        r.setEmail(c.email)
        r.setPassword(senha)
        r.setVerified(true)
        r.set('name', c.nome)
        r.set('role', c.papel)
        r.set('inativo', false)
        app.save(r)
      }
    }
  },
  (app) => {
    var emails = ['teste.gestao.admin@odontomari.invalid', 'teste.gestao.comum@odontomari.invalid']
    var i
    for (i = 0; i < emails.length; i++) {
      try {
        app.delete(app.findAuthRecordByEmail('_pb_users_auth_', emails[i]))
      } catch (e) {}
    }
  },
)
