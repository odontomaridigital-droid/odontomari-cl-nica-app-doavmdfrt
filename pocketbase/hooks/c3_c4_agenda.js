// C3 + C4 (Fase 3 do Plano de Correções Revisado) — Agenda.
//
// REGRA ATUAL (decisão final do dono, 06/12/2026): o app AVISA, a recepção DECIDE.
// "Qualquer bloqueio de agenda, virar aviso."
//
// O que este hook faz NO SERVIDOR (não só na tela):
//   1. AVISO — consulta (criar ou editar) que caia sobre um BLOQUEIO de agenda
//      (dia inteiro bloqueado ou faixa de horário bloqueada) é GRAVADA
//      normalmente; o servidor registra na auditoria que ela foi gravada em
//      data bloqueada, com o motivo. O registro "desbloqueio_fds" não gera
//      aviso (é a declaração de que a clínica abriu aquele fim de semana).
//   2. AVISO — consulta com CHOQUE de horário também é GRAVADA; a auditoria
//      registra a sobreposição, dizendo com qual atendimento conflitou.
//      Consultas canceladas não contam; a própria consulta em edição não
//      conflita consigo mesma.
//   3. AVISO — FIM DE SEMANA (config `bloquear_fins_de_semana`) também virou
//      aviso: a consulta é gravada e a auditoria registra o motivo. A config
//      continua existindo, mas deixou de impedir.
//   4. Data/hora inválidas continuam recusadas (integridade do dado, não rotina).
//   5. REMARCAÇÃO (update que muda data e/ou horário) gera log próprio
//      ("remarcou"), com DE quando PARA quando — valor incluído na migração 0071.
//
// O aviso só vira log quando a DATA ou o HORÁRIO mudam de fato: alterar status
// ou observação de uma consulta antiga não polui a auditoria.
//
// COMPATIBILIDADE COM O JSVM (goja) — medido, não suposto:
//   - o goja NÃO tem event loop: handler `async` é aceito na sintaxe, mas um
//     `throw` dentro dele vira promessa rejeitada e a recusa NÃO chega ao
//     cliente; e o código depois de um `await` nunca roda. Por isso todos os
//     handlers aqui são SÍNCRONOS e chamam `e.next()` sem `await`.
//   - funções do topo do arquivo não existem dentro do callback serializado —
//     por isso a fonte é montada no carregamento, com os helpers inline.
//   - o log é gravado DEPOIS de `e.next()`, best-effort: falha no log nunca
//     desfaz nem bloqueia a consulta.
//   - nunca `$app.save(e.record)` aqui: a gravação do próprio registro é feita
//     pelo `e.next()`, e salvar o mesmo registro dentro do request pendura a
//     requisição.
//   - sem expressão regular dentro das IIFEs de propósito: o arquivo é um
//     template string e cada barra invertida exigiria escape duplo (foi origem
//     de bug). O parsing de hora e data é por split.

