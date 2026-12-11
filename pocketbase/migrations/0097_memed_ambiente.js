// 0097 — MEMED, ETAPA 1b: ambiente da plataforma de prescrição.
//
// Aditiva e só aditiva (regra de ouro): cria UM campo opcional em
// `configuracoes`, não renomeia, não muda tipo, não apaga nada, não toca em
// dados. `configuracoes` é chave/valor: a linha só nasce quando o dono escolher
// o ambiente na tela — até lá a integração lê o padrão do código
// (src/lib/memed/config.ts → DEFAULT_MEMED_AMBIENTE = 'homologacao').
//
// Por que SELECT e não texto livre: são dois valores possíveis e um erro de
// digitação ("Homologação", "produçao") faria o backend cair num ambiente que
// não existe — o pior lugar para descobrir isso é na hora de prescrever.
// `maxSelect: 1`; vazio = usar o padrão. A Memed exige URL DE PRODUÇÃO por
// HTTPS e os dois ambientes são https, então nenhuma regra extra de domínio.
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('configuracoes')
    if (!col.fields.getByName('memed_ambiente')) {
      col.fields.add(
        new SelectField({
          name: 'memed_ambiente',
          values: ['homologacao', 'producao'],
          maxSelect: 1,
        }),
      )
      app.save(col)
    }
  },
  (app) => {
    // DOWN: remove só o campo criado. Não apaga nenhuma linha de `configuracoes`
    // — os dados (chave/valor) continuam lá; só o campo deixa de existir.
    try {
      const col = app.findCollectionByNameOrId('configuracoes')
      if (col.fields.getByName('memed_ambiente')) {
        col.fields.removeByName('memed_ambiente')
        app.save(col)
      }
    } catch (_) {}
  },
)
