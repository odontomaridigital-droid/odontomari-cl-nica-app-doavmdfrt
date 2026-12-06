// S6 do Plano de Correções Revisado — conta DESATIVADA perde o acesso na hora,
// mesmo com a sessão já aberta.
//
// POR QUÊ: hoje o login de conta desativada é barrado, mas a sessão já aberta
// segue válida até o token expirar naturalmente (até 7 dias) — a pessoa
// desativada continua usando o aplicativo.
//
// COMO: um middleware GLOBAL (routerUse) roda em TODA requisição autenticada
// (não só no login/renovação). Se a conta autenticada tem inativo = true, a
// operação é recusada com 401 e o log de auditoria registra a tentativa. O
// aplicativo (interceptor do client PB + AuthContext) trata a recusa 401 como
// sessão encerrada: limpa o token local e volta para a tela de login com a
// mensagem "Sua sessão foi encerrada. Faça login novamente."
//
// Por que middleware global e não onRecordAuthRequest: a autenticação de token
// acontece em TODA requisição (e.record só existe nos endpoints de auth). O
// routerUse roda antes de tudo — uma conta desativada não lê nem escreve nada,
// em nenhuma coleção. O bloqueio de LOGIN/RENOVAÇÃO segue no arquivo
// usuarios_bloqueia_inativos.js (mensagens específicas, sem log).
//
// RASTREABILIDADE: cada recusa grava um registro em logs_auditoria ("recusou" /
// "recusa_sessao"), visível na tela Logs (só admin), com o nome e o papel da
// conta recusada — mesmo padrão do S4 (auditoria_financeiro.js).
//
// Limites do JSVM (iguais aos demais hooks): a JSVM serializa os callbacks —
// nada no topo do arquivo existe dentro do callback, então os helpers vivem
// inline no corpo; new DateTime() do PocketBase (nunca Date.now()).

routerUse((e) => {
  // Superusuário (painel Skip) não é uso do aplicativo: não recusa nem loga.
  if (e.hasSuperuserAuth()) {
    return e.next()
  }

  const auth = e.auth
  if (!auth || !auth.getBool('inativo')) {
    return e.next()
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
    log.set('entidade', 'recusa_sessao')
    log.set('registro_id', auth.id)
    log.set(
      'descricao',
      'Sessão encerrada: conta desativada tentou usar o sistema com sessão já aberta (' +
        String(e.request?.method || '') +
        ' ' +
        String(e.request?.url?.path || '') +
        ')',
    )
    $app.save(log)
  } catch (err) {
    console.log('usuarios_recusa_inativo: falha ao gravar log: ' + err)
  }

  // Recusa limpa (401): o aplicativo a trata como sessão encerrada — limpa o
  // token e volta ao login com mensagem clara, sem erro cru na tela.
  throw new ForbiddenError('Esta conta está desativada. Sua sessão foi encerrada.')
})
