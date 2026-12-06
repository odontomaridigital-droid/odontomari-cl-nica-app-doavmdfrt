// S6 do Plano de Correções Revisado — conta DESATIVADA perde o acesso na hora,
// mesmo com a sessão já aberta.
//
// POR QUÊ: hoje o login de conta desativada é barrado, mas a sessão já aberta
// segue válida até o token expirar naturalmente (até 7 dias) — a pessoa
// desativada continua usando o aplicativo.
//
// COMO: o hook onRecordAuthRequest roda em TODA autenticação de requisição —
// inclusive na renovação da sessão, que o aplicativo faz sozinho em intervalos
// curtos. Nele: se o usuário autenticado tem inativo = true, a sessão é
// recusada. O aplicativo (AuthContext) já trata esse cenário de recusa: limpa o
// token local e volta para a tela de login com a mensagem "Sua sessão foi
// encerrada..." — recusa limpa, sem erro cru na tela.
//
// RASTREABILIDADE: cada recusa grava um registro em logs_auditoria ("recusou" /
// "usuario"), visível na tela Logs, com o nome e o papel da conta recusada.
//
// Limites do JSVM (iguais aos demais hooks): a JSVM serializa os callbacks —
// nada no topo do arquivo existe dentro do callback, então os helpers são
// repetidos inline; new DateTime() do PocketBase (nunca Date.now()).

onRecordAuthRequest((e) => {
  // Superusuário (painel Skip) não é uso do aplicativo: não recusa nem loga.
  if (e.hasSuperuserAuth()) {
    e.next()
    return
  }

  const auth = e.record
  if (!auth || !auth.getBool('inativo')) {
    e.next()
    return
  }

  const nome = String(auth.get('name') || auth.email() || 'Desconhecido')
  const papelBruto = String(auth.get('role') || '')
  const papel =
    papelBruto === 'admin' ? 'admin' : papelBruto === 'recepcao' ? 'recepcao' : 'leitura'

  try {
    const col = $app.findCollectionByNameOrId('logs_auditoria')
    const log = new Record(col)
    log.set('usuario_id', auth.id)
    log.set('usuario_nome', nome)
    log.set('papel', papel)
    log.set('acao', 'recusou')
    log.set('entidade', 'usuario')
    log.set('registro_id', auth.id)
    log.set(
      'descricao',
      'Sessão recusada: conta desativada tentou usar o sistema com sessão já aberta (autenticação/renovação de token)',
    )
    $app.save(log)
  } catch (err) {
    console.log('usuarios_recusa_inativo: falha ao gravar log: ' + err)
  }

  // Recusa limpa (401) sem exponhar detalhes: o aplicativo a trata como
  // sessão encerrada — limpa o token e volta ao login com mensagem clara.
  throw new ApiError(401, 'Conta desativada. Esta sessão foi encerrada.')
}, 'users')
