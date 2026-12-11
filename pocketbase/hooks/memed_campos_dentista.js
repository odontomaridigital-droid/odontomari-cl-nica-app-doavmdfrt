// CPF e data de nascimento da DENTISTA: visíveis só para ela mesma.
//
// O PROBLEMA: esses dois campos são dado pessoal (LGPD) e não servem para mais
// nada dentro do app além de preencher a receita. Se qualquer pessoa logada
// pudesse lê-los, a recepção veria o CPF da dentista — e a conta de leitura
// usada pelos bots também. O campo `hidden` do PocketBase, sozinho, resolve o
// lado ruim do problema (ninguém vê), mas cria outro: NEM A DONA DO CPF
// conseguiria ler o próprio dado para conferir o que está gravado.
//
// A SOLUÇÃO: os campos nascem `hidden` na migration 0096 (o servidor não os
// manda para ninguém) e este hook faz a ÚNICA exceção possível — o dono do
// registro. `onRecordEnrich` roda em toda serialização de registro (list, view,
// create, update, realtime), então não existe caminho lateral: quem não é o
// dono nunca recebe o valor, em rota nenhuma.
//
// QUEM CONTINUA VENDO TUDO: superusuário (o painel do Skip Cloud). Isso é
// intencional — é o mesmo nível de acesso que abre o banco direto, e o admin do
// produto precisa dele para suporte.
//
// ⚠ ESTE ARQUIVO É SÍNCRONO DE PROPÓSITO. O VM dos hooks (goja) não tem event
// loop: um handler `async` engole o erro e o código depois do `await e.next()`
// nunca roda (medido em 06/12/2026 neste mesmo projeto). Aqui: sem async, sem
// await, e `e.next()` por último.
onRecordEnrich((e) => {
  try {
    const info = e.requestInfo()
    const auth = info && info.auth ? info.auth : null
    const dono = !!(auth && e.record && auth.id === e.record.id)
    // Superusuário já recebe tudo (não é afetado por `hidden`); a condição
    // explícita serve para a leitura ficar óbvia para quem manter o arquivo.
    if (!dono) {
      // Sem dono não há nada a fazer: `hidden` já os esconde. O unhide é que
      // precisa ser explícito.
      e.next()
      return
    }
    e.record.unhide('dentista_cpf')
    e.record.unhide('dentista_data_nascimento')
  } catch (_) {
    // Falha ao ler o contexto da requisição NÃO pode abrir o campo: em caso
    // de dúvida, esconde (o estado padrão é escondido). Também não pode
    // derrubar a resposta — o hook roda em toda serialização de `users`.
  }
  e.next()
}, 'users')
