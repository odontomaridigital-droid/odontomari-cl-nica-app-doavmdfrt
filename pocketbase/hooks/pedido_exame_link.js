// Pedido de exame radiográfico — rota pública do PDF do pedido.
//
// O paciente NÃO tem login. Ele recebe um link /p/{codigo} (por WhatsApp). Este
// hook faz três coisas:
//
//   1. GET /p/{codigo} — procura o pedido em pedidos_exame.codigo_link, confere
//      link_expira_em e ENTREGA OS BYTES do PDF do campo `pdf` (PROTEGIDO).
//      Código inexistente e código expirado devolvem a MESMA página HTML, sem
//      revelar qual dos dois foi o motivo, com o telefone da clínica.
//   2. POST /backend/v1/pedidos-exame/{id}/link — gera (ou devolve) o código do
//      link de um pedido existente, autenticado, para a UI usar. Renova a
//      validade para agora + 90 dias (mesmo código) e conta o envio.
//   3. onRecordCreateRequest 'pedidos_exame' — preenche codigo_link (28
//      caracteres aleatórios via $security do PocketBase, NUNCA Math.random e
//      NUNCA no navegador) e link_expira_em (= momento da criação + 90 dias).
//
// ⚠ CORREÇÃO DE 10/12/2026 — o link do pedido não abria para o paciente.
//   SINTOMA medido: GET /p/{codigo} devolvia 400 com o log
//   "not an auth collection record".
//   CAUSA: a versão anterior chamava rec.newFileToken() e redirecionava para
//   /api/files/...?token=... Mas newFileToken() só existe para coleção tipo AUTH
//   (core/record_tokens.go: `if !m.Collection().IsAuth() { return ErrNotAuthRecord }`).
//   pedidos_exame é BASE, então o token nunca era gerado — e, mesmo se fosse,
//   o endpoint de arquivos recusa token que não seja de registro auth: arquivo
//   protegido de coleção BASE não é servível por token.
//   CORREÇÃO: a rota passou a escrever os bytes na própria resposta, pelo
//   storage do PocketBase ($app.newFilesystem().serve), sem redirect e sem
//   token. O campo `pdf` continua PROTEGIDO: /api/files/pedidos_exame/{id}/{arq}
//   sem token continua 404. O caminho do arquivo é montado SÓ com
//   rec.baseFilesPath() + rec.get('pdf') — nada da URL entra no caminho.
//
// LIMITE DE TENTATIVAS: 10 códigos errados em 1 minuto, POR IP, bloqueiam a
// origem por 15 minutos. Código válido limpa as tentativas e nunca conta — um
// paciente legítimo só é bloqueado se o PRÓPRIO endereço errar demais.
//
// COMPATIBILIDADE COM O JSVM (goja) — medido, não suposto (ver c3_c4_agenda.js):
//   - handlers SÍNCRONOS: um `throw` dentro de handler async não chega ao cliente;
//   - funções do topo do arquivo NÃO existem dentro do callback serializado:
//     tudo aqui é inline no próprio callback;
//   - o estado do limite de tentativas vive em globalThis, que sobrevive à
//     serialização e persiste entre requisições do mesmo processo;
//   - datas via Date padrão do goja + toISOString (a regra do new DateTime()
//     vale para cronAdd; aqui só comparamos/gravamos datas).
// eslint-disable-next-line
routerAdd('GET', '/p/{codigo}', function (e) {
  var ESTADO_CHAVE = 'odontomariPedidosExameTentativas'
  if (!globalThis[ESTADO_CHAVE]) globalThis[ESTADO_CHAVE] = {}

  var agora = new Date().getTime()
  var ip = String(e.realIP() || 'desconhecido')
  var estado = globalThis[ESTADO_CHAVE]
  if (!estado[ip]) estado[ip] = { erros: [], bloqueadoAte: 0 }
  var deIp = estado[ip]

  // descarta erros com mais de 60 s (janela de 1 minuto)
  var errosRecentes = []
  for (var i = 0; i < deIp.erros.length; i++) {
    if (agora - deIp.erros[i] < 60000) errosRecentes.push(deIp.erros[i])
  }
  deIp.erros = errosRecentes

  // Página de erro ÚNICA: código inválido, expirado ou inexistente chegam aqui
  // sem diferença perceptível. Mostra o telefone da clínica (configuracoes).
  function paginaErro(avisarBloqueio) {
    var telefone = ''
    var nomeClinica = ''
    try {
      var cfgTel = $app.findFirstRecordByFilter('configuracoes', "chave = 'telefone_clinica'")
      var bruto = String(cfgTel.get('valor') || '').trim()
      if (bruto.charAt(0) === '"') bruto = bruto.slice(1, bruto.length - 1)
      telefone = bruto
    } catch (errTel) {
      // sem a chave, segue sem telefone
    }
    try {
      var cfgNome = $app.findFirstRecordByFilter('configuracoes', "chave = 'nome_clinica'")
      var brutoNome = String(cfgNome.get('valor') || '').trim()
      if (brutoNome.charAt(0) === '"') brutoNome = brutoNome.slice(1, brutoNome.length - 1)
      if (brutoNome) nomeClinica = brutoNome
    } catch (errNome) {
      // sem a chave, segue com o padrão abaixo
    }
    if (!nomeClinica) nomeClinica = 'Odontomari'

    var html =
      '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<title>Link do exame</title></head>' +
      '<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f8fafc;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#2b2f33;">' +
      '<div style="max-width:24rem;padding:2rem;text-align:center;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;">' +
      '<div style="font-size:2rem;margin-bottom:0.5rem;">&#128197;</div>' +
      '<h1 style="font-size:1.1rem;margin:0 0 0.75rem;">Este link não está mais válido</h1>' +
      '<p style="font-size:0.9rem;line-height:1.5;color:#4b4f54;margin:0 0 1rem;">' +
      'O link do seu exame pode ter vencido. Por favor, fale com a clínica para receber um novo.' +
      '</p>' +
      (telefone
        ? '<p style="font-size:0.95rem;font-weight:600;margin:0 0 1rem;">' +
          nomeClinica +
          ' — ' +
          telefone +
          '</p>'
        : '<p style="font-size:0.95rem;font-weight:600;margin:0 0 1rem;">' + nomeClinica + '</p>') +
      (avisarBloqueio
        ? '<p style="font-size:0.75rem;color:#94a0aa;margin:0;">Muitas tentativas seguidas — aguarde alguns minutos antes de tentar de novo.</p>'
        : '') +
      '</div></body></html>'
    return e.html(404, html)
  }

  // origem bloqueada: responde pela página (com aviso), sem consultar nada
  if (deIp.bloqueadoAte > agora) {
    return paginaErro(true)
  }

  var codigo = String(e.request.pathValue('codigo') || '').trim()

  var rec = null
  try {
    rec = $app.findFirstRecordByFilter('pedidos_exame', 'codigo_link = {:codigo}', {
      codigo: codigo,
    })
  } catch (errBusca) {
    rec = null // nenhum pedido com esse código
  }

  if (rec) {
    // Nome do arquivo SÓ do registro — nunca da URL (sem path traversal).
    var arquivo = String(rec.get('pdf') || '').trim()
    if (arquivo.indexOf('/') < 0 && arquivo.indexOf('\\') < 0 && arquivo.indexOf('..') < 0) {
      // Código VÁLIDO: nunca conta como tentativa (e limpa o histórico do IP —
      // quem acertou o código não foi quem estava errando).
      deIp.erros = []

      // validade: compara no formato PB "AAAA-MM-DD HH:MM:SS.mmmZ", que ordena
      // como texto. Sem validade gravada, o link vale (nada a vencer).
      var expira = String(rec.get('link_expira_em') || '').trim()
      var venceu = false
      if (expira) {
        var agoraIso = new Date().toISOString().replace('T', ' ')
        if (expira < agoraIso) venceu = true
      }

      if (!venceu && arquivo) {
        // O campo pdf é PROTEGIDO (migração 0058). Arquivo protegido de coleção
        // BASE não tem token de arquivo (newFileToken só existe em AUTH), então
        // os bytes são escritos na PRÓPRIA resposta por esta rota: o storage do
        // PocketBase responde com o Content-Type gravado (application/pdf) e
        // Content-Disposition inline, com suporte a Range.
        var fsys = null
        try {
          fsys = $app.newFilesystem()
          var chave = rec.baseFilesPath() + '/' + arquivo
          if (!fsys.exists(chave)) {
            fsys.close()
            fsys = null
            return paginaErro(false)
          }
          fsys.serve(e.response, e.request, chave, arquivo)
          return
        } catch (errServir) {
          $app
            .logger()
            .error(
              'pedido_exame_link: falha ao servir o PDF do pedido ' + String(rec.id),
              'error',
              String(errServir),
            )
          if (!e.written()) return paginaErro(false)
          return
        } finally {
          if (fsys) {
            try {
              fsys.close()
            } catch (errFechar) {
              // storage já fechado
            }
          }
        }
      }

      if (venceu) return paginaErro(false) // venceu — mesma página, sem detalhes
    }
  }

  // Código inválido/inexistente (ou pedido sem PDF): conta como tentativa
  // errada deste IP.
  deIp.erros.push(agora)
  if (deIp.erros.length >= 10) {
    deIp.bloqueadoAte = agora + 15 * 60 * 1000
    deIp.erros = []
  }
  return paginaErro(false)
})

