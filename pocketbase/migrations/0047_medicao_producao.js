/// <reference path="../pb_data/types.d.ts" />

/**
 * 0047 — MEDIÇÃO das listas de /oportunidades no ambiente onde ela roda.
 *
 * POR QUÊ: os números 166 / 2 / 2 / 233 foram medidos no PREVIEW. Produção tem a
 * base REAL da clínica (pacientes importados do Dentista Organizado) e pode
 * legitimamente dar outro número. Publicar sem saber o número de produção
 * deixaria a conferência impossível.
 *
 * Esta migration NÃO altera nada: só lê e imprime. Nenhum set/save/delete.
 * Também confere o que foi publicado: nome da clínica, as mensagens e se sobrou
 * conta temporária de medição/verificação.
 *
 * A REGRA MEDIDA É A DO CÓDIGO PUBLICADO (src/lib/oportunidades.ts): decide por
 * DATA, nunca por status; agrupa por paciente; exige que não haja consulta
 * futura. Não lança erro — é diagnóstico, não regra.
 */

migrate(
  (app) => {
    var LIMITE_DIAS = 180
    var DIA = 24 * 60 * 60 * 1000

    /** Meia-noite UTC do dia, lido de "AAAA-MM-DD..." */
    function dia(v) {
      if (!v) return null
      var m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/)
      if (!m) return null
      return Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10))
    }

    var agora = new Date()
    var hoje = Date.UTC(agora.getUTCFullYear(), agora.getUTCMonth(), agora.getUTCDate())

    var pacientes = app.findRecordsByFilter('pacientes', '', '', 0, 0)
    var consultas = app.findRecordsByFilter('consultas', '', '', 0, 0)
    var orcamentos = app.findRecordsByFilter('orcamentos', '', '', 0, 0)
    var prontuarios = app.findRecordsByFilter('prontuarios', '', '', 0, 0)

    console.log(
      '[0047] BASE pacientes=' +
        pacientes.length +
        ' consultas=' +
        consultas.length +
        ' orcamentos=' +
        orcamentos.length +
        ' prontuarios=' +
        prontuarios.length,
    )

    // ---- consultas por paciente, ordenadas por dia e hora ----
    var porPaciente = {}
    var i
    for (i = 0; i < consultas.length; i++) {
      var c = consultas[i]
      var pid = c.get('paciente')
      if (!pid) continue
      if (!porPaciente[pid]) porPaciente[pid] = []
      porPaciente[pid].push({
        d: dia(c.get('data')),
        h: String(c.get('hora_inicio') || ''),
        s: String(c.get('status') || ''),
      })
    }
    var chave
    for (chave in porPaciente) {
      porPaciente[chave].sort(function (a, b) {
        if (a.d !== b.d) return (a.d || 0) - (b.d || 0)
        return a.h.localeCompare(b.h)
      })
    }

    var semVoltar = {}
    var faltou = {}
    var cancelou = {}
    var ultimaPorData = {}

    for (chave in porPaciente) {
      var lista = porPaciente[chave]
      var passadas = []
      var temFutura = false
      var j
      for (j = 0; j < lista.length; j++) {
        if (lista[j].d === null) continue
        if (lista[j].d > hoje) {
          temFutura = true
        } else {
          passadas.push(lista[j])
        }
      }
      if (passadas.length === 0) continue
      var ultima = passadas[passadas.length - 1]
      ultimaPorData[chave] = ultima.d

      if (!temFutura && ultima.s === 'faltou') faltou[chave] = 1
      if (!temFutura && ultima.s === 'cancelada') cancelou[chave] = 1
      if (!temFutura && hoje - ultima.d >= LIMITE_DIAS * DIA) semVoltar[chave] = 1
    }

    // ---- planejamento em aberto: agrupa por paciente ----
    var abertos = {}
    for (i = 0; i < orcamentos.length; i++) {
      var o = orcamentos[i]
      if (String(o.get('status') || '') !== 'aberto') continue
      var pOrc = o.get('paciente')
      if (!pOrc) continue
      abertos[pOrc] = 1
    }

    // ---- retorno vencido ----
    var retorno = {}
    for (i = 0; i < prontuarios.length; i++) {
      var pr = prontuarios[i]
      if (pr.get('retorno_cumprido')) continue
      var dRet = dia(pr.get('retorno_data'))
      if (dRet === null || dRet > hoje) continue
      var pac = pr.get('paciente')
      if (!pac) continue
      var ultVisita = ultimaPorData[pac]
      if (ultVisita !== undefined && ultVisita > dRet) continue
      retorno[pac] = 1
    }

    // ---- sem telefone ----
    var semTel = 0
    for (i = 0; i < pacientes.length; i++) {
      if (!String(pacientes[i].get('telefone') || '').trim()) semTel++
    }

    function conta(obj) {
      var n = 0
      var k
      for (k in obj) n++
      return n
    }

    console.log(
      '[0047] LISTAS planejamento_aberto=' +
        conta(abertos) +
        ' retorno_vencido=' +
        conta(retorno) +
        ' faltou=' +
        conta(faltou) +
        ' cancelou=' +
        conta(cancelou) +
        ' sem_voltar_6m=' +
        conta(semVoltar) +
        ' sem_telefone=' +
        semTel,
    )

    // ---- o que foi publicado: nome da clínica ----
    function valorConfig(chaveConfig) {
      try {
        var rec = app.findFirstRecordByData('configuracoes', 'chave', chaveConfig)
        var s = String(rec.get('valor') === null ? '' : rec.get('valor'))
        if (s.length > 1 && s.charAt(0) === '"' && s.charAt(s.length - 1) === '"') {
          s = s.substring(1, s.length - 1)
        }
        return s
      } catch (e) {
        return '(ausente)'
      }
    }
    console.log('[0047] CONFIG nome_clinica=' + valorConfig('nome_clinica'))
    console.log('[0047] CONFIG dentista_nome=' + valorConfig('dentista_nome'))

    // ---- as mensagens ao paciente ----
    var finalidades = [
      'aniversario',
      'planejamento_aberto',
      'retorno_vencido',
      'faltou',
      'cancelou',
      'sem_voltar_6m',
      'sem_telefone',
    ]
    for (i = 0; i < finalidades.length; i++) {
      var m = null
      try {
        m = app.findFirstRecordByData('mensagens_automaticas', 'finalidade', finalidades[i])
      } catch (e) {
        m = null
      }
      if (!m) {
        console.log('[0047] MENSAGEM ' + finalidades[i] + ' = AUSENTE')
        continue
      }
      console.log(
        '[0047] MENSAGEM ' +
          finalidades[i] +
          ' ativo=' +
          m.get('ativo') +
          ' texto=' +
          String(m.get('texto') || ''),
      )
    }
    console.log('[0047] CONFIG lembrete=' + valorConfig('mensagem_lembrete_padrao'))

    // ---- resíduo de conta temporária (só reporta, não trava) ----
    var temporarias = [
      'teste.medicao.oportunidades@odontomari.invalid',
      'teste.verificacao.mensagens@odontomari.invalid',
    ]
    for (i = 0; i < temporarias.length; i++) {
      var achou = false
      try {
        achou = !!app.findAuthRecordByEmail('_pb_users_auth_', temporarias[i])
      } catch (e) {
        achou = false
      }
      console.log(
        '[0047] CONTA_TEMPORARIA ' + temporarias[i] + ' existe=' + (achou ? 'SIM' : 'nao'),
      )
    }

    console.log('[0047] FIM DA MEDICAO')
  },
  (app) => {
    // down: nada a desfazer — esta migration só lê.
  },
)
