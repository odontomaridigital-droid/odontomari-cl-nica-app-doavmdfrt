// 0077 — ETAPA 0 da receita eletrônica: campos de assinatura e do PDF gravado.
//
// O QUE ESTA ETAPA É: a base de dados e o PDF guardado. NADA de Memed, nada de
// Bird ID, nada de PAdES, nada de SNCR — a integração (Etapa 1) só entra quando
// o dono tiver o par de chaves. Por isso todos os campos de assinatura nascem
// VAZIOS e TODOS OPCIONAIS: receita antiga continua válida, e o sistema mostra
// "ainda não assinada" sem inventar estado.
//
// POR QUE OS CAMPOS EXISTEM AGORA: sem eles, quando a integração chegar, o dado
// de quem assinou, com qual provedor, qual id e qual hash teria de ser criado
// com pressa — e a receita já emitida ficaria sem rastro de assinatura.
//
// `pdf_assinado` guarda o arquivo da receita. Hoje é o PDF gerado pelo próprio
// app; na Etapa 1 passa a ser o PDF devolvido pelo provedor de assinatura.
// O arquivo é PROTEGIDO (como foto de paciente e anexos, migração 0058): sem
// sessão autenticada ele não abre — é dado clínico do paciente (LGPD).
//
// Idempotente: campo que já existe não é tocado, então reaplicar não quebra.
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('receitas')
    const users = app.findCollectionByNameOrId('_pb_users_auth_')

    if (!col.fields.getByName('assinado')) {
      col.fields.add(new BoolField({ name: 'assinado' }))
    }
    // Quem assinou: 'memed' na Etapa 1. Vazio = receituário simples (impresso).
    if (!col.fields.getByName('assinatura_provider')) {
      col.fields.add(new TextField({ name: 'assinatura_provider', max: 60 }))
    }
    // pendente | assinando | assinado | erro — texto livre para não exigir
    // migração nova a cada estado que o provedor devolver.
    if (!col.fields.getByName('assinatura_status')) {
      col.fields.add(new TextField({ name: 'assinatura_status', max: 60 }))
    }
    // Identificador da assinatura no provedor (para conferir depois).
    if (!col.fields.getByName('assinatura_id')) {
      col.fields.add(new TextField({ name: 'assinatura_id', max: 200 }))
    }
    // Hash do documento assinado (integridade).
    if (!col.fields.getByName('assinatura_hash')) {
      col.fields.add(new TextField({ name: 'assinatura_hash', max: 200 }))
    }
    if (!col.fields.getByName('assinado_em')) {
      col.fields.add(new DateField({ name: 'assinado_em' }))
    }
    if (!col.fields.getByName('assinado_por')) {
      col.fields.add(
        new RelationField({
          name: 'assinado_por',
          collectionId: users.id,
          maxSelect: 1,
          cascadeDelete: false,
        }),
      )
    }
    // O PDF da receita, gravado junto do registro (antes ele era só baixado).
    if (!col.fields.getByName('pdf_assinado')) {
      const arquivo = new FileField({
        name: 'pdf_assinado',
        maxSelect: 1,
        maxSize: 10485760, // 10 MB — o PDF de uma receita tem poucas centenas de KB
        mimeTypes: ['application/pdf'],
      })
      // Protegido depois de criado: o JSVM não garante a opção no construtor.
      arquivo.protected = true
      col.fields.add(arquivo)
    }
    // Link que o paciente abre para ver/baixar a receita (Etapa 1).
    if (!col.fields.getByName('link_paciente')) {
      col.fields.add(new TextField({ name: 'link_paciente', max: 500 }))
    }
    // Último erro de assinatura, para a dentista ver o motivo sem abrir log.
    if (!col.fields.getByName('erro_assinatura')) {
      col.fields.add(new TextField({ name: 'erro_assinatura', max: 2000 }))
    }

    app.save(col)
  },
  (app) => {
    const col = app.findCollectionByNameOrId('receitas')
    for (const nome of [
      'assinado',
      'assinatura_provider',
      'assinatura_status',
      'assinatura_id',
      'assinatura_hash',
      'assinado_em',
      'assinado_por',
      'pdf_assinado',
      'link_paciente',
      'erro_assinatura',
    ]) {
      if (col.fields.getByName(nome)) col.fields.removeByName(nome)
    }
    app.save(col)
  },
)