// ------------------------------------------------- validação de agenda (C4)
function fonteValidacaoAgenda(acaoLog, modoEdicao) {
  return `
(function () {
  var ACAO_LOG = '${acaoLog}'
  var E_EDICAO = ${modoEdicao ? 'true' : 'false'}

  // "08:30" -> 510. Aceita "8:30", ignora segundos e espaço. null se inválido.
  function minutosDe(hhmm) {
    if (!hhmm || typeof hhmm !== 'string') return null
    const partes = hhmm.trim().split(':')
    if (partes.length < 2) return null
    const h = parseInt(partes[0], 10)
    const mi = parseInt(partes[1], 10)
    if (isNaN(h) || isNaN(mi)) return null
    if (h < 0 || h > 23 || mi < 0 || mi > 59) return null
    return h * 60 + mi
  }
  // "2026-12-07 00:00:00.000Z" -> "2026-12-07".
  function soData(iso) {
    if (!iso || typeof iso !== 'string') return ''
    const t = iso.trim()
    if (t.length < 10) return ''
    return t.slice(0, 10)
  }
  function dataCurta(data) {
    const p = String(data || '').split('-')
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : String(data || '')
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
  function gravarLog(e, acao, descricao, registroId) {
    try {
      const auth = e.auth
      if (!auth) return
      const col = $app.findCollectionByNameOrId('logs_auditoria')
      const log = new Record(col)
      log.set('usuario_id', String(auth.get('id') || ''))
      log.set('usuario_nome', String(auth.get('name') || (auth.email ? auth.email() : '') || 'Usuário'))
      log.set('papel', rotuloPapel(auth))
      log.set('acao', acao)
      log.set('entidade', 'consulta')
      log.set('registro_id', registroId || (e.record && e.record.id ? e.record.id : ''))
      log.set('descricao', String(descricao || '').slice(0, 400))
      $app.save(log)
    } catch (err) {
      console.log('c3_c4_agenda: falha ao gravar log: ' + err)
    }
  }
  return function (e) {
    const rec = e.record
    // Consulta cancelada não ocupa horário nem incomoda ninguém.
    if (String(rec.get('status') || '') === 'cancelada') return e.next()

    const data = soData(String(rec.get('data') || ''))
    const inicio = minutosDe(String(rec.get('hora_inicio') || ''))
    const fim = minutosDe(String(rec.get('hora_fim') || ''))

    if (!data) {
      gravarLog(e, 'recusou', 'Tentou salvar consulta sem data de atendimento.')
      throw new BadRequestError('Escolha a data da consulta.')
    }
    if (inicio === null || fim === null || fim <= inicio) {
      gravarLog(e, 'recusou', 'Tentou salvar consulta com horário inválido (o fim precisa ser depois do início).')
      throw new BadRequestError('Horário inválido: o fim precisa ser depois do início.')
    }

    // Em edição, só há aviso a registrar quando a data ou o horário mudaram.
    let mudouHorario = true
    if (E_EDICAO) {
      try {
        const original = rec.original()
        mudouHorario =
          soData(String(original.get('data') || '')) !== data ||
          String(original.get('hora_inicio') || '') !== String(rec.get('hora_inicio') || '') ||
          String(original.get('hora_fim') || '') !== String(rec.get('hora_fim') || '')
      } catch (err) {
        mudouHorario = true
      }
    }

    const avisos = []

    // ---- C4: bloqueios — AVISO, não recusa ----
    const bloqueios = $app.findRecordsByFilter(
      'bloqueios_agenda',
      'data >= {:ini} && data <= {:fim}',
      '',
      200,
      0,
      { ini: data + ' 00:00:00.000Z', fim: data + ' 23:59:59.999Z' },
    )
    let temDesbloqueio = false
    for (let i = 0; i < bloqueios.length; i++) {
      const b = bloqueios[i]
      if (String(b.getString('tipo') || 'bloqueio') === 'desbloqueio_fds') {
        temDesbloqueio = true
        continue
      }
      const motivo = String(b.getString('motivo') || '').trim()
      if (b.getBool('dia_inteiro')) {
        avisos.push('dia bloqueado na agenda' + (motivo ? ' (' + motivo + ')' : ''))
        continue
      }
      const bIni = minutosDe(b.getString('hora_inicio'))
      const bFim = minutosDe(b.getString('hora_fim'))
      if (bIni !== null && bFim !== null && faixasConflitam(inicio, fim, bIni, bFim)) {
        avisos.push(
          'horário dentro de bloqueio da agenda (' +
            b.getString('hora_inicio') + ' às ' + b.getString('hora_fim') + ')' +
            (motivo ? ' — ' + motivo : ''),
        )
      }
    }

    // Fim de semana: a clínica avisa por padrão, salvo desbloqueio explícito.
    // NADA impede a gravação: a consulta entra e a auditoria registra o motivo.
    const ds = diaSemana(data)
    if ((ds === 0 || ds === 6) && !temDesbloqueio) {
      let avisarFds = true
      try {
        const cfg = $app.findFirstRecordByFilter(
          'configuracoes',
          "chave = 'bloquear_fins_de_semana'",
        )
        let bruto = String(cfg.getString('valor') || '').trim()
        if (bruto.charAt(0) === '"') bruto = bruto.slice(1, bruto.length - 1)
        avisarFds = bruto !== 'false'
      } catch (err) {
        avisarFds = true // sem registro da chave: padrão da clínica é avisar
      }
      if (avisarFds) {
        avisos.push('fim de semana (' + (ds === 0 ? 'domingo' : 'sábado') + ')')
      }
    }

    // ---- C4: choque de horário — AVISO, não recusa ----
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
      if (c.id === rec.id) continue // a própria consulta não conflita consigo
      const cIni = minutosDe(c.getString('hora_inicio'))
      let cFim = minutosDe(c.getString('hora_fim'))
      if (cFim === null && cIni !== null) {
        const d = c.getInt('duracao_minutos')
        cFim = cIni + (d > 0 ? d : 30)
      }
      if (cIni !== null && cFim !== null && faixasConflitam(inicio, fim, cIni, cFim)) {
        avisos.push(
          'sobreposição com o atendimento de ' + nomePaciente(c.getString('paciente')) +
            ' (' + c.getString('hora_inicio') + ' às ' + c.getString('hora_fim') + ')',
        )
      }
    }

    // Grava a consulta (e.next) e só então registra o aviso: se a gravação
    // falhar, não fica log de uma consulta que não existe.
    e.next()

    if (avisos.length > 0 && mudouHorario) {
      gravarLog(
        e,
        ACAO_LOG,
        'Gravou consulta com aviso — ' + avisos.join('; ') +
          ' — ' + dataCurta(data) + ' ' + String(rec.get('hora_inicio') || '') +
          ' (' + nomePaciente(rec.getString('paciente')) + ')',
        rec.id,
      )
    }
  }
})()
`
}

