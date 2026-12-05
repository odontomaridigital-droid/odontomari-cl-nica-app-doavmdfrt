// 0060 — Fase 2 (parte A) do Plano de Correções Revisado: flag
// "Pode lançar no financeiro" por usuário (itens C1 e S5, decisão registrada).
//
// Campo novo: pode_lancar_financeiro (bool) na coleção users.
// Idempotente e JÁ LIGANDO a flag de todos os usuários atuais: um campo novo
// nasce desligado e sem isso a recepção perderia o acesso ao financeiro no dia
// da publicação.
//
// Esta migração só cria o campo e liga a flag. As REGRAS campo a campo
// (só admin altera a flag; escrita financeira só admin/recepção com flag)
// entram na migração 0061, que também é idempotente e roda em sequência.
migrate(
  (app) => {
    let col
    try {
      col = app.findCollectionByNameOrId('users')
    } catch (_) {
      // Coleção não existe nesta cópia do projeto — nada a fazer aqui.
      return
    }

    const CAMPO = 'pode_lancar_financeiro'

    // 1) Campo (BoolField, opcional — um bool required recusaria false).
    if (!col.fields.getByName(CAMPO)) {
      col.fields.add(new BoolField({ name: CAMPO }))
      app.save(col)
    }

    // 2) Ligar a flag de TODOS os usuários atuais (idempotente: só troca quem
    // está com o flag desligado).
    const usuarios = app.findRecordsByFilter('users', '', '', 0, 0)
    for (const u of usuarios) {
      if (u.getBool(CAMPO)) continue
      u.set(CAMPO, true)
      app.save(u)
    }
  },
  (app) => {
    // Reverso: volta a flag de todos para desligado e remove o campo.
    let col
    try {
      col = app.findCollectionByNameOrId('users')
    } catch (_) {
      return
    }
    const CAMPO = 'pode_lancar_financeiro'
    if (col.fields.getByName(CAMPO)) {
      col.fields.removeByName(CAMPO)
      app.save(col)
    }
  },
)
