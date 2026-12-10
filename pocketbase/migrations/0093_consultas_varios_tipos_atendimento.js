// 0093 — Agenda: um agendamento pode ter MAIS DE UM tipo de atendimento.
//
// PEDIDO DO DONO (10/12/2026): um agendamento precisa aceitar mais de um tipo.
// Antes, `consultas.tipo_atendimento` era relation maxSelect=1.
//
// O QUE FAZ: sobe o MESMO campo (mesmo nome, mesmo id) de single para multiple
// (maxSelect 10). Não cria campo novo e não renomeia — telas, filtros, exports
// e a importação continuam encontrando `consultas.tipo_atendimento`.
//
// DADO ANTIGO — NÃO É MIGRADO À MÃO, E NÃO PRECISA: ao mudar um campo de single
// para multiple o próprio PocketBase converte o valor já gravado (escalar
// "abc" vira ["abc"]) enquanto sincroniza a tabela — ver
// core/collection_record_table_sync.go, normalizeSingleVsMultipleFieldChanges
// ("single -> multiple (convert to array)": vazio vira '[]', JSON que já é
// array fica como está, qualquer outro vira json_array(valor)). As ~3.900
// consultas existentes passam a ter lista de UM item, sem UPDATE nosso.
//
// LEITURA DEFENSIVA NO APP: src/lib/tiposConsulta.ts aceita string OU lista,
// então consulta que chegue no formato antigo continua mostrando o nome.
//
// DOWN: volta para single. O PocketBase mantém o ÚLTIMO item da lista (mesmo
// trecho citado acima: "multiple -> single (keep only the last element)").
migrate(
  (app) => {
    const consultas = app.findCollectionByNameOrId('consultas')
    const campo = consultas.fields.getByName('tipo_atendimento')
    if (!campo) {
      throw new Error('consultas.tipo_atendimento não existe — migração 0093 abortada')
    }
    campo.maxSelect = 10
    campo.minSelect = 0
    // Continua obrigatório: todo agendamento tem pelo menos um tipo.
    campo.required = true
    app.save(consultas)
  },
  (app) => {
    const consultas = app.findCollectionByNameOrId('consultas')
    const campo = consultas.fields.getByName('tipo_atendimento')
    if (!campo) return
    campo.maxSelect = 1
    campo.required = true
    app.save(consultas)
  },
)
