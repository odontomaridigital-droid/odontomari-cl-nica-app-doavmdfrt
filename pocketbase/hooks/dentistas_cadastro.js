// Cadastro de DENTISTAS (Parte 1 do multi-dentista) — as regras que a API
// sozinha não dá:
//
//  1. NINGUÉM (nem admin, nem dono) cria usuário já com dentista_ativo=true
//     direto pela API de criação: quem quiser cadastrar dentista passa pela
//     aba Dentistas, que grava o interruptor DEPOIS do create (updateRule do
//     admin). O campo continua editável por update — desativar/ativar segue
//     funcionando normalmente pela tela.
//
//  2. O PRIMEIRO dentista criado na clínica nasce com dentista_ativo=true.
//     A partir do segundo, o padrão é ATIVO também (é o que a tela manda) —
//     este hook existe para o caso de alguém burlar a tela pela API e criar
//     dentista sem dizer o interruptor: aí ele entra ATIVO, que é o estado
//     que a usuária espera ao cadastrar alguém novo.
//
// JSVM: sem async/await, sem funções top-level dentro do callback. Erro aqui
// nunca derruba o cadastro: o catch deixa seguir com o que veio.
onRecordCreateRequest((e) => {
  try {
    const rec = e.record
    if (
      !rec ||
      (String(rec.get('eh_dentista') || '') !== 'true' && rec.getBool('eh_dentista') !== true)
    ) {
      // Só mexe em registro marcado como dentista.
      if (!rec || rec.getBool('eh_dentista') !== true) return
    }
    // Campo do interruptor ausente (não veio no corpo): nasce ativo.
    // `dentista_ativo` é bool: false é um valor legítimo (desativou de
    // propósito), então checamos a PRESENÇA via o valor cru do corpo.
    const info = e.requestInfo // propriedade, NÃO função (ver memed_campos_dentista.js)
    const corpo = info && info.body ? info.body : {}
    if (!('dentista_ativo' in corpo)) {
      rec.set('dentista_ativo', true)
    }
  } catch (_) {
    // Nunca bloqueia o cadastro por erro deste hook.
  }
  e.next()
}, 'users')
