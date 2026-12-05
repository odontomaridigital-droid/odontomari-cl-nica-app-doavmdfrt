// S4 do Plano de Correções Revisado — log de auditoria do FINANCEIRO gerado no
// SERVIDOR (pb_hooks, JSVM goja).
//
// POR QUÊ: até a Fase 2 o log de auditoria nasce no FRONTEND (registrarLog em
// src/services/logsAuditoria.ts), best-effort e recusado em silêncio pelo
// servidor para o financeiro (o select "entidade" não cobria financeiro_*).
// Além disso, o log gravado pelo navegador é falsificável: qualquer usuário
// logado grava um registro em nome de outro. O log do FINANCEIRO agora nasce
// AQUI, no servidor, em toda escrita financeiro_* — criar, editar, baixar
// (pagar), desfazer baixa e excluir — com quem fez (usuário e papel) e o que
// mudou. E quando o servidor RECUSA a operação (recepção sem a flag "Pode
// lançar no financeiro", conta de leitura dos bots), o hook grava um log de
// RECUSA com o papel e a ação tentada.
//
// POR QUE A RECUSA É REPLICADA (e não capturada): a JSVM deste backend serializa
// callbacks — funções do topo do arquivo NÃO existem dentro do callback, e foi
// isso que fez o deploy anterior falhar com "Hook scoping". Por isso TODOS os
// helpers vivem inline em cada callback. E, nas versões recentes do
// PocketBase, as regras da API são validadas ANTES de onRecordCreateRequest
// disparar: uma escrita negada pelas regras nunca chega ao hook — o catch de
// e.next() nunca vê a recusa. As checagens da migração 0061 são então
// REPLICADAS aqui, ANTES de e.next(): se o usuário não passaria pela regra
// (create/update: admin, ou recepção com a flag; delete: só admin), grava o
// log "recusou" e DELEGA a recusa ao e.next() (que responde 403 ao cliente),
// sem mudar o comportamento do servidor — só adicionando o registro no log.
//
// Detalhes de segurança:
//  - superusuário (painel Skip) não gera log: não é uso do aplicativo;
//  - o log é gravado DEPOIS de e.next() ter sucesso, com try/catch: uma falha
//    no log NUNCA desfaz a operação do financeiro;
//  - nada muda para quem lê: logs_auditoria continua append-only (update/
//    delete nulos pela API) e a tela Logs continua só para admin.

