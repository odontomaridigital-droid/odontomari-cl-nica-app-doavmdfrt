// C3 + C4 (Fase 3 do Plano de Correções Revisado) — Agenda.
//
// O que este hook garante NO SERVIDOR (não só na tela):
//   1. Consulta (criar ou editar) que caia sobre um BLOQUEIO de agenda é
//      recusada — bloqueio de dia inteiro ou por faixa de horário. O único
//      bloqueio que libera é o registro "desbloqueio_fds" (que a clínica usa
//      para abrir sábado/domingo excepcionalmente).
//   2. SOBREPOSIÇÃO de horário NÃO BLOQUEIA (decisão do dono, 25/11/2026).
//      A superposição é detectada e registrada na auditoria como "gravou com
//      sobreposição", e a consulta é gravada. A clínica usa duas cadeiras e
//      encaixes de propósito; a trava antiga impedia o uso real. A tela mostra
//      o aviso ("já existe paciente das 08:00 às 08:30") e a recepção decide.
//   3. REMARCAÇÃO (update que muda data e/ou horário de uma consulta existente)
//      gera log de auditoria próprio ("remarcou"), com DE quando PARA quando —
//      padrão S4. A remarcação acontece por update normal da coleção: o id da
//      consulta e o histórico de faltas/desmarcações (Oportunidades) ficam
//      intactos — nada é apagado nem recriado.
//
// Regra mantida da C1/S5: recepção continua criando/editando/excluindo
// consultas e bloqueios (as regras de coleção não mudam). A recusa aqui é de
// CONTEÚDO (bloqueio), não de perfil — e fica rastreada no log.
//
// Detalhes goja/JSVM (iguais aos demais hooks): funções do topo do arquivo não
// existem dentro do callback serializado — todo helper vive inline dentro da
// fonte IIFE. Logs são best-effort: falha neles nunca impede a resposta.

// ------------------------------------------------- validação de agenda (C4)
const FONTE_VALIDA_AGENDA = `
(function () {
  function minutosDe(hhmm) {
    if (!hhmm || typeof hhmm !== 'string') return null
    const m = /^(\\d{1,2}):(\\d{2})/.exec(hhmm.trim())
    if (!m) return null
    const h = parseInt(m[1], 10)
    const mi = parseInt(m[2], 10)
    if (h > 23 || mi > 59) return null
    return h * 60 + mi
  }
  function soData(iso) {
    if (!iso || typeof iso !== 'string') return ''
    const m = /^(\\d{4}-\\d{2}-\\d{2})/.exec(iso.trim())
    return m ? m[1] : ''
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
  // Sobreposição não é erro: fica registrada como gravação com aviso. O campo
  // "acao" da auditoria é uma lista fixa, então usa o mesmo valor da operação
  // (criou/editou) e a sobreposição vai na descrição, legível na tela de Logs.
  function gravarLogSobreposicao(e, sobrepostas, acao) {
    try {
      const auth = e.auth
      if (!auth) return
      const partes = []
      for (let i = 0; i < sobrepostas.length; i++) {
        partes.push(
          sobrepostas[i].nome + ' (' + sobrepostas[i].hora_inicio + ' às ' + sobrepostas[i].hora_fim + ')',
        )
      }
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
        'Gravou com sobreposição de horário — ' + nomePaciente(rec.getString('paciente')) +
          ' das ' + String(rec.getString('hora_inicio') || '') + ' às ' + String(rec.getString('hora_fim') || '') +
          ' também tem: ' + partes.join('; ') + '.',
      )
      $app.save(log)
    } catch (err) {
      console.log('c3_c4_agenda: falha ao gravar log de sobreposição: ' + err)
    }
  }
  // Consultas do dia que se sobrepõem à faixa [inicio, fim). Devolve a lista
  // (nome + faixa) para o log; não interrompe nada.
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
    // Consulta cancelada não ocupa horário: passa sem validar.
    if (String(rec.get('status') || '') === 'cancelada') return e.next()

    const data = soData(String(rec.get('data') || ''))
    const inicio = minutosDe(String(rec.get('hora_inicio') || ''))
    const fim = minutosDe(String(rec.get('hora_fim') || ''))

    if (!data) {
      gravarLogRecusa(e, 'sem data')
      throw new BadRequestError('Escolha a data da consulta.')
    }
    if (inicio === null || fim === null || fim <= inicio) {
      gravarLogRecusa(e, 'horário inválido')
      throw new BadRequestError('Horário inválido: o fim precisa ser depois do início.')
    }

    // ---- C4: bloqueios (continuam bloqueando) ----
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
      if (b.getBool('dia_inteiro')) {
        gravarLogRecusa(e, 'data bloqueada na agenda')
        throw new BadRequestError('Esta data está bloqueada para atendimentos na agenda da clínica.')
      }
      const bIni = minutosDe(b.getString('hora_inicio'))
      const bFim = minutosDe(b.getString('hora_fim'))
      if (bIni !== null && bFim !== null && faixasConflitam(inicio, fim, bIni, bFim)) {
        gravarLogRecusa(e, 'horário dentro de bloqueio da agenda')
        throw new BadRequestError(
          'Horário bloqueado na agenda (' + b.getString('hora_inicio') + ' às ' + b.getString('hora_fim') + ')' +
            (b.getString('motivo') ? ' — ' + b.getString('motivo') : '') + '.',
        )
      }
    }

    // Fim de semana: a clínica bloqueia por padrão, salvo desbloqueio explícito.
    // A coleção configuracoes é chave/valor (chave + valor JSON em texto), não
    // tem coluna por opção — ler o registro da chave certa e interpretar o JSON.
    const ds = diaSemana(data)
    if ((ds === 0 || ds === 6) && !temDesbloqueio) {
      let bloquearFds = true
      try {
        const cfg = $app.findFirstRecordByFilter(
          'configuracoes',
          "chave = 'bloquear_fins_de_semana'",
        )
        const bruto = String(cfg.getString('valor') || '').trim().replace(/^"|"$/g, '')
        bloquearFds = bruto !== 'false'
      } catch (err) {
        bloquearFds = true // sem registro da chave: padrão da clínica é bloquear
      }
      if (bloquearFds) {
        gravarLogRecusa(e, 'fim de semana bloqueado')
        throw new BadRequestError(
          'Fim de semana bloqueado para atendimentos (é possível desbloquear uma data específica na agenda).',
        )
      }
    }

    // ---- C4: sobreposição de horário = AVISO, não bloqueio ----
    // Grava do mesmo jeito e registra a sobreposição na auditoria. Na edição só
    // vale a pena checar quando o horário mudou: mudar só o status da consulta
    // não gera "sobreposição" nova a cada clique.
    let mudouHorario = true
    if (e.record.original && typeof e.record.original === 'function') {
      try {
        const original = e.record.original()
        if (original) {
          mudouHorario =
            soData(String(original.get('data') || '')) !== data ||
            minutosDe(String(original.get('hora_inicio') || '')) !== inicio ||
            minutosDe(String(original.get('hora_fim') || '')) !== fim
        }
      } catch (err) {
        mudouHorario = true
      }
    }
    if (mudouHorario) {
      const sobrepostas = sobrepostasNoDia(rec.id, data, inicio, fim)
      if (sobrepostas.length > 0) {
        gravarLogSobreposicao(e, sobrepostas, e.record.original ? 'editou' : 'criou')
      }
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
    const m = /^(\\d{4}-\\d{2}-\\d{2})/.exec(iso.trim())
    return m ? m[1] : ''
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