onRecordCreateRequest(fonteValidacaoAgenda('criou', false), 'consultas')
onRecordUpdateRequest(fonteValidacaoAgenda('editou', true), 'consultas')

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
    // Lê o "de" e o "para" ANTES de e.next(); grava o log DEPOIS. Assim uma
    // remarcação que o servidor recusar não deixa log de remarcação.
    let descricao = ''
    let registroId = ''
    try {
      const original = e.record.original()
      const deData = soData(String(original.get('data') || ''))
      const paraData = soData(String(e.record.get('data') || ''))
      const deHora = String(original.get('hora_inicio') || '')
      const paraHora = String(e.record.get('hora_inicio') || '')
      const mudou = deData !== paraData || deHora !== paraHora
      if (mudou) {
        registroId = e.record.id
        descricao =
          'Remarcou consulta de ' + dataCurta(deData) + ' ' + deHora +
          ' para ' + dataCurta(paraData) + ' ' + paraHora +
          ' — ' + String(e.record.get('paciente') || '')
      }
    } catch (err) {
      descricao = ''
    }

    e.next()

    if (!descricao) return
    try {
      const auth = e.auth
      if (!auth) return
      const col = $app.findCollectionByNameOrId('logs_auditoria')
      const log = new Record(col)
      log.set('usuario_id', String(auth.get('id') || ''))
      log.set('usuario_nome', String(auth.get('name') || (auth.email ? auth.email() : '') || 'Usuário'))
      log.set('papel', rotuloPapel(auth))
      log.set('acao', 'remarcou')
      log.set('entidade', 'consulta')
      log.set('registro_id', registroId)
      log.set('descricao', descricao)
      $app.save(log)
    } catch (err) {
      console.log('c3_c4_agenda: falha ao gravar log de remarcação: ' + err)
    }
  }
})()
`

onRecordUpdateRequest(FONTE_REMARCOU, 'consultas')