// Biblioteca compartilhada, injetada DENTRO de cada callback por interpolação
// de string (a JSVM serializa o callback: helpers no topo do arquivo não
// existem dentro dele). Mesmo conteúdo para os três hooks.
const HELPERS_AUDITORIA_FINANCEIRO = `
function contextoUsuario(e) {
  const auth = e.auth
  if (!auth) return null
  const papel = String(auth.get('role') || '')
  return {
    id: String(auth.get('id') || ''),
    nome: String(auth.get('name') || auth.email() || 'Usuário'),
    papel: papel === 'admin' ? 'admin' : papel === 'recepcao' ? 'recepcao' : 'leitura',
  }
}

// Réplica das regras da migração 0061 — única fonte verdadeira da recusa.
// createRule/updateRule:
//   @request.auth.id != '' && @request.auth.inativo != true &&
//   (role = 'admin' || (role = 'recepcao' && pode_lancar_financeiro = true))
// deleteRule:
//   @request.auth.id != '' && @request.auth.inativo != true && role = 'admin'
// Retorna null quando a operação PASSA na regra; ou o motivo da recusa.
function motivoRecusa(auth, operacao) {
  if (!auth) return 'visitante sem login'
  if (String(auth.get('id') || '') === '') return 'visitante sem login'
  if (auth.getBool('inativo')) return 'conta desativada'
  const papel = String(auth.get('role') || '')
  const ehAdmin = papel === 'admin'
  const ehRecepcao = papel === 'recepcao'
  const comFlag = auth.getBool('pode_lancar_financeiro')
  if (operacao === 'excluir') {
    if (ehAdmin) return null
    return 'exclusão exclusividade do administrador (papel: ' + (papel || 'desconhecido') + ')'
  }
  if (ehAdmin) return null
  if (ehRecepcao && comFlag) return null
  if (ehRecepcao) return 'sem a flag "Pode lançar no financeiro" (pode_lancar_financeiro)'
  if (papel === 'leitura') return 'conta de leitura (bots) não pode lançar no financeiro'
  return 'papel sem permissão de escrita no financeiro (' + (papel || 'desconhecido') + ')'
}

// Grava o log da RECUSA com papel e ação tentada e devolve o erro ao cliente.
// Usar SEMPRE antes de e.next(): a recusa real continua vindo da regra do
// servidor (403), o hook só registra que ela foi tentada.
function recusarComLog(e, operacao, colecao, registroId, acaoTentada) {
  const usuario = contextoUsuario(e)
  const motivo = motivoRecusa(e.auth, operacao)
  if (usuario && motivo) {
    gravarLog(
      usuario,
      'recusou',
      'recusa_financeiro',
      registroId,
      'Tentou ' + acaoTentada + ' em ' + rotuloColecao(colecao) +
        (registroId ? ' (registro ' + registroId + ')' : '') +
        ' e foi recusado pelo servidor — ' + motivo,
    )
  }
  // Delega a recusa às regras do PocketBase: responde 403/404 original.
  return e.next()
}

function gravarLog(usuario, acao, entidade, registroId, descricao) {
  if (!usuario || !entidade) return
  try {
    const col = $app.findCollectionByNameOrId('logs_auditoria')
    const log = new Record(col)
    log.set('usuario_id', usuario.id)
    log.set('usuario_nome', usuario.nome)
    log.set('papel', usuario.papel)
    log.set('acao', acao)
    log.set('entidade', entidade)
    log.set('registro_id', registroId || '')
    log.set('descricao', String(descricao || '').slice(0, 400))
    $app.save(log)
  } catch (err) {
    console.log('auditoria_financeiro: falha ao gravar log: ' + err)
  }
}

function brl(valor) {
  if (valor === undefined || valor === null || valor === '') return ''
  const n = Number(valor) || 0
  return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2 })
}

function dataBr(iso) {
  if (!iso) return ''
  const s = String(iso)
  const soData = s.length >= 10 ? s.slice(0, 10) : s
  const p = soData.split('-')
  if (p.length !== 3) return soData
  return p[2] + '/' + p[1] + '/' + p[0]
}

function textoVencimento(rec) {
  const venc = dataBr(rec.getString('vencimento'))
  const pg = dataBr(rec.getString('data_pagamento'))
  if (pg) return 'venc. ' + venc + ', pago em ' + pg
  if (venc) return 'venc. ' + venc
  return ''
}

function resumoParcela(rec, ehRecebimento) {
  const partes = []
  partes.push(
    'Parcela ' + rec.getInt('numero') + '/' + rec.getInt('total_parcelas') +
      (ehRecebimento ? ' do recebimento' : ' da despesa'),
  )
  const valor = brl(rec.getString('valor'))
  if (valor) partes.push(valor)
  partes.push(rec.getString('status') === 'paga' ? 'baixada' : 'aberta')
  const venc = textoVencimento(rec)
  if (venc) partes.push(venc)

  const paiId = rec.getString(ehRecebimento ? 'receita' : 'despesa')
  if (paiId) {
    try {
      const pai = $app.findRecordById(ehRecebimento ? 'financeiro_receitas' : 'financeiro_despesas', paiId)
      partes.push('de "' + pai.getString('descricao') + '"')
    } catch (_) {
      partes.push('(id do pai ' + paiId + ')')
    }
  }
  return partes.join(', ')
}

function resumoReceita(rec) {
  const partes = ['Recebimento "' + rec.getString('descricao') + '"']
  const valor = brl(rec.getString('valor_total'))
  if (valor) partes.push(valor)
  const np = rec.getInt('num_parcelas')
  if (np > 1) partes.push(np + 'x')
  const pid = rec.getString('paciente')
  if (pid) partes.push('paciente id ' + pid)
  const oid = rec.getString('orcamento')
  if (oid) partes.push('Planejamento de Tratamento id ' + oid)
  const areaId = rec.getString('area')
  if (areaId) {
    try {
      const area = $app.findRecordById('financeiro_areas_receita', areaId)
      partes.push('área "' + area.getString('nome') + '"')
    } catch (_) {}
  }
  return partes.join(', ')
}

function resumoDespesa(rec) {
  const partes = ['Despesa "' + rec.getString('descricao') + '"']
  const valor = brl(rec.getString('valor_total') || rec.getString('valor'))
  if (valor) partes.push(valor)
  const cat = rec.getString('categoria')
  if (cat) {
    try {
      const c = $app.findRecordById('financeiro_categorias_despesa', cat)
      partes.push('categoria "' + c.getString('nome') + '"')
    } catch (_) {}
  }
  if (rec.getBool('recorrente_mensal')) partes.push('recorrente mensal')
  return partes.join(', ')
}

function resumoCatalogo(rec) {
  const partes = ['"' + rec.getString('nome') + '"']
  partes.push(rec.getBool('ativa') ? 'ativa' : 'inativa')
  return partes.join(', ')
}

function resumoDoRegistro(colecao, rec) {
  switch (colecao) {
    case 'financeiro_receitas': return resumoReceita(rec)
    case 'financeiro_despesas': return resumoDespesa(rec)
    case 'financeiro_parcelas': return resumoParcela(rec, true)
    case 'financeiro_parcelas_despesa': return resumoParcela(rec, false)
    default: return resumoCatalogo(rec)
  }
}

// Rótulo legível da coleção financeira, para os logs de recusa.
function rotuloColecao(colecao) {
  switch (colecao) {
    case 'financeiro_receitas': return 'Recebimentos'
    case 'financeiro_parcelas': return 'Parcelas de Recebimento'
    case 'financeiro_despesas': return 'Despesas'
    case 'financeiro_parcelas_despesa': return 'Parcelas de Despesa'
    case 'financeiro_areas_receita': return 'Áreas de Receita'
    case 'financeiro_categorias_despesa': return 'Categorias de Despesa'
    default: return colecao
  }
}

// Até 5 campos monitorados alterados, como "campo: antes → depois".
function camposAlterados(colecao, recAntigo, novo) {
  const monitorados = {
    financeiro_receitas: ['descricao', 'valor_total', 'num_parcelas', 'meio_pagamento', 'area', 'paciente', 'orcamento'],
    financeiro_parcelas: ['valor', 'vencimento', 'status', 'data_pagamento', 'meio_pagamento'],
    financeiro_despesas: ['descricao', 'valor_total', 'valor', 'vencimento', 'status', 'data_pagamento', 'categoria', 'recorrente_mensal'],
    financeiro_parcelas_despesa: ['valor', 'vencimento', 'status', 'data_pagamento', 'meio_pagamento'],
    financeiro_areas_receita: ['nome', 'ativa', 'ordem', 'cor'],
    financeiro_categorias_despesa: ['nome', 'ativa', 'ordem'],
  }
  const campos = monitorados[colecao] || []
  const mudancas = []
  for (const campo of campos) {
    if (!recAntigo || !recAntigo.id) continue
    const antes = String(recAntigo.getString(campo))
    const depois = String(novo.getString(campo))
    if (antes === depois) continue
    let antesTxt = antes
    let depoisTxt = depois
    if (campo === 'status') {
      antesTxt = antes === 'paga' ? 'baixada' : 'aberta'
      depoisTxt = depois === 'paga' ? 'baixada' : 'aberta'
    }
    mudancas.push(campo + ': ' + antesTxt + ' → ' + depoisTxt)
    if (mudancas.length >= 5) break
  }
  return mudancas.join('; ')
}

// Ação de uma atualização pela mudança de status da parcela.
function acaoDe(recAntigo, novo) {
  const statusAntes = recAntigo && recAntigo.id ? recAntigo.getString('status') : ''
  const statusDepois = novo.getString('status')
  if (statusAntes === 'aberta' && statusDepois === 'paga') return 'baixou'
  if (statusAntes === 'paga' && statusDepois === 'aberta') return 'desfez_baixa'
  return 'editou'
}

function descricaoAtualizacao(colecao, recAntigo, novo) {
  const acao = acaoDe(recAntigo, novo)
  if (acao === 'baixou') return 'Baixou ' + resumoDoRegistro(colecao, novo)
  if (acao === 'desfez_baixa') return 'Desfez a baixa de ' + resumoDoRegistro(colecao, novo)
  const mud = camposAlterados(colecao, recAntigo, novo)
  return 'Editou ' + resumoDoRegistro(colecao, novo) + (mud ? ' — ' + mud : '')
}

function logEscrita(e, acao, entidade, descricao) {
  if (e.hasSuperuserAuth()) return // superusuário (painel): não é uso do app
  const usuario = contextoUsuario(e)
  if (!usuario) return
  gravarLog(usuario, acao, entidade, e.record.id, descricao)
}
`

