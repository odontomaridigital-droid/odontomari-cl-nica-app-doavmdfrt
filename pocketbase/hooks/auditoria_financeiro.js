// S4 do Plano de Correções Revisado — log de auditoria do FINANCEIRO gerado no
// SERVIDOR (pb_hooks, JSVM goja).
//
// POR QUÊ: até hoje o log de auditoria nasce no FRONTEND (registrarLog em
// src/services/logsAuditoria.ts). Além de ser best-effort, a gravação era
// RECUSADA EM SILÊNCIO pelo servidor: o campo "entidade" da coleção
// logs_auditoria era um select com 9 valores e nenhum deles cobria financeiro_*
// — todo lançamento financeiro fugia do log, contradizendo a regra combinada
// de que "log cobre tudo". O log agora nasce aqui, no servidor, sempre que um
// registro financeiro_* é criado, editado, baixado (pago), desfeito ou
// excluído — e quando uma escrita é RECUSADA pela regra do servidor (recepção
// sem a flag pode_lancar_financeiro, conta de leitura, conta inativa).
//
// COMO:
//  - onRecordCreateRequest/onRecordUpdateRequest/onRecordDeleteRequest com a
//    coleção no fim (obrigatório: sem ela o hook também atinge o painel do
//    Skip — mesma regra do hook usuarios_bloqueia_inativos.js);
//  - o log é gravado DEPOIS de e.next() (a operação já passou pelas regras),
//    com try/catch: uma falha no log NUNCA desfaz a operação do financeiro;
//  - a recusa é capturada no catch do e.next() — o erro das regras do
//    PocketBase carrega o status HTTP (403 negada, 404 registro inexistente);
//    grava um log "recusou" e relança o erro para o cliente receber a
//    resposta original;
//  - superusuário (painel Skip) não gera log: não é uso do aplicativo;
//  - nada muda para quem lê: a coleção continua sem update/delete para
//    usuários e a tela Logs continua só para admin.
//
// Detalhe da JSVM (goja): os callbacks são SERIALIZADOS e rodam num pool de
// máquinas apartado — funções/constantes do topo do arquivo NÃO existem dentro
// do callback. Por isso TODA a lógica de cada hook está inline no seu corpo
// (definida a partir das mesmas strings-fonte abaixo, para não triplicar o
// código). O deploy recusa hook com declaração de topo usada em callback —
// regra da plataforma, verificada em rodada anterior.
//
// Nomenclatura: "Recebimento" (nunca "receita" em texto visível) e
// "Planejamento de Tratamento" (nunca "orçamento"); nomes de coleção
// (financeiro_receitas, orcamento) ficam como estão por serem internos.

// ---------- Biblioteca compartilhada (definida DENTRO de cada callback) ----
// Funções: contextoUsuario, gravarLog, resumoDoRegistro (receita/despesa/
// parcela/catálogo), camposAlterados, acaoDe, registrarRecusa.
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

function acaoDe(recAntigo, novo) {
  const statusAntes = recAntigo && recAntigo.id ? recAntigo.getString('status') : ''
  const statusDepois = novo.getString('status')
  if (statusAntes === 'aberta' && statusDepois === 'paga') return 'baixou'
  if (statusAntes === 'paga' && statusDepois === 'aberta') return 'desfez a baixa de'
  return 'editou'
}

// Loga uma tentativa de escrita negada pela regra do servidor.
function registrarRecusa(e, colecao, registroId, err) {
  const usuario = contextoUsuario(e)
  // Sem usuário (visitante) não há a quem responsabilizar: a tentativa não
  // passa da regra @request.auth.id != '' de qualquer jeito.
  if (!usuario) return

  const status = err && err.status ? err.status : 0
  let motivo
  if (status === 403) {
    if (usuario.papel === 'leitura') motivo = 'conta de leitura (bots) não pode lançar no financeiro'
    else motivo = 'sem a flag "Pode lançar no financeiro" (pode_lancar_financeiro)'
  } else if (status === 404) {
    motivo = 'registro não encontrado ou acesso negado'
  } else if (status === 400) {
    motivo = 'dados inválidos'
  } else {
    motivo = 'acesso negado pela regra do servidor'
  }

  gravarLog(
    usuario,
    'recusou',
    'recusa_financeiro',
    registroId,
    'Tentativa de ' + (registroId ? 'alterar' : 'criar') + ' registro em ' + colecao +
      ' negada pelo servidor — ' + motivo,
  )
}
`

function hookFonte(metodo, corpo) {
  // O bind da JSVM serializa o callback: montar o fonte com os helpers
  // inline garante que existam dentro da máquina que executa o hook.
  return '(function () { ' + HELPERS_AUDITORIA_FINANCEIRO + ' ' + corpo + ' })'
}

const CORPO_CRIAR = `
  let erro = null
  try { e.next() } catch (err) { erro = err }
  if (erro) {
    registrarRecusa(e, __COLECAO__, '', erro)
    throw erro
  }
  const usuario = contextoUsuario(e)
  if (usuario && !e.auth.hasSuperuserAuth()) {
    gravarLog(usuario, 'criou', __ENTIDADE__, e.record.id, resumoDoRegistro(__COLECAO__, e.record))
  }
`

const CORPO_ATUALIZAR = `
  let recAntigo = null
  try { recAntigo = $app.findRecordById(__COLECAO__, e.record.id) } catch (_) { recAntigo = null }

  let erro = null
  try { e.next() } catch (err) { erro = err }
  if (erro) {
    registrarRecusa(e, __COLECAO__, e.record.id, erro)
    throw erro
  }
  const usuario = contextoUsuario(e)
  if (usuario && !e.auth.hasSuperuserAuth()) {
    const acao = acaoDe(recAntigo, e.record)
    let desc
    if (acao === 'editou') {
      const mud = camposAlterados(__COLECAO__, recAntigo, e.record)
      desc = (mud ? 'Editou ' + resumoDoRegistro(__COLECAO__, e.record) + ' — ' + mud
                 : 'Editou ' + resumoDoRegistro(__COLECAO__, e.record))
    } else {
      desc = (acao === 'baixou' ? 'Baixou ' : 'Desfez a baixa de ') + resumoDoRegistro(__COLECAO__, e.record)
    }
    gravarLog(usuario, acao, __ENTIDADE__, e.record.id, desc)
  }
`

const CORPO_EXCLUIR = `
  let erro = null
  try { e.next() } catch (err) { erro = err }
  if (erro) {
    registrarRecusa(e, __COLECAO__, e.record.id, erro)
    throw erro
  }
  const usuario = contextoUsuario(e)
  if (usuario && !e.auth.hasSuperuserAuth()) {
    gravarLog(usuario, 'excluiu', __ENTIDADE__, e.record.id, 'Excluiu ' + resumoDoRegistro(__COLECAO__, e.record))
  }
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
    hookFonte(
      colecao,
      CORPO_CRIAR.split('__COLECAO__').join(colecao).split('__ENTIDADE__').join(entidade),
    ),
    colecao,
  )
  onRecordUpdateRequest(
    hookFonte(
      colecao,
      CORPO_ATUALIZAR.split('__COLECAO__').join(colecao).split('__ENTIDADE__').join(entidade),
    ),
    colecao,
  )
  onRecordDeleteRequest(
    hookFonte(
      colecao,
      CORPO_EXCLUIR.split('__COLECAO__').join(colecao).split('__ENTIDADE__').join(entidade),
    ),
    colecao,
  )
}
