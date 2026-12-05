// 0058 — S3 do Plano de Correções Revisado: anexos e fotos de paciente passam a
// ser arquivos PROTEGIDOS: o PocketBase só serve o arquivo com um token de acesso
// de arquivo válido (gerado a partir da sessão autenticada). Quem tiver só o link,
// sem login, recebe erro — antes, qualquer link aberto mostrava o arquivo.
//
// Idempotente: se o campo já estiver protected, nada muda (reaplicável em qualquer
// cópia do projeto, inclusive em banco recém-restaurado).
//
// Escopo deliberado: pacientes.foto e anexos.arquivo (o RX e as fotos do prontuário
// vivem em anexos). users.avatar NÃO é dado de paciente e fica como está;
// prontuarios não tem campo de arquivo.
migrate(
  (app) => {
    const alvos = [
      { colecao: 'pacientes', campo: 'foto' },
      { colecao: 'anexos', campo: 'arquivo' },
    ]

    for (const alvo of alvos) {
      let col
      try {
        col = app.findCollectionByNameOrId(alvo.colecao)
      } catch (_) {
        // Coleção não existe nesta cópia do projeto — nada a fazer aqui.
        continue
      }
      const field = col.fields.getByName(alvo.campo)
      if (!field || field.type !== 'file') {
        // Campo ausente ou de outro tipo — não mexe (defensivo).
        continue
      }
      if (field.protected === true) {
        continue
      }
      field.protected = true
      app.save(col)
    }
  },
  (app) => {
    // Reverso: volta os campos para o estado anterior (não protegidos).
    const alvos = [
      { colecao: 'pacientes', campo: 'foto' },
      { colecao: 'anexos', campo: 'arquivo' },
    ]

    for (const alvo of alvos) {
      let col
      try {
        col = app.findCollectionByNameOrId(alvo.colecao)
      } catch (_) {
        continue
      }
      const field = col.fields.getByName(alvo.campo)
      if (!field || field.type !== 'file' || field.protected !== true) {
        continue
      }
      field.protected = false
      app.save(col)
    }
  },
)
