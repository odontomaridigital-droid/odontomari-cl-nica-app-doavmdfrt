// Config de integração Memed — o ÚNICO lugar que conhece as variáveis.
//
// O QUE ESTE HOOK FAZ: expõe GET /backend/v1/memed/config (autenticado) com as
// URLs por ambiente e a flag `memedConfigurado`. NUNCA devolve
// MEMED_SECRET_KEY nem MEMED_API_KEY: quem precisa delas é OUTRO código de
// backend (rodada de prescrição), que as lê direto via $os.getenv.
//
// FALLBACK OBRIGATÓRIO (nenhuma das 4 env existe hoje no servidor): as URLs de
// homologação são as públicas da documentação da Memed
// (doc.memed.com.br/docs/backend/configuracoes — "URLs de homologação");
// memedConfigurado=false até as 4 variáveis serem definidas no Skip Cloud.
//
// COMPATIBILIDADE COM O JSVM (goja) — padrão do projeto (pedido_exame_link.js):
//   - handlers SÍNCRONOS, sem async/await;
//   - estado do cache em globalThis (sobrevive à serialização);
//   - nada de import/export no topo.
//
// A URL da env é usada INTEIRA — nunca se monta caminho por pedaços aqui.

// eslint-disable-next-line
routerAdd(
  'GET',
  '/backend/v1/memed/config',
  function (e) {
    var CHAVE_CACHE = 'odontomariMemedConfig'
    var TTL_MS = 60000 // 1 min: trocar env no servidor reflete sem reinício longo

    var agora = new Date().getTime()
    var cache = globalThis[CHAVE_CACHE]
    if (!cache || agora - cache.lidoEm > TTL_MS) {
      var apiKey = String($os.getenv('MEMED_API_KEY') || '').trim()
      var secretKey = String($os.getenv('MEMED_SECRET_KEY') || '').trim()
      var apiUrl = String($os.getenv('MEMED_API_URL') || '').trim()
      var scriptUrl = String($os.getenv('MEMED_SCRIPT_URL') || '').trim()

      // Fallbacks de HOMOLOGAÇÃO (públicos, doc.memed.com.br). NUNCA default de
      // produção no código: produção só quando a env existir.
      var API_HOMOLOGACAO = 'https://integrations.api.memed.com.br/v1'
      var SCRIPT_HOMOLOGACAO =
        'https://integrations.memed.com.br/modulos/plataforma.sinapse-prescricao/build/sinapse-prescricao.min.js'

      if (!apiUrl) apiUrl = API_HOMOLOGACAO
      if (!scriptUrl) scriptUrl = SCRIPT_HOMOLOGACAO

      var configurado = !!(apiKey && secretKey && apiUrl && scriptUrl)

      cache = {
        lidoEm: agora,
        valor: {
          memedConfigurado: configurado,
          // ambiente: até existir escolha explícita (campo memed_ambiente em
          // `configuracoes`, migration 0097), o padrão é homologação.
          ambiente: 'homologacao',
          api_url: apiUrl,
          script_url: scriptUrl,
        },
      }
      globalThis[CHAVE_CACHE] = cache
    }

    return e.json(200, cache.valor)
  },
  $apis.requireAuth(),
)
