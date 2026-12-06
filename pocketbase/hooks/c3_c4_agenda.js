// C3 + C4 (Fase 3 do Plano de Correções Revisado) — Agenda.
//
// REGRA FINAL DO DONO (06/12/2026): "Qualquer bloqueio de agenda, virar aviso."
// Nada de agenda impede gravar. O sistema detecta, informa e GRAVA:
//   1. Conflito de horário (sobreposição de intervalo).
//   2. Data bloqueada, dia inteiro ou por faixa.
//   3. Fim de semana (config "bloquear_fins_de_semana").
// Cada gravação que caiu em um desses casos fica registrada no log de
// auditoria com o motivo: "gravou com sobreposição", "gravou em data
// bloqueada", "gravou em fim de semana".
//
// O que continua RECUSANDO é erro de dado, não bloqueio de agenda:
//   - horário inválido (fim antes ou igual ao início, hora fora de 00:00-23:59)
//   - consulta sem data
//
// O registro "desbloqueio_fds" da coleção de bloqueios não tem mais efeito:
// o fim de semana deixou de impedir, então ele não libera nem bloqueia nada.
//
// REMARCAÇÃO (update que muda data e/ou horário de uma consulta existente)
// continua gerando log próprio ("remarcou"), com DE quando PARA quando —
// padrão S4. A remarcação acontece por update normal da coleção: o id da
// consulta e o histórico de faltas/desmarcações ficam intactos.
//
// Detalhes goja/JSVM (iguais aos demais hooks): funções do topo do arquivo não
// existem dentro do callback serializado — todo helper vive inline dentro da
// fonte IIFE. Logs são best-effort: falha neles nunca impede a resposta.
//
// Sem regex dentro das IIFEs de propósito: o arquivo é um template string e
// cada barra invertida precisaria de escape duplo. O parsing aqui é por split.

