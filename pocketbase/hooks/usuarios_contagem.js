// Contagem de usuários do app, para conferência de acesso.
//
// POR QUE ESTE HOOK EXISTE: a conta de leitura dos bots enxerga apenas o próprio
// registro em `users` (decisão de segurança correta — uma credencial que circula
// entre agentes não deve listar o e-mail da equipe). Só administrador lista
// todos. Então, para responder "quantos usuários ativos existem", sem expor
// endereço de ninguém, esta rota devolve CONTAGENS por papel.
//
// O que ela NÃO devolve: e-mail, nome, id de qualquer pessoa. Só o número.
// Quem pode chamar: qualquer usuário autenticado que não seja `leitura` — ou
// seja, gente da clínica. A credencial de bot fica de fora por padrão.
//
// Rota: GET /backend/v1/usuarios/contagem

routerAdd(
  'GET',
  '/backend/v1/usuarios/contagem',
  (e) => {
    const auth = e.auth
    if (!auth) {
      throw new UnauthorizedError('Faça login para continuar.')
    }
    if (auth.get('role') === 'leitura') {
      throw new ForbiddenError('Esta conta não consulta usuários.')
    }

    const todos = $app.findRecordsByFilter('users', '', 'created', 0, 0)
    const porPapel = {}
    let semPapel = 0
    for (const u of todos) {
      const papel = String(u.get('role') || '').trim()
      if (!papel) {
        semPapel += 1
        continue
      }
      porPapel[papel] = (porPapel[papel] || 0) + 1
    }

    return e.json(200, {
      total: todos.length,
      porPapel,
      semPapel,
    })
  },
  $apis.requireAuth(),
)
