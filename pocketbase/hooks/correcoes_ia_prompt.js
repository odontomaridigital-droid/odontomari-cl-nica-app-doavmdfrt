// Correções de interpretação da IA de ditado — NOTA DE ARQUITETURA.
//
// Este arquivo NÃO declara mais nenhuma função, de propósito.
//
// HISTÓRICO DO BUG (09/12/2026): a dentista cadastra pares "o que eu disse →
// o que deveria ser entendido" na coleção `correcoes_ia` (tela Configurações →
// Correções da IA). Havia aqui uma função `correcoesIaParaPrompt()` que os
// hooks `texto_organizar.js` e `prontuario_estruturar.js` chamavam. Ela
// compilava sem erro e quebrava em produção, em TODOS os campos:
//
//   ReferenceError: correcoesIaParaPrompt is not defined
//
// O motivo: a JSVM (goja) do PocketBase executa o callback de cada hook num VM
// separado do que faz o registro. Declarações de topo (função, const, let,
// var) — neste arquivo ou em qualquer outro de `pocketbase/hooks/` — NÃO
// existem dentro do callback em tempo de execução. O deploy só valida a
// sintaxe, então passa; a rota estoura na primeira chamada.
//
// REGRA (vale para todo hook deste projeto): a lógica de busca das correções
// vive INLINE dentro de cada callback que precisa dela, em try/catch, e é
// opcional — sem as correções (ou com erro na busca) a IA organiza o texto só
// com o conhecimento geral, nunca derrubando o ditado. Ver:
//   - pocketbase/hooks/texto_organizar.js
//   - pocketbase/hooks/prontuario_estruturar.js
//
// Mesmo padrão já usado em auditoria_financeiro.js e c3_c4_agenda.js, que
// montam o handler como texto com os helpers inline pelo mesmo motivo.
//
// Guarda que NÃO resolve e é recusada no deploy: `typeof helper === 'function'`
// — nesse VM o topo do arquivo é sempre "undefined", então o guard pula o
// código em silêncio.
