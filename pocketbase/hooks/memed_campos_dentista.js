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
// QUEM TAMBÉM VÊ: superusuário (painel do Skip Cloud). É intencional — é o
// mesmo nível de acesso que abre o banco direto, e o suporte do produto precisa
// dele.
//
// ⚠ DOIS ERROS QUE ESTE ARQUIVO JÁ EVITA (não repetir):
//
//  1. `e.requestInfo` NESTE EVENTO É PROPRIEDADE, NÃO FUNÇÃO. O tipo é
//     `RecordEnrichEvent { app, requestInfo?: RequestInfo }` (types.d.ts do
//     PocketBase v0.23). Chamar `e.requestInfo()` estoura TypeError, o catch
//     engole e o CPF some até para a dona — a tela mostraria "não visível" e
//     ninguém desconfiaria do hook. Também pode ser `undefined` (serialização
//     sem requisição, ex.: realtime interno), e aí a resposta certa é esconder.
//
//  2. O VM dos hooks (goja) NÃO tem event loop: handler `async` engole o erro e
//     código depois do `await e.next()` nunca roda (medido em 06/12/2026 neste
//     projeto). Aqui: sem async, sem await, `e.next()` por último.
onRecordEnrich((e) => {
  try {
    const info = e.requestInfo // ← propriedade, NÃO e.requestInfo()
    const auth = info && info.auth ? info.auth : null
    const ehDono = !!(auth && e.record && auth.id === e.record.id)
    if (ehDono) {
      e.record.unhide('dentista_cpf')
      e.record.unhide('dentista_data_nascimento')
    }
    // Não sendo dono, nada a fazer: `hidden` já os esconde. O state padrão é
    // o seguro, então qualquer falha acima também esconde.
  } catch (_) {
    // Nunca derruba a resposta: este hook roda em toda leitura de `users`, e
    // um erro aqui deixaria a clínica sem lista de usuários. Em dúvida,
    // esconde — que é o padrão quando `unhide` não é chamado.
  }
  e.next()
}, 'users')
