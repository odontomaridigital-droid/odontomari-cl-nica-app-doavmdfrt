// Mantém o log de auditoria enxuto: apaga registros com mais de 6 meses.
//
// POR QUÊ: a clínica registrou receio do log crescer sem limite. A coleção
// logs_auditoria é append-only (sem update/delete para usuários), então o único
// jeito de limitar o tamanho é um job no backend.
//
// COMO: cron 1x por dia, de madrugada (03:10, horário de pouco movimento),
// apagando registros com created anterior a hoje menos 183 dias (~6 meses).
// Roda em lotes de 500 para não travar o PocketBase num único delete gigante,
// repetindo até não sobrar nada vencido. Logs recentes nunca são tocados.
//
// Nada muda na tela Logs (src/pages/Logs.tsx) nem nas regras de acesso da
// coleção — isto é só manutenção em silêncio, visível nos logs do backend.

cronAdd('limpa_logs_auditoria', '10 3 * * *', () => {
  const LOTE = 500
  const DIAS = 183 // ~6 meses

  const corte = new DateTime()
  corte.addDate(0, 0, -DIAS)

  let apagados = 0
  let rodadas = 0

  while (rodadas < 200) {
    const antigos = $app.findRecordsByFilter(
      'logs_auditoria',
      'created < {:corte}',
      '-created',
      LOTE,
      0,
      { corte: corte.string() },
    )
    if (antigos.length === 0) break

    for (const registro of antigos) {
      try {
        $app.delete(registro)
        apagados++
      } catch (err) {
        console.log('limpa_logs_auditoria: falha ao apagar ' + registro.id + ': ' + err)
      }
    }

    rodadas++
    if (antigos.length < LOTE) break
  }

  if (apagados > 0) {
    console.log(
      'limpa_logs_auditoria: apagados ' + apagados + ' logs com created < ' + corte.string(),
    )
  } else {
    console.log('limpa_logs_auditoria: nada a apagar (created >= ' + corte.string() + ')')
  }
})
