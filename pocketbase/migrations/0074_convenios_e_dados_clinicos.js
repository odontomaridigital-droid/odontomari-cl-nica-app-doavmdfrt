/* Convênio e dados clínicos — Módulo 3 do documento de auditoria (Pacientes).
   - Nova coleção "convenios" (nome, ativo) com os convênios principais pré-cadastrados.
   - Campos novos de convênio/dados clínicos na coleção "pacientes".
   Idempotente; backfill de campo novo em registros existentes = no-op (campos novos). */
migrate(
  (app) => {
    // ---------- 1. Coleção convenios ----------
    let convenios
    try {
      convenios = app.findCollectionByNameOrId('convenios')
    } catch (e) {
      convenios = new Collection({
        name: 'convenios',
        type: 'base',
        listRule: '@request.auth.id != ""',
        viewRule: '@request.auth.id != ""',
        createRule: '@request.auth.id != ""',
        updateRule: '@request.auth.id != ""',
        deleteRule: null,
      })
      convenios.fields.add(new TextField({ name: 'nome', required: true, max: 120 }))
      convenios.fields.add(new BoolField({ name: 'ativo', required: false }))
      app.save(convenios)
    }

    // ---------- 2. Pré-cadastro dos convênios principais (ignora existentes) ----------
    const principais = [
      'Particular',
      'Unimed',
      'Amil',
      'SulAmérica',
      'Bradesco Dental',
      'OdontoPrev',
      'Odonto Empresas',
      'MetLife',
      'Porto Seguro',
      'Itaú',
      'Bradesco Saúde',
      'Hapvida',
      'Nippon',
      'Golden Cross',
      'CaberGS',
    ]
    const nomeLower = (s) =>
      String(s || '')
        .trim()
        .toLowerCase()
    const jaCadastrados = new Set(
      app.findRecordsByFilter('convenios', '', '', 0, 0).map((r) => nomeLower(r.getString('nome'))),
    )
    for (const nome of principais) {
      if (jaCadastrados.has(nomeLower(nome))) continue
      const rec = new Record(convenios)
      rec.set('nome', nome)
      rec.set('ativo', true)
      app.save(rec)
    }

    // ---------- 3. Campos novos em pacientes ----------
    const pacientes = app.findCollectionByNameOrId('pacientes')
    // convenio = relação com a coleção convenios (não select, não texto solto)
    if (!pacientes.fields.getByName('convenio')) {
      pacientes.fields.add(
        new RelationField({
          name: 'convenio',
          required: false,
          maxSelect: 1,
          collectionId: convenios.id,
          cascadeDelete: false,
        }),
      )
    }
    const campos = [
      { name: 'convenio_carteirinha', type: 'text' },
      { name: 'convenio_titular', type: 'text' },
      { name: 'convenio_ans', type: 'text' },
      { name: 'convenio_contrato', type: 'text' },
    ]
    for (const c of campos) {
      if (!pacientes.fields.getByName(c.name)) {
        pacientes.fields.add(new TextField({ name: c.name, required: false, max: 200 }))
      }
    }
    if (!pacientes.fields.getByName('tem_convenio')) {
      pacientes.fields.add(new BoolField({ name: 'tem_convenio', required: false }))
    }
    if (!pacientes.fields.getByName('menor_idade')) {
      pacientes.fields.add(new BoolField({ name: 'menor_idade', required: false }))
    }
    if (!pacientes.fields.getByName('responsavel_nome')) {
      pacientes.fields.add(new TextField({ name: 'responsavel_nome', required: false, max: 200 }))
    }
    if (!pacientes.fields.getByName('responsavel_cpf')) {
      pacientes.fields.add(new TextField({ name: 'responsavel_cpf', required: false, max: 20 }))
    }
    if (!pacientes.fields.getByName('responsavel_telefone')) {
      pacientes.fields.add(
        new TextField({ name: 'responsavel_telefone', required: false, max: 30 }),
      )
    }
    if (!pacientes.fields.getByName('responsavel_parentesco')) {
      pai = new SelectField({
        name: 'responsavel_parentesco',
        required: false,
        maxSelect: 1,
        values: ['Pai', 'Mãe', 'Avô/Avó', 'Tutor legal', 'Outro'],
      })
      pacientes.fields.add(pai)
    }
    if (!pacientes.fields.getByName('rg')) {
      pacientes.fields.add(new TextField({ name: 'rg', required: false, max: 40 }))
    }
    if (!pacientes.fields.getByName('cartao_sus')) {
      pacientes.fields.add(new TextField({ name: 'cartao_sus', required: false, max: 30 }))
    }
    if (!pacientes.fields.getByName('estado_civil')) {
      pacientes.fields.add(new TextField({ name: 'estado_civil', required: false, max: 40 }))
    }
    if (!pacientes.fields.getByName('nacionalidade')) {
      pacientes.fields.add(new TextField({ name: 'nacionalidade', required: false, max: 60 }))
    }
    if (!pacientes.fields.getByName('profissao')) {
      pacientes.fields.add(new TextField({ name: 'profissao', required: false, max: 120 }))
    }
    if (!pacientes.fields.getByName('empresa')) {
      pacientes.fields.add(new TextField({ name: 'empresa', required: false, max: 120 }))
    }
    if (!pacientes.fields.getByName('nome_pai')) {
      pacientes.fields.add(new TextField({ name: 'nome_pai', required: false, max: 200 }))
    }
    if (!pacientes.fields.getByName('nome_mae')) {
      pacientes.fields.add(new TextField({ name: 'nome_mae', required: false, max: 200 }))
    }
    if (!pacientes.fields.getByName('telefone_fixo')) {
      pacientes.fields.add(new TextField({ name: 'telefone_fixo', required: false, max: 30 }))
    }
    if (!pacientes.fields.getByName('contato_emergencia')) {
      pacientes.fields.add(new TextField({ name: 'contato_emergencia', required: false, max: 200 }))
    }
    if (!pacientes.fields.getByName('indicado_por_paciente')) {
      pacientes.fields.add(
        new RelationField({
          name: 'indicado_por_paciente',
          required: false,
          maxSelect: 1,
          collectionId: pacientes.id,
          cascadeDelete: false,
        }),
      )
    }
    // Recibo: quem paga for diferente do paciente
    if (!pacientes.fields.getByName('recibo_outro_pagador')) {
      pacientes.fields.add(new BoolField({ name: 'recibo_outro_pagador', required: false }))
    }
    if (!pacientes.fields.getByName('recibo_pagador_nome')) {
      pacientes.fields.add(
        new TextField({ name: 'recibo_pagador_nome', required: false, max: 200 }),
      )
    }
    if (!pacientes.fields.getByName('recibo_pagador_cpf')) {
      pacientes.fields.add(new TextField({ name: 'recibo_pagador_cpf', required: false, max: 20 }))
    }
    if (!pacientes.fields.getByName('recibo_parentesco')) {
      pacientes.fields.add(new TextField({ name: 'recibo_parentesco', required: false, max: 60 }))
    }
    app.save(pacientes)
  },
  (app) => {
    // Volta ao estado anterior: remove campos de pacientes; coleção convenios permanece
    // (dados de convênio já usados por pacientes não são apagados pelo rollback).
    const pacientes = app.findCollectionByNameOrId('pacientes')
    const remover = [
      'convenio',
      'convenio_carteirinha',
      'convenio_titular',
      'convenio_ans',
      'convenio_contrato',
      'tem_convenio',
      'menor_idade',
      'responsavel_nome',
      'responsavel_cpf',
      'responsavel_telefone',
      'responsavel_parentesco',
      'rg',
      'cartao_sus',
      'estado_civil',
      'nacionalidade',
      'profissao',
      'empresa',
      'nome_pai',
      'nome_mae',
      'telefone_fixo',
      'contato_emergencia',
      'indicado_por_paciente',
      'recibo_outro_pagador',
      'recibo_pagador_nome',
      'recibo_pagador_cpf',
      'recibo_parentesco',
    ]
    for (const nome of remover) {
      if (pacientes.fields.getByName(nome)) pacientes.fields.removeByName(nome)
    }
    app.save(pacientes)
  },
)
