// 0059 — S2 (medida provisória) do Plano de Correções Revisado: SUSPENSÃO no
// servidor da exclusão de pacientes. Hoje a tela pede motivo e confirmação, mas
// pela API o servidor ainda aceita o pedido — e a exclusão destrutiva apagaria
// prontuário, anexos e histórico, contra a guarda legal de 20 anos
// (Lei 13.787/2018). Vale até o arquivamento definitivo ficar pronto (Fase 2).
//
// Mecânica: a regra delete da coleção passa a ser impossível de satisfazer
// (id = ''), então o PocketBase recusa QUALQUER delete — inclusive via API, de
// qualquer perfil. Idempotente: só troca a regra se ainda for a antiga.
migrate(
  (app) => {
    let col
    try {
      col = app.findCollectionByNameOrId('pacientes')
    } catch (_) {
      // Coleção não existe nesta cópia do projeto — nada a fazer aqui.
      return
    }

    const regraSuspensa = "id = ''"
    // Já está suspensa (migration reaplicada ou cópia nova) — nada a fazer.
    if (col.deleteRule === regraSuspensa) return

    col.deleteRule = regraSuspensa
    app.save(col)
  },
  (app) => {
    // Reverso: devolve a regra anterior (só admin não-leitura exclui).
    let col
    try {
      col = app.findCollectionByNameOrId('pacientes')
    } catch (_) {
      return
    }
    if (col.deleteRule !== "id = ''") return
    col.deleteRule =
      "(@request.auth.role != 'leitura') && (@request.auth.id != '' && @request.auth.role = 'admin')"
    app.save(col)
  },
)
