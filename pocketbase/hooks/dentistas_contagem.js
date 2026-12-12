// Contagem de DENTISTAS ATIVOS — a régua do multi-dentista, do lado do servidor.
//
// A inteligência do dentista único conta só dentistas com o interruptor ATIVO:
//   0 ou 1 ativo  → o app se comporta como SEMPRE (dentista único; nenhuma
//                   tela mostra ou pede dentista);
//   2 ou mais     → os pontos de seleção/filtro aparecem.
//
// Por que também existe no servidor: a lista de `users` é visível para
// qualquer logado, mas uma regra futura poderia restringi-la — e a régua não
// pode depender disso. A leitura é anônima quanto a dados: devolve UM NÚMERO,
// nunca CPF, CRO ou nome (LGPD).
//
// JSVM do PocketBase: nada top-level é compartilhado entre callbacks (sem
// event loop, sem closures entre rotas) — a régua está repetida inline aqui
// porque é UMA só rota.
routerAdd(
  'GET',
  '/backend/v1/dentistas/contagem',
  (e) => {
    const app = $app
    // Mesma definição do frontend: dentista = usuário com eh_dentista e não
    // inativo; ativo = dentista_ativo != false (vazio conta como ativo, para
    // os registros antigos — a dentista Mari — não sumirem da régua).
    let ativos = 1
    try {
      const lista = app.findRecordsByFilter(
        'users',
        'eh_dentista = true && inativo != true && dentista_ativo != false',
        'created',
        0,
        0,
      )
      ativos = lista ? lista.length : 0
    } catch (_) {
      // Coleção/campo ainda sem a coluna (banco velho): fica 1 — o
      // comportamento de dentista único, que é o do app hoje.
      ativos = 1
    }
    return e.json(200, { ok: true, ativos: ativos })
  },
  $apis.requireAuth(),
)
