// C2 — Barreiras no SERVIDOR para a unificação das contas a receber.
//
// (1) COLEÇÃO ANTIGA CONGELADA (contas_receber): nenhuma escrita passa. As
//     regras da API já recusam (migração 0064 pôs null em create/update/
//     delete), mas nas versões recentes do PocketBase a regra é validada
//     antes de onRecordCreateRequest disparar — então o hook grava o log de
//     RECUSA e delega a recusa real ao e.next() (403 ao cliente), igual ao
//     padrão do hook de auditoria do financeiro (auditoria_financeiro.js).
//
// (2) DUPLICIDADE (barreira 3 do plano): impedir DOIS recebimentos do MESMO
//     Planejamento de Tratamento (campo orcamento em financeiro_receitas).
//     As regras da API não conseguem comparar com outros registros, então
//     AQUI o hook recusa de verdade (400) ANTES de gravar:
//     - create: se já existe recebimento com o mesmo orcamento → recusa;
//     - update: se o registro passou a apontar para um orcamento que JÁ TEM
//       outro recebimento → recusa.
//     No aceite do Planejamento o frontend escolhe SUBSTITUIR (apaga as
//     parcelas do recebimento anterior e recria) — a substituição passa pelo
//     delete/create normais e não é barrada aqui.
//
// Detalhes goja/JSVM (aprendido em rodadas anteriores): funções do topo do
// arquivo NÃO existem dentro do callback serializado — todo helper precisa
// viver inline dentro de cada callback. Datas usam new DateTime() do
// PocketBase, nunca Date.now(). O log de recusa é best-effort: uma falha nele
// nunca impede a resposta ao cliente.

// ---------------------------------------------------------------- congelada
const FONTE_CONTAS_CONGELADAS = `
(function () {
  function rotuloPapel(auth) {
    const papel = String((auth && auth.get('role')) || '')
    return papel === 'admin' ? 'admin' : papel === 'recepcao' ? 'recepcao' : 'leitura'
  }
  function gravarLogRecusa(e, acaoTentada) {
    try {
      const auth = e.auth
      if (!auth) return
      const col = $app.findCollectionByNameOrId('logs_auditoria')
      const log = new Record(col)
      log.set('usuario_id', String(auth.get('id') || ''))
      log.set('usuario_nome', String(auth.get('name') || auth.email() || 'Usuário'))
      log.set('papel', rotuloPapel(auth))
      log.set('acao', 'recusou')
      log.set('entidade', 'recusa_financeiro')
      log.set('registro_id', e.record ? e.record.id : '')
      log.set('descricao', 'Tentou ' + acaoTentada + ' na coleção antiga contas_receber, ' +
        'CONGELADA na unificação C2 — use o financeiro novo (Recebimentos).')
      $app.save(log)
    } catch (err) {
      console.log('c2_contas_receber: falha ao gravar log de recusa: ' + err)
    }
  }
  return function (e) {
    gravarLogRecusa(e, e.record && e.record.id ? 'alterar/excluir registro' : 'criar registro')
    return e.next()
  }
})()
`

onRecordCreateRequest(FONTE_CONTAS_CONGELADAS, 'contas_receber')
onRecordUpdateRequest(FONTE_CONTAS_CONGELADAS, 'contas_receber')
onRecordDeleteRequest(FONTE_CONTAS_CONGELADAS, 'contas_receber')

// ------------------------------------------------------------- duplicidade
const FONTE_DUPLICIDADE = `
(function () {
  function existeOutro(orcamentoId, ignorarId) {
    const achados = $app.findRecordsByFilter(
      'financeiro_receitas',
      'orcamento = {:o} && id != {:i}',
      'created',
      1,
      0,
      { o: orcamentoId, i: ignorarId || '' },
    )
    return achados.length > 0
  }
  return function (e) {
    const orcamentoId = String(e.record.get('orcamento') || '')
    if (orcamentoId === '') return e.next()

    // Recebimento de planejamento pode nascer por duas vias: a tela do
    // Financeiro (NovaReceitaDialog) e o aceite do Planejamento. Ambas caem
    // aqui: se o vínculo já existe em outro registro, é cobrança em dobro.
    const ignorar = e.record.id || ''
    if (existeOutro(orcamentoId, ignorar)) {
      try {
        const auth = e.auth
        if (auth) {
          const col = $app.findCollectionByNameOrId('logs_auditoria')
          const log = new Record(col)
          log.set('usuario_id', String(auth.get('id') || ''))
          log.set('usuario_nome', String(auth.get('name') || (auth.email ? auth.email() : '') || 'Usuário'))
          log.set('papel', String(auth.get('role') || ''))
          log.set('acao', 'recusou')
          log.set('entidade', 'recusa_financeiro')
          log.set('registro_id', e.record.id)
          log.set('descricao', 'Tentou criar/ligar um SEGUNDO recebimento ao mesmo Planejamento de Tratamento (' +
            orcamentoId + ') — recusado para evitar cobrança em dobro (C2).')
          $app.save(log)
        }
      } catch (err) {
        console.log('c2_duplicidade: falha ao gravar log: ' + err)
      }
      throw new BadRequestError(
        'Este Planejamento de Tratamento já tem um recebimento gerado. Abra-o no Financeiro para editar ou substituir — não é possível criar outro.',
      )
    }
    return e.next()
  }
})()
`

onRecordCreateRequest(FONTE_DUPLICIDADE, 'financeiro_receitas')
onRecordUpdateRequest(FONTE_DUPLICIDADE, 'financeiro_receitas')
