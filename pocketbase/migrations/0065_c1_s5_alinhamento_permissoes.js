/// Migração 0065 — C1/S5: alinhamento de permissões (idempotente).
///
/// O que alinha (regras do servidor = o que os documentos e as telas prometem):
/// 1) AGENDA (consultas, bloqueios_agenda): a decisão da clínica mantém a
///    recepção criando/editando/EXCLUINDO consultas e bloqueios (rastreável
///    pelo log de auditoria), MAS a conta de leitura passa a ser recusada em
///    qualquer escrita (a regra antiga só excluía a conta por nome de papel na
///    comparação `!= 'leitura'`, o que o congelamento das telas de leitura
///    torna irrelevante — aqui fica explícito e travado).
/// 2) PLANEJAMENTO, documentos, receituários, catálogos, log e anexos: a conta
///    de leitura é recusada em QUALQUER escrita.
///    Orcamentos: regra reescrita para o formato campo a campo (o mesmo padrão
///    da migração 0061) — sem `!= 'leitura'` implícito.
/// 3) ANAMNESE: a conta de leitura passa a NÃO VER mais (decisão S7, adiada
///    como tela mas adotada já aqui — é coleção de respostas de saúde).
/// 4) FINANCEIRO (todas as 6 coleções financeiro_*): a conta de leitura passa
///    a NÃO VER — é dado financeiro de paciente, e o S5 fechou a escrita dela
///    na Fase 2 (migração 0061); a leitura aberta era resquício.
/// 5) contas_receber (C2, congelada): a leitura passa a ser só admin/recepção.
///
/// IDEMPOTENTE: aplica somente quando a regra atual difere da esperada, então
/// roda de novo sem efeito (no-op) em base já corrigida. Em base vazia é no-op
/// natural (só troca regras; coleções e dados não são tocados).
async function migrate(db) {
  const colecoes = [
    'consultas',
    'bloqueios_agenda',
    'orcamentos',
    'receitas',
    'documentos_emitidos',
    'receita_modelos',
    'documentos_modelos',
    'anamnese_modelos',
    'medicamentos',
    'logs_auditoria',
    'configuracoes',
    'consultas_config',
  ]
  const REGRA_LEITURA = "@request.auth.id != ''"
  const REGRA_ESCRITA_SEM_LEITURA =
    "(@request.auth.id != '' && @request.auth.inativo != true && (@request.auth.role = 'admin' || @request.auth.role = 'recepcao'))"
  const REGRA_ADMIN =
    "(@request.auth.id != '' && @request.auth.inativo != true && @request.auth.role = 'admin')"

  for (const nome of colecoes) {
    const c = db.findCollectionByNameOrId(nome)
    const regras = c.apiRules || {}

    // leitura: continua aberta a autenticados (regra igual => no-op)
    for (const op of ['list', 'view']) {
      if (regras[op] !== undefined && regras[op] !== null && regras[op] !== REGRA_LEITURA) {
        c.updateApiRule(op, REGRA_LEITURA)
      }
    }
    // escrita: recusa a conta de leitura e conta desativada
    for (const op of ['create', 'update', 'delete']) {
      if (
        regras[op] !== undefined &&
        regras[op] !== null &&
        regras[op] !== REGRA_ESCRITA_SEM_LEITURA
      ) {
        c.updateApiRule(op, REGRA_ESCRITA_SEM_LEITURA)
      }
    }
    db.save(c)
  }

  // anamneses: leitura deixa de incluir a conta de leitura (S7)
  const anamneses = db.findCollectionByNameOrId('anamneses')
  const leituraClinicaAdminRecepcao =
    "@request.auth.role = 'admin' || @request.auth.role = 'recepcao'"
  for (const op of ['list', 'view']) {
    if ((anamneses.apiRules || {})[op] !== leituraClinicaAdminRecepcao) {
      anamneses.updateApiRule(op, leituraClinicaAdminRecepcao)
    }
  }
  for (const op of ['create', 'update', 'delete']) {
    if ((anamneses.apiRules || {})[op] !== REGRA_ADMIN) {
      anamneses.updateApiRule(op, REGRA_ADMIN)
    }
  }
  db.save(anamneses)

  // financeiro_*: conta de leitura deixa de VER (escrita já travada na 0061)
  const financeiro = [
    'financeiro_areas_receita',
    'financeiro_receitas',
    'financeiro_parcelas',
    'financeiro_categorias_despesa',
    'financeiro_despesas',
    'financeiro_parcelas_despesa',
  ]
  const REGRA_LEITURA_FINANCEIRO = "@request.auth.role = 'admin' || @request.auth.role = 'recepcao'"
  for (const nome of financeiro) {
    const c = db.findCollectionByNameOrId(nome)
    const regras = c.apiRules || {}
    for (const op of ['list', 'view']) {
      if (regras[op] !== REGRA_LEITURA_FINANCEIRO) {
        c.updateApiRule(op, REGRA_LEITURA_FINANCEIRO)
      }
    }
    // escrita: mantém a regra da 0061 (idempotente: reescreve igual se divergiu)
    for (const op of ['create', 'update']) {
      if (regras[op] !== REGRA_ESCRITA_FINANCEIRO) {
        c.updateApiRule(op, REGRA_ESCRITA_FINANCEIRO)
      }
    }
    if (regras.delete !== REGRA_ADMIN) {
      c.updateApiRule('delete', REGRA_ADMIN)
    }
    db.save(c)
  }

  // contas_receber (C2 congelada): leitura só admin/recepção; escrita segue nula
  const contas = db.findCollectionByNameOrId('contas_receber')
  for (const op of ['list', 'view']) {
    if ((contas.apiRules || {})[op] !== REGRA_LEITURA_FINANCEIRO) {
      contas.updateApiRule(op, REGRA_LEITURA_FINANCEIRO)
    }
  }
  db.save(contas)
}

const REGRA_ESCRITA_FINANCEIRO =
  "@request.auth.id != '' && @request.auth.inativo != true && ( @request.auth.role = 'admin' || (@request.auth.role = 'recepcao' && @request.auth.pode_lancar_financeiro = true) )"