// ------------------------------------------------- validação de agenda (C4)
const FONTE_VALIDA_AGENDA = `
(function () {
  // "08:30" -> 510. Aceita "8:30" e ignora segundos. null quando não é hora.
  function minutosDe(hhmm) {
    if (!hhmm || typeof hhmm !== 'string') return null
    const partes = hhmm.trim().split(':')
    if (partes.length < 2) return null
    const h = parseInt(partes[0], 10)
    const mi = parseInt(partes[1], 10)
    if (isNaN(h) || isNaN(mi)) return null
    if (h > 23 || mi > 59 || h < 0 || mi < 0) return null
    return h * 60 + mi
  }
  // Data ISO ("2026-11-17 00:00:00.000Z") -> "2026-11-17".
  function soData(iso) {
    if (!iso || typeof iso !== 'string') return ''
    const t = iso.trim()
    if (t.length < 10) return ''
    return t.slice(0, 10)
  }
  function diaSemana(data) {
    const d = new Date(data + 'T12:00:00Z')
    return isNaN(d.getTime()) ? -1 : d.getUTCDay()
  }
  // Faixas [inicio, fim) se sobrepõem quando cada uma começa antes do fim da
  // outra — cobre início dentro, fim dentro e contenção completa.
  function faixasConflitam(inicioA, fimA, inicioB, fimB) {
    return inicioA < fimB && inicioB < fimA
  }
  function nomePaciente(id) {
    if (!id) return 'paciente'
    try {
      const p = $app.findRecordById('pacientes', id)
      return String(p.getString('nome') || 'paciente')
    } catch (err) {
      return 'paciente'
    }
  }
  function rotuloPapel(auth) {
    const papel = String((auth && auth.get('role')) || '')
    return papel === 'admin' ? 'admin' : papel === 'recepcao' ? 'recepcao' : 'leitura'
  }
  function dataCurta(data) {
    const partes = String(data || '').split('-')
    return partes.length === 3 ? partes[2] + '/' + partes[1] + '/' + partes[0] : String(data || '')
  }
  // Erro de DADO: recusa de verdade (não é bloqueio de agenda).
  function gravarLogRecusa(e, motivo) {
    try {
      const auth = e.auth
      if (!auth) return
      const col = $app.findCollectionByNameOrId('logs_auditoria')
      const log = new Record(col)
      log.set('usuario_id', String(auth.get('id') || ''))
      log.set('usuario_nome', String(auth.get('name') || (auth.email ? auth.email() : '') || 'Usuário'))
      log.set('papel', rotuloPapel(auth))
      log.set('acao', 'recusou')
      log.set('entidade', 'consulta')
      log.set('registro_id', e.record && e.record.id ? e.record.id : '')
      log.set('descricao', 'Tentou salvar consulta em horário inválido — ' + motivo)
      $app.save(log)
    } catch (err) {
      console.log('c3_c4_agenda: falha ao gravar log de recusa: ' + err)
    }
  }
  /**
   * Aviso de agenda: a consulta FOI gravada, mas caiu numa condição que a
   * recepção precisava saber. Vai uma linha por gravação, com todos os motivos
   * juntos e o detalhe legível na tela de Logs:
   *   "Gravou com aviso (gravou em data bloqueada; gravou com sobreposição) — ..."
   */
  function gravarLogAviso(e, motivos, detalhes, acao) {
    try {
      const auth = e.auth
      if (!auth) return
      const rec = e.record
      const col = $app.findCollectionByNameOrId('logs_auditoria')
      const log = new Record(col)
      log.set('usuario_id', String(auth.get('id') || ''))
      log.set('usuario_nome', String(auth.get('name') || (auth.email ? auth.email() : '') || 'Usuário'))
      log.set('papel', rotuloPapel(auth))
      log.set('acao', acao)
      log.set('entidade', 'consulta')
      log.set('registro_id', rec && rec.id ? rec.id : '')
      log.set(
        'descricao',
        'Gravou com aviso (' + motivos.join('; ') + ') — ' +
          nomePaciente(rec.getString('paciente')) +
          ' em ' + dataCurta(soData(String(rec.get('data') || ''))) +
          ' das ' + String(rec.getString('hora_inicio') || '') +
          ' às ' + String(rec.getString('hora_fim') || '') + ': ' + detalhes.join(' '),
      )
      $app.save(log)
    } catch (err) {
      console.log('c3_c4_agenda: falha ao gravar log de aviso: ' + err)
    }
  }
  // Consultas do dia que se sobrepõem à faixa [inicio, fim). Devolve a lista
  // (nome + faixa) para o aviso; não interrompe nada.
  function sobrepostasNoDia(deId, data, inicio, fim) {
    const achadas = []
    const consultasDia = $app.findRecordsByFilter(
      'consultas',
      'data >= {:ini} && data <= {:fim} && status != "cancelada"',
      '',
      500,
      0,
      { ini: data + ' 00:00:00.000Z', fim: data + ' 23:59:59.999Z' },
    )
    for (let i = 0; i < consultasDia.length; i++) {
      const c = consultasDia[i]
      if (deId && c.id === deId) continue // a própria consulta não conflita consigo
      const cIni = minutosDe(c.getString('hora_inicio'))
      let cFim = minutosDe(c.getString('hora_fim'))
      if (cFim === null && cIni !== null) {
        const d = c.getInt('duracao_minutos')
        cFim = cIni + (d > 0 ? d : 30)
      }
      if (cIni === null || cFim === null) continue
      if (faixasConflitam(inicio, fim, cIni, cFim)) {
        achadas.push({
          nome: nomePaciente(c.getString('paciente')),
          hora_inicio: String(c.getString('hora_inicio') || ''),
          hora_fim: String(c.getString('hora_fim') || ''),
        })
      }
    }
    return achadas
  }
  return function (e) {
    const rec = e.record
    // Consulta cancelada não ocupa horário: passa sem validar nem avisar.
    if (String(rec.get('status') || '') === 'cancelada') return e.next()

    const data = soData(String(rec.get('data') || ''))
    const inicio = minutosDe(String(rec.get('hora_inicio') || ''))
    const fim = minutosDe(String(rec.get('hora_fim') || ''))

    // ---- ERRO DE DADO (continua recusando) ----
    if (!data) {
      gravarLogRecusa(e, 'sem data')
      throw new BadRequestError('Escolha a data da consulta.')
    }
    if (inicio === null || fim === null || fim <= inicio) {
      gravarLogRecusa(e, 'horário inválido')
      throw new BadRequestError('Horário inválido: o fim precisa ser depois do início.')
    }

    // Edição que não mexe em data/horário (mudar só o status, por exemplo) não
    // gera aviso novo: senão cada clique marcaria o dia bloqueado de novo.
    let ehNovo = true
    try {
      ehNovo = !(rec.original && typeof rec.original === 'function' && rec.original())
    } catch (err) {
      ehNovo = true
    }
    if (!ehNovo) {
      let mudou = true
      try {
        const original = rec.original()
        mudou =
          soData(String(original.get('data') || '')) !== data ||
          minutosDe(String(original.get('hora_inicio') || '')) !== inicio ||
          minutosDe(String(original.get('hora_fim') || '')) !== fim
      } catch (err) {
        mudou = true
      }
      if (!mudou) return e.next()
    }

    const motivos = []
    const detalhes = []

    // ---- 1. Data bloqueada (dia inteiro ou faixa) = AVISO ----
    const bloqueios = $app.findRecordsByFilter(
      'bloqueios_agenda',
      'data >= {:ini} && data <= {:fim}',
      '',
      200,
      0,
      { ini: data + ' 00:00:00.000Z', fim: data + ' 23:59:59.999Z' },
    )
    for (let i = 0; i < bloqueios.length; i++) {
      const b = bloqueios[i]
      // desbloqueio_fds é registro antigo do tempo em que o fim de semana
      // travava; hoje não libera nem bloqueia nada.
      if (String(b.getString('tipo') || 'bloqueio') === 'desbloqueio_fds') continue
      const motivoBloqueio = String(b.getString('motivo') || '')
      if (b.getBool('dia_inteiro')) {
        if (motivos.indexOf('gravou em data bloqueada') === -1) motivos.push('gravou em data bloqueada')
        detalhes.push(
          'Dia ' + dataCurta(data) + ' está bloqueado' +
            (motivoBloqueio ? ' (' + motivoBloqueio + ')' : '') + '.',
        )
        break
      }
      const bIni = minutosDe(b.getString('hora_inicio'))
      const bFim = minutosDe(b.getString('hora_fim'))
      if (bIni !== null && bFim !== null && faixasConflitam(inicio, fim, bIni, bFim)) {
        if (motivos.indexOf('gravou em data bloqueada') === -1) motivos.push('gravou em data bloqueada')
        detalhes.push(
          'Horário dentro do bloqueio das ' + b.getString('hora_inicio') + ' às ' + b.getString('hora_fim') +
            (motivoBloqueio ? ' (' + motivoBloqueio + ')' : '') + '.',
        )
      }
    }

    // ---- 2. Fim de semana = AVISO (config continua existindo, não impede) ----
    const ds = diaSemana(data)
    if (ds === 0 || ds === 6) {
      let avisarFds = true
      try {
        const cfg = $app.findFirstRecordByFilter(
          'configuracoes',
          "chave = 'bloquear_fins_de_semana'",
        )
        const bruto = String(cfg.getString('valor') || '').trim()
        const limpo = bruto.charAt(0) === '"' ? bruto.slice(1, -1) : bruto
        avisarFds = limpo !== 'false'
      } catch (err) {
        avisarFds = true // sem registro da chave: padrão da clínica é avisar
      }
      if (avisarFds) {
        motivos.push('gravou em fim de semana')
        detalhes.push(
          'É ' + (ds === 0 ? 'domingo' : 'sábado') + ' e a clínica atende em fim de semana só por exceção.',
        )
      }
    }

    // ---- 3. Sobreposição de horário = AVISO ----
    const sobrepostas = sobrepostasNoDia(rec.id, data, inicio, fim)
    if (sobrepostas.length > 0) {
      const partes = []
      for (let i = 0; i < sobrepostas.length; i++) {
        partes.push(
          sobrepostas[i].nome + ' (' + sobrepostas[i].hora_inicio + ' às ' + sobrepostas[i].hora_fim + ')',
        )
      }
      motivos.push('gravou com sobreposição')
      detalhes.push('Também tem no horário: ' + partes.join('; ') + '.')
    }

    if (motivos.length > 0) {
      gravarLogAviso(e, motivos, detalhes, ehNovo ? 'criou' : 'editou')
    }
    return e.next()
  }
})()
`