// eslint-disable-next-line
routerAdd(
  'POST',
  '/backend/v1/pedidos-exame/{id}/link',
  function (e) {
    var id = String(e.request.pathValue('id') || '')
    var rec
    try {
      rec = $app.findRecordById('pedidos_exame', id)
    } catch (err) {
      throw new NotFoundError('Pedido de exame não encontrado.')
    }

    // código: SEMPRE mantém o código atual (ou gera na primeira vez).
    // CORREÇÃO (10/12/2026): a validade é RENOVADA para agora + 90 dias a cada
    // chamada, e o envio é contado. Antes o prazo só era preenchido na criação:
    // reenviar um pedido perto do vencimento entregava um link que vencia no
    // mesmo dia, e o contador de envios nunca subia.
    var codigo = String(rec.get('codigo_link') || '').trim()
    if (!codigo) {
      codigo = $security.randomString(28)
      rec.set('codigo_link', codigo)
    }

    var d = new Date()
    d.setDate(d.getDate() + 90)
    var expira = d.toISOString().replace('T', ' ')
    rec.set('link_expira_em', new DateTime(expira))
    rec.set('enviado_em', new DateTime(new Date().toISOString().replace('T', ' ')))
    rec.set('envios', (Number(rec.get('envios')) || 0) + 1)
    rec.set('status', 'enviado')

    $app.save(rec)

    return e.json(200, {
      codigo: codigo,
      caminho: '/p/' + codigo,
      expira_em: expira,
      envios: Number(rec.get('envios')) || 0,
      enviado_em: String(rec.get('enviado_em') || ''),
    })
  },
  $apis.requireAuth(),
)

// Criação do pedido: preenche codigo_link e link_expira_em (= +90 dias) no
// servidor. O registro gravado volta para o cliente com os valores, então o
// PDF do pedido pode incluir o link no rodapé.
// eslint-disable-next-line
onRecordCreateRequest(function (e) {
  try {
    if (!String(e.record.get('codigo_link') || '').trim()) {
      e.record.set('codigo_link', $security.randomString(28))
    }
    if (!String(e.record.get('link_expira_em') || '').trim()) {
      var d = new Date()
      d.setDate(d.getDate() + 90)
      e.record.set('link_expira_em', new DateTime(d.toISOString().replace('T', ' ')))
    }
  } catch (errLink) {
    // nunca derruba a gravação do pedido por falha no link: o POST de link
    // acima preenche depois, sob demanda
    console.log('pedido_exame_link: falha ao preencher link na criação: ' + errLink)
  }
  e.next()
}, 'pedidos_exame')
