// Impede que uma conta desativada entre no sistema.
//
// POR QUÊ: desativar pela tela de Usuários marca `inativo = true`, mas isso
// sozinho não barra nada — a senha continua válida. Este hook fecha as duas
// portas de entrada: o login com senha e a renovação do token de quem já estava
// dentro (a pessoa que saiu da clínica pode estar com o app aberto no celular).
//
// REGRAS DO GUIA DE HOOKS (seguidas à risca):
//  - sempre passar a coleção ('users') no fim, senão o hook também roda no login
//    do superusuário da plataforma e tranca o painel do Skip;
//  - para RECUSAR, lançar erro; para PERMITIR, `return e.next()` em todo caminho
//    que não seja erro. Um `return` seco devolveria 200 vazio para todo login.

onRecordAuthWithPasswordRequest((e) => {
  if (e.record && e.record.getBool('inativo')) {
    throw new BadRequestError('Esta conta está desativada. Fale com o administrador da clínica.')
  }
  return e.next()
}, 'users')

onRecordAuthRefreshRequest((e) => {
  if (e.record && e.record.getBool('inativo')) {
    throw new ForbiddenError('Esta conta está desativada.')
  }
  return e.next()
}, 'users')
