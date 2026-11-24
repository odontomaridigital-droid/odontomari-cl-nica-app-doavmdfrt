/// <reference path="../pb_data/types.d.ts" />

/**
 * 0041 — MEDIÇÃO das listas de /oportunidades (só lê, NÃO altera nada).
 *
 * POR QUÊ: a lista "Sem voltar há 6+ meses" mostra 0 pacientes porque o app só
 * considera atendimento a consulta com status `realizada` — e a importação
 * trouxe 2.537 consultas como `agendada` e 754 como `confirmada`. Para o app
 * ninguém nunca foi atendido.
 *
 * Esta migration NÃO corrige nada: ela conta as listas pela regra ATUAL (status)
 * e pelas regras candidatas baseadas só em `data`, para eu comparar com os
 * números que o MarkeOdonto mediu (166 / 2 / 2 / 233) antes de trocar o código.
 *
 * Segura para produção: nenhum set/save/delete. Pode ficar no histórico como
 * registro do diagnóstico.
 */

migrate(
  (app) => {
    var LIMITE_DIAS = 180
    var DIA = 24 * 60 * 60 * 1000
    var hoje = new Date()
    var hojeMs = hoje.getTime()

    /** Data pura (UTC) de "2025-03-10" ou "2025-03-10 10:00:00.000Z" */
    function ms(v) {
      if (!v) return null
      var m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/)
      if (!m) return null
      return Date.UTC(parseInt(m[1], 10), parseInt(m[2], 10) - 1, parseInt(m[3], 10), 12, 0, 0)
    }

    var pacientes = app.findRecordsByFilter('pacientes', '', '', 0, 0)
    var consultas = app.findRecordsByFilter('consultas', '', '', 0, 0)
    var orcamentos = app.findRecordsByFilter('orcamentos', '', '', 0, 0)
    var prontuarios = app.findRecordsByFilter('prontuarios', '', '', 0, 0)

    console.log(
      '[0041] pacientes=' +
        pacientes.length +
        ' consultas=' +
        consultas.length +
        ' orcamentos=' +
        orcamentos.length +
        ' prontuarios=' +
        prontuarios.length,
    )

    // ---------- consultas por status ----------
    var porStatus = {}
    var i
    for (i = 0; i < consultas.length; i++) {
      var s = String(consultas[i].get('status') || '(vazio)')
      porStatus[s] = (porStatus[s] || 0) + 1
    }
    console.log('[0041] consultas por status: ' + JSON.stringify(porStatus))

    // ---------- agrupar consultas por paciente, ordenadas por data ----------
    var mapa = {}
    for (i = 0; i < consultas.length; i++) {
      var c = consultas[i]
      var pid = c.get('paciente')
      if (!pid) continue
      if (!mapa[pid]) mapa[pid] = []
      mapa[pid].push({
        data: ms(c.get('data')),
        status: String(c.get('status') || ''),
      })
    }
    var chave
    for (chave in mapa) {
      mapa[chave].sort(function (a, b) {
        return (a.data || 0) - (b.data || 0)
      })
    }

    // ---------- contadores ----------
    var semVoltarData = {} // última consulta (qualquer status) no passado > 180d
    var semVoltarDataSemFutura = {} // idem, mas fora quem tem consulta futura
    var semVoltarAtendida = {} // última consulta fora de cancelada/faltou, > 180d
    var ultimaStatus = semVoltarData // alias só para clareza
    var faltou = {}
    var cancelou = {}
    var faltaUltimoPassado = {}
    var cancelouUltimoPassado = {}

    for (chave in mapa) {
      var lista = mapa[chave]
      var passadas = []
      var temFutura = false
      var j
      for (j = 0; j < lista.length; j++) {
        if (lista[j].data === null) continue
        if (lista[j].data > hojeMs) {
          temFutura = true
        } else {
          passadas.push(lista[j])
        }
      }
      if (passadas.length === 0) continue
      var ultimaPassada = passadas[passadas.length - 1]

      // A) regra literal: última consulta com data no passado > 180 dias
      if (hojeMs - ultimaPassada.data > LIMITE_DIAS * DIA) {
        semVoltarData[chave] = 1
        if (!temFutura) semVoltarDataSemFutura[chave] = 1
      }

      // B) última consulta passada que NÃO é cancelada/faltou
      var k
      var ultimaAtendida = null
      for (k = passadas.length - 1; k >= 0; k--) {
        if (passadas[k].status !== 'cancelada' && passadas[k].status !== 'faltou') {
          ultimaAtendida = passadas[k]
          break
        }
      }
      if (ultimaAtendida && hojeMs - ultimaAtendida.data > LIMITE_DIAS * DIA) {
        semVoltarAtendida[chave] = 1
      }

      // C) regra ATUAL do app: última consulta com status realizada > 180 dias
      var l
      var ultimaRealizada = null
      for (l = passadas.length - 1; l >= 0; l--) {
        if (passadas[l].status === 'realizada') {
          ultimaRealizada = passadas[l]
          break
        }
      }
      if (ultimaRealizada) ultimaStatus[chave] = 1

      // D) faltou / cancelou pela regra ATUAL (última consulta da lista)
      var ultimaDeTodas = lista[lista.length - 1]
      if (ultimaDeTodas.status === 'faltou') faltou[chave] = 1
      if (ultimaDeTodas.status === 'cancelada') cancelou[chave] = 1

      // E) faltou / cancelou olhando só o passado
      if (ultimaPassada.status === 'faltou') faltaUltimoPassado[chave] = 1
      if (ultimaPassada.status === 'cancelada') cancelouUltimoPassado[chave] = 1
    }

    function conta(o) {
      var n = 0
      var kk
      for (kk in o) n++
      return n
    }

    console.log(
      '[0041] ATUAL sem_voltar_6m (status realizada, sem limite de 180d): ' +
        conta(
          semVoltarData === null
            ? {}
            : (function () {
                var r = {}
                var kk
                for (kk in mapa) {
                  var lst = mapa[kk]
                  var m
                  var achou = null
                  for (m = lst.length - 1; m >= 0; m--) {
                    if (lst[m].status === 'realizada') {
                      achou = lst[m]
                      break
                    }
                  }
                  if (achou) r[kk] = 1
                }
                return r
              })(),
        ),
    )

    console.log(
      '[0041] NOVA sem_voltar_6m (última consulta passada > 180d): ' + conta(semVoltarData),
    )
    console.log('[0041] NOVA sem_voltar_6m sem consulta futura: ' + conta(semVoltarDataSemFutura))
    console.log('[0041] NOVA sem_voltar_6m ignorando cancelada/faltou: ' + conta(semVoltarAtendida))

    console.log('[0041] ATUAL faltou (última consulta, qualquer data): ' + conta(faltou))
    console.log('[0041] ATUAL cancelou (última consulta, qualquer data): ' + conta(cancelou))
    console.log('[0041] NOVA faltou (última consulta passada): ' + conta(faltaUltimoPassado))
    console.log('[0041] NOVA cancelou (última consulta passada): ' + conta(cancelouUltimoPassado))

    // ---------- planejamento em aberto ----------
    var abertos = {}
    var pacientesComOrcamento = {}
    for (i = 0; i < orcamentos.length; i++) {
      var pidOrc = orcamentos[i].get('paciente')
      if (pidOrc) pacientesComOrcamento[pidOrc] = 1
      if (String(orcamentos[i].get('status') || '') === 'aberto' && pidOrc) {
        abertos[pidOrc] = 1
      }
    }
    console.log('[0041] pacientes com QUALQUER orçamento: ' + conta(pacientesComOrcamento))
    console.log('[0041] planejamento_aberto (pacientes distintos): ' + conta(abertos))

    // ---------- retorno vencido (regra atual x regra por data) ----------
    var hojeRetorno = hojeMs
    var ultimaVisitaPorData = {}
    var ultimaVisitaPorStatus = {}
    for (chave in mapa) {
      var lst2 = mapa[chave]
      var n
      var porData = null
      var porStat = null
      for (n = 0; n < lst2.length; n++) {
        if (lst2[n].data !== null && lst2[n].data <= hojeRetorno) porData = lst2[n]
        if (
          lst2[n].data !== null &&
          lst2[n].data <= hojeRetorno &&
          (lst2[n].status === 'realizada' || lst2[n].status === 'confirmada')
        ) {
          porStat = lst2[n]
        }
      }
      if (porData) ultimaVisitaPorData[chave] = porData.data
      if (porStat) ultimaVisitaPorStatus[chave] = porStat.data
    }

    var retornoAtual = {}
    var retornoNovo = {}
    for (i = 0; i < prontuarios.length; i++) {
      var pr = prontuarios[i]
      if (pr.get('retorno_cumprido')) continue
      var dr = ms(pr.get('retorno_data'))
      if (dr === null || dr > hojeRetorno) continue
      var pac = pr.get('paciente')
      if (!pac) continue
      var uAtual = ultimaVisitaPorStatus[pac]
      if (!uAtual || uAtual <= dr) retornoAtual[pac] = 1
      var uNovo = ultimaVisitaPorData[pac]
      if (!uNovo || uNovo <= dr) retornoNovo[pac] = 1
    }
    console.log(
      '[0041] retorno_vencido ATUAL (visita = realizada/confirmada): ' + conta(retornoAtual),
    )
    console.log(
      '[0041] retorno_vencido NOVO (visita = qualquer consulta por data): ' + conta(retornoNovo),
    )

    // ---------- sem telefone ----------
    var semTel = 0
    for (i = 0; i < pacientes.length; i++) {
      if (!String(pacientes[i].get('telefone') || '').trim()) semTel++
    }
    console.log('[0041] sem_telefone: ' + semTel)

    console.log('[0041] FIM DA MEDICAO')
  },
  (app) => {
    // down: nada a desfazer — esta migration não altera dado.
  },
)