// Cada corpo vira um IIFE com os helpers inline: a JSVM serializa o callback e
// sem os helpers dentro dele o deploy recusa ("Hook scoping").
function hookFonte(corpo) {
  return '(function () { ' + HELPERS_AUDITORIA_FINANCEIRO + ' ' + corpo + ' })'
}

const CORPO_CRIAR = `
  const usuario = contextoUsuario(e)
  // Recusa replicada (migração 0061): quem não passa na regra é logado como
  // "recusou" antes de a regra do servidor responder 403.
  const motivo = motivoRecusa(e.auth, 'lancar')
  if (motivo) {
    recusarComLog(e, 'lancar', '__COLECAO__', '', 'criar lançamento')
    return
  }
  await e.next()
  logEscrita(e, 'criou', '__ENTIDADE__', resumoDoRegistro('__COLECAO__', e.record))
`

const CORPO_ATUALIZAR = `
  let recAntigo = null
  try { recAntigo = $app.findRecordById('__COLECAO__', e.record.id) } catch (_) { recAntigo = null }

  const motivo = motivoRecusa(e.auth, 'lancar')
  if (motivo) {
    recusarComLog(e, 'lancar', '__COLECAO__', e.record.id, 'alterar/baixar lançamento')
    return
  }
  await e.next()
  logEscrita(e, acaoDe(recAntigo, e.record), '__ENTIDADE__',
    descricaoAtualizacao('__COLECAO__', recAntigo, e.record))
`