onRecordCreateRequest(FONTE_VALIDA_AGENDA, 'consultas')
onRecordUpdateRequest(FONTE_VALIDA_AGENDA, 'consultas')

// --------------------------------------------- log de remarcação (C3, S4)
const FONTE_REMARCOU = `
(function () {
  function soData(iso) {
    if (!iso || typeof iso !== 'string') return ''
    const t = iso.trim()
    if (t.length < 10) return ''
    return t.slice(0, 10)
  }
  function rotuloPapel(auth) {
    const papel = String((auth && auth.get('role')) || '')
    return papel === 'admin' ? 'admin' : papel === 'recepcao' ? 'recepcao' : 'leitura'
  }
  function dataCurta(data) {
    const partes = String(data || '').split('-')
    return partes.length === 3 ? partes[2] + '/' + partes[1] + '/' + partes[0] : String(data || '')
  }
  return function (e) {
    try {
      const original = e.record.original()
      const deData = soData(String(original.get('data') || ''))
      const paraData = soData(String(e.record.get('data') || ''))
      const deHora = String(original.get('hora_inicio') || '')
      const paraHora = String(e.record.get('hora_inicio') || '')
      const mudou = deData !== paraData || deHora !== paraHora
      if (!mudou) return e.next()

      const auth = e.auth
      if (auth) {
        const col = $app.findCollectionByNameOrId('logs_auditoria')
        const log = new Record(col)
        log.set('usuario_id', String(auth.get('id') || ''))
        log.set('usuario_nome', String(auth.get('name') || (auth.email ? auth.email() : '') || 'Usuário'))
        log.set('papel', rotuloPapel(auth))
        log.set('acao', 'remarcou')
        log.set('entidade', 'consulta')
        log.set('registro_id', e.record.id)
        log.set(
          'descricao',
          'Remarcou consulta de ' + dataCurta(deData) + ' ' + deHora +
            ' para ' + dataCurta(paraData) + ' ' + paraHora +
            ' — ' + String(e.record.get('paciente') || ''),
        )
        $app.save(log)
      }
    } catch (err) {
      console.log('c3_c4_agenda: falha ao gravar log de remarcação: ' + err)
    }
    return e.next()
  }
})()
`

onRecordUpdateRequest(FONTE_REMARCOU, 'consultas')
