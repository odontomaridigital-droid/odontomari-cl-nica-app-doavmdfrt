// Correções de interpretação da IA de ditado — helper compartilhado.
//
// A dentista cadastra pares "o que eu disse → o que deveria ser entendido"
// na coleção `correcoes_ia` (tela Configurações → Correções da IA).
// Este helper busca as correções ativas (as 50 mais recentes, ver
// LIMITE_CORRECOES_PROMPT em src/services/correcoesIA.ts) e monta o bloco
// que os hooks de IA injetam nas instruções do prompt.
//
// Atenção: os arquivos de pb_hooks rodam no mesmo escopo da JSVM, então esta
// função fica visível para os outros hooks (prontuario_estruturar.js e
// texto_organizar.js). Em caso de erro na busca, devolve '' — a IA continua
// funcionando sem as correções, nunca bloqueia o ditado.

function correcoesIaParaPrompt() {
  var limite = 50
  var registros = []
  try {
    registros = $app.findRecordsByFilter('correcoes_ia', 'ativo = true', '-created', limite, 0)
  } catch (_) {
    return ''
  }
  if (!registros || registros.length === 0) return ''

  var linhas = []
  for (var i = 0; i < registros.length; i++) {
    var dito = (registros[i].getString('texto_dito') || '').trim()
    var correto = (registros[i].getString('entendimento_correto') || '').trim()
    if (!dito || !correto) continue
    linhas.push('- Quando ouvir "' + dito + '", entenda "' + correto + '".')
  }
  if (linhas.length === 0) return ''

  return (
    '\n\nCORREÇÕES REGISTRADAS PELA DENTISTA (regras da clínica, valem mais do que o seu ' +
    'conhecimento geral — aplique sempre que aparecer no ditado):\n' +
    linhas.join('\n')
  )
}
