// Troca da PRÓPRIA senha, para quem está logado.
//
// POR QUÊ: o PocketBase tem o caminho de troca com a senha atual
// (PATCH /users/{id} com oldPassword + password), e ele funciona para o próprio
// usuário. O problema é que a tela não existia: quem entrava no app não tinha
// onde trocar a senha, e a única saída era "esqueceu a senha" por e-mail — que
// depende de e-mail configurado e de a pessoa ter acesso à caixa.
//
// Este endpoint faz o mesmo, mas com uma regra explícita e testável: ele SEMPRE
// grava no registro de quem está chamando. Não existe campo de id no corpo —
// não há como apontá-lo para outra pessoa. Quem não é admin também troca a
// própria senha por aqui; o que ele nunca consegue é trocar a de outro.
//
// Rota: POST /backend/v1/usuarios/minha-senha
// Corpo: { senhaAtual, novaSenha, confirmacao }

routerAdd(
  'POST',
  '/backend/v1/usuarios/minha-senha',
  (e) => {
    const auth = e.auth
    if (!auth) {
      throw new UnauthorizedError('Faça login para continuar.')
    }

    const body = e.requestInfo().body || {}
    const senhaAtual = String(body.senhaAtual || '')
    const novaSenha = String(body.novaSenha || '')
    const confirmacao = String(body.confirmacao || '')

    if (!senhaAtual) {
      throw new BadRequestError('Informe a sua senha atual.')
    }
    if (novaSenha.length < 8) {
      throw new BadRequestError('A senha nova precisa ter pelo menos 8 caracteres.')
    }
    if (novaSenha.length > 72) {
      throw new BadRequestError('A senha pode ter no máximo 72 caracteres.')
    }
    if (novaSenha !== confirmacao) {
      throw new BadRequestError('As duas senhas novas não são iguais.')
    }
    if (novaSenha === senhaAtual) {
      throw new BadRequestError('A senha nova precisa ser diferente da atual.')
    }

    // O registro é sempre o de quem chamou — não vem do corpo.
    let eu
    try {
      eu = $app.findRecordById('users', auth.id)
    } catch (_) {
      throw new NotFoundError('Usuário não encontrado.')
    }

    if (!eu.validatePassword(senhaAtual)) {
      throw new BadRequestError('A senha atual está incorreta.')
    }

    eu.setPassword(novaSenha)
    $app.save(eu)

    $app.logger().info('senha trocada pelo próprio usuário', 'por', eu.email())

    return e.json(200, { ok: true })
  },
  $apis.requireAuth(),
)
