// Redefinição de senha feita pelo ADMINISTRADOR.
//
// Por que este hook existe: pela API REST, trocar a senha de outro usuário
// exige `oldPassword` — e o PocketBase trata esse campo como a senha DO ALVO,
// não de quem está editando. Ou seja, o admin só conseguiria trocar a senha de
// alguém sabendo a senha atual dessa pessoa, o que não resolve o caso real
// (a pessoa esqueceu a senha).
//
// Este hook dá um caminho próprio e seguro: um admin autenticado pede a troca,
// o servidor confere que ele é admin e grava a senha nova, sem pedir a antiga.
// A senha do admin NÃO é necessária e NÃO é registrada em lugar nenhum.
//
// Rota: POST /backend/v1/usuarios/definir-senha
// Corpo: { usuarioId, senha, confirmacao }
//
// TRAVA CONTRA SENHA TROCADA POR QUEM NÃO MANDA NA CONTA:
// além de exigir `role = 'admin'`, o alvo precisa estar abaixo ou no mesmo nível
// — um admin NÃO redefine a senha de outro admin. Sem isso, qualquer
// administrador (inclusive um criado por engano) poderia tomar a conta do
// dentista dono da clínica. Para trocar a senha do dono, só o próprio dono, pelo
// "esqueceu a senha", ou a plataforma.

routerAdd(
  'POST',
  '/backend/v1/usuarios/definir-senha',
  (e) => {
    const auth = e.auth
    if (!auth) {
      throw new UnauthorizedError('Faça login para continuar.')
    }
    if (auth.get('role') !== 'admin') {
      throw new ForbiddenError('Apenas o administrador pode redefinir senhas.')
    }

    const body = e.requestInfo().body || {}
    const usuarioId = String(body.usuarioId || '').trim()
    const senha = String(body.senha || '')
    const confirmacao = String(body.confirmacao || '')

    if (!usuarioId) {
      throw new BadRequestError('Informe o usuário.')
    }
    if (senha.length < 8) {
      throw new BadRequestError('A senha precisa ter pelo menos 8 caracteres.')
    }
    if (senha.length > 72) {
      throw new BadRequestError('A senha pode ter no máximo 72 caracteres.')
    }
    if (senha !== confirmacao) {
      throw new BadRequestError('As duas senhas não são iguais.')
    }

    let alvo
    try {
      alvo = $app.findRecordById('users', usuarioId)
    } catch (_) {
      throw new NotFoundError('Usuário não encontrado.')
    }

    // Admin não mexe na senha de outro admin: evita tomar a conta do dono.
    // Esta trava vem ANTES da do "próprio usuário" de propósito: se o admin
    // mandar o próprio id, a resposta tem de ser "não redefina a de outro
    // admin" — e não a mensagem de troca da própria senha, que é outro caminho.
    if (String(alvo.get('role') || '') === 'admin') {
      throw new ForbiddenError(
        'Não é possível redefinir a senha de um administrador. Peça a ele para usar "Esqueceu a senha" na tela de entrada, ou troque a sua em "Minha conta".',
      )
    }

    alvo.setPassword(senha)
    $app.save(alvo)

    // `alvo.email` é um método Go: sem os parênteses, o e.json não consegue
    // serializar e responde 200 com corpo vazio (o log mostra
    // "cannot marshal from Go func() string").
    $app.logger().info('senha redefinida por admin', 'alvo', alvo.email(), 'por', auth.email())

    return e.json(200, { ok: true, email: alvo.email() })
  },
  $apis.requireAuth(),
)