const CORPO_EXCLUIR = `
  const motivo = motivoRecusa(e.auth, 'excluir')
  if (motivo) {
    recusarComLog(e, 'excluir', '__COLECAO__', e.record.id, 'excluir lançamento')
    return
  }
  await e.next()
  logEscrita(e, 'excluiu', '__ENTIDADE__', 'Excluiu ' + resumoDoRegistro('__COLECAO__', e.record))
`

const COLECOES_FINANCEIRO = {
  financeiro_receitas: 'financeiro_receita',
  financeiro_parcelas: 'financeiro_parcela',
  financeiro_despesas: 'financeiro_despesa',
  financeiro_parcelas_despesa: 'financeiro_parcela_despesa',
  financeiro_areas_receita: 'financeiro_area_receita',
  financeiro_categorias_despesa: 'financeiro_categoria_despesa',
}

for (const colecao in COLECOES_FINANCEIRO) {
  const entidade = COLECOES_FINANCEIRO[colecao]

  onRecordCreateRequest(
    hookFonte(CORPO_CRIAR.split('__COLECAO__').join(colecao).split('__ENTIDADE__').join(entidade)),
    colecao,
  )
  onRecordUpdateRequest(
    hookFonte(
      CORPO_ATUALIZAR.split('__COLECAO__').join(colecao).split('__ENTIDADE__').join(entidade),
    ),
    colecao,
  )
  onRecordDeleteRequest(
    hookFonte(
      CORPO_EXCLUIR.split('__COLECAO__').join(colecao).split('__ENTIDADE__').join(entidade),
    ),
    colecao,
  )
}
