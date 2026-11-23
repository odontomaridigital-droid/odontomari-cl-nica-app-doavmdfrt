/// <reference path="../pb_data/types.d.ts" />

/**
 * 0028 — Registro de pagamento e controle do Receita Saúde.
 *
 * POR QUÊ (decisão do dono, 23/11/2026): a clínica atende como **dentista
 * pessoa física (CPF)**, e desde 1º/1/2025 o comprovante válido para o paciente
 * deduzir no imposto de renda é o **Receita Saúde** — recibo eletrônico emitido
 * no app da Receita Federal, um por pagamento. O app não pode emitir esse
 * documento (a Receita não recebe emissão por sistema próprio), mas pode
 * garantir que nenhum pagamento fique sem recibo e produzir o resumo anual.
 *
 * O QUE FAZ: dois campos em `contas_receber` (quando o pagamento aconteceu e se
 * o recibo dele foi emitido). Não cria coleção nova — o pagamento já é uma
 * linha do contas a receber, e duplicar isso criaria duas verdades.
 *
 * O QUE NÃO FAZ: não altera valor, vencimento nem status existentes. A conta
 * que já está "recebida" ganha `pago_em` a partir do `recebido_em` que ela tem.
 */
migrate(
  (app) => {
    const contas = app.findCollectionByNameOrId('contas_receber')

    // Data em que o dinheiro efetivamente entrou. Diferente de `vencimento`
    // (o combinado) e de `recebido_em` (que é carimbo de quando alguém marcou).
    if (!contas.fields.getByName('pago_em')) {
      contas.fields.add(new DateField({ name: 'pago_em' }))
    }

    // O Receita Saúde foi emitido para este pagamento?
    if (!contas.fields.getByName('recibo_emitido')) {
      contas.fields.add(new BoolField({ name: 'recibo_emitido' }))
    }
    // Quando foi emitido — obrigatório na prática quando recibo_emitido = true.
    if (!contas.fields.getByName('recibo_emitido_em')) {
      contas.fields.add(new DateField({ name: 'recibo_emitido_em' }))
    }
    // Número/identificador que a Receita devolve na emissão (opcional, para conferência).
    if (!contas.fields.getByName('recibo_numero')) {
      contas.fields.add(new TextField({ name: 'recibo_numero', max: 80 }))
    }
    // Quem marcou o recibo como emitido (rastreabilidade).
    if (!contas.fields.getByName('recibo_marcado_por')) {
      contas.fields.add(
        new RelationField({
          name: 'recibo_marcado_por',
          collectionId: '_pb_users_auth_',
          maxSelect: 1,
        }),
      )
    }
    // Pagamento isento de recibo (ex.: cortesia, valor zero) — evita pendência eterna.
    if (!contas.fields.getByName('sem_recibo')) {
      contas.fields.add(new BoolField({ name: 'sem_recibo' }))
    }
    if (!contas.fields.getByName('sem_recibo_motivo')) {
      contas.fields.add(new TextField({ name: 'sem_recibo_motivo', max: 200 }))
    }

    app.save(contas)

    // Índice para o checklist e para o resumo anual por período de pagamento.
    app
      .db()
      .newQuery('CREATE INDEX IF NOT EXISTS idx_contas_pago_em ON contas_receber (pago_em)')
      .execute()
    app
      .db()
      .newQuery('CREATE INDEX IF NOT EXISTS idx_contas_recibo ON contas_receber (recibo_emitido)')
      .execute()

    // Backfill honesto: conta já marcada como recebida ganha pago_em = recebido_em
    // (ou o vencimento, quando nem isso existe). Não inventa data nova.
    app
      .db()
      .newQuery(
        "UPDATE contas_receber SET pago_em = recebido_em WHERE status = 'recebido' AND (pago_em IS NULL OR pago_em = '' ) AND recebido_em IS NOT NULL AND recebido_em != ''",
      )
      .execute()
    app
      .db()
      .newQuery(
        "UPDATE contas_receber SET pago_em = vencimento WHERE status = 'recebido' AND (pago_em IS NULL OR pago_em = '')",
      )
      .execute()
  },
  (app) => {
    const contas = app.findCollectionByNameOrId('contas_receber')
    for (const f of [
      'pago_em',
      'recibo_emitido',
      'recibo_emitido_em',
      'recibo_numero',
      'recibo_marcado_por',
      'sem_recibo',
      'sem_recibo_motivo',
    ]) {
      if (contas.fields.getByName(f)) contas.fields.removeByName(f)
    }
    app.save(contas)
  },
)
