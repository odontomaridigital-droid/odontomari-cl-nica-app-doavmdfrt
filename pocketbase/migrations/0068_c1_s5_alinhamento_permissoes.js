// 0068 — C1/S5 (Fase 2 do Plano de Correções Revisado): ALINHAMENTO DE PERMISSÕES.
//
// Histórico: a migração 0065 foi escrita com `async function migrate(db)` —
// sombra da global `migrate` do JSVM — e NUNCA chegou a rodar: consta como
// aplicada, mas nenhuma regra foi gravada (no-op acidental). Foi convertida em
// no-op documentado e o conteúdo corrigido vive AQUI, na 0068, já no formato
// correto (`migrate((app) => ...)` + `app.findCollectionByNameOrId` + `app.save`,
// convenção da 0064) e com as regras no PADRÃO CAMPO A CAMPO da 0061.
//
// O que muda no servidor (o que os documentos e as telas prometem):
// 1) FINANCEIRO (6 coleções financeiro_*): leitura (list/view) passa a ser só
//    ADMIN e RECEPÇÃO — a conta de leitura deixa de VER (decisão registrada).
//    Escrita: mantém a regra da 0061 (admin sempre; recepção só com a flag
//    "Pode lançar no financeiro"); delete: só admin. Regras idempotentes:
//    se já estiverem certas (0061), reescrever é no-op.
// 2) ANAMNESES: leitura restrita a admin/recepção (respostas de saúde);
//    escrita só admin, no formato campo a campo (sem `role != 'leitura'`
//    implícito, respeitando contas desativadas).
// 3) ORÇAMENTOS (Planejamento de Tratamento) e BLOQUEIOS DE AGENDA: escrita
//    reescrita no formato campo a campo da 0061 — a conta de leitura fica
//    recusada em qualquer escrita e contas desativadas não escrevem. Papéis
//    preservados como estão hoje: recepção mantém criar/editar planejamentos
//    (como já era) e, por DECISÃO DA USUÁRIA, mantém criar/editar/EXCLUIR
//    consultas e bloqueios de agenda, com rastreabilidade pelo log de auditoria.
//    Exclusão de planejamento continua só do admin.
// 4) CONSULTAS: mesma reescrita de formato (recepção pode tudo na agenda,
//    inclusive excluir — decisão mantida; leitura e inativo recusados).
// 5) CONTAS_A_RECEBER (C2, congelada): leitura passa a só admin/recepção;
//    escrita continua null (congelada).
//
// IDEMPOTENTE: cada regra só é trocada se divergir da esperada; aplicar de
// novo em base já corrigida não faz nada e não quebra. Coleções ausentes são
// puladas (try/catch), então também não quebra em base parcial.
migrate(
  (app) => {
    // ---------- Regras esperadas (padrão campo a campo da 0061) ----------
    // Autenticado ativo (leitura de agenda etc. — inclui a conta de leitura).
    const leituraAutenticada = "@request.auth.id != ''"
    // Autenticado, ativo e NÃO conta de leitura (admin OU recepção).
    const escritaAdminRecepcao =
      "@request.auth.id != '' && @request.auth.inativo != true && ( @request.auth.role = 'admin' || @request.auth.role = 'recepcao' )"
    // Autenticado, ativo e admin.
    const escritaAdmin =
      "@request.auth.id != '' && @request.auth.inativo != true && @request.auth.role = 'admin'"
    // Leitura clínica: admin OU recepção (conta de leitura e visitante recusados).
    const leituraClinica =
      "@request.auth.id != '' && @request.auth.inativo != true && ( @request.auth.role = 'admin' || @request.auth.role = 'recepcao' )"
    // Escrita financeiro (0061): admin sempre; recepção com a flag ligada.
    const escritaFinanceiro =
      "@request.auth.id != '' && @request.auth.inativo != true && ( @request.auth.role = 'admin' || (@request.auth.role = 'recepcao' && @request.auth.pode_lancar_financeiro = true) )"

    function aplicar(nome, regras) {
      let col
      try {
        col = app.findCollectionByNameOrId(nome)
      } catch (_) {
        return
      }
      let mudou = false
      for (const op in regras) {
        if (col[op] !== regras[op]) {
          col[op] = regras[op]
          mudou = true
        }
      }
      if (mudou) {
        app.save(col)
      }
    }

    // ---------- 1) Financeiro_*: leitura só admin/recepção; escrita = 0061 ----------
    const financeiro = [
      'financeiro_areas_receita',
      'financeiro_receitas',
      'financeiro_parcelas',
      'financeiro_categorias_despesa',
      'financeiro_despesas',
      'financeiro_parcelas_despesa',
    ]
    for (const nome of financeiro) {
      aplicar(nome, {
        listRule: leituraClinica,
        viewRule: leituraClinica,
        createRule: escritaFinanceiro,
        updateRule: escritaFinanceiro,
        deleteRule: escritaAdmin,
      })
    }

    // ---------- 2) Anamneses: leitura só admin/recepção; escrita só admin ----------
    aplicar('anamneses', {
      listRule: leituraClinica,
      viewRule: leituraClinica,
      createRule: escritaAdmin,
      updateRule: escritaAdmin,
      deleteRule: escritaAdmin,
    })

    // ---------- 3) Planejamentos: formato campo a campo (delete só admin) ----------
    aplicar('orcamentos', {
      listRule: leituraAutenticada,
      viewRule: leituraAutenticada,
      createRule: escritaAdminRecepcao,
      updateRule: escritaAdminRecepcao,
      deleteRule: escritaAdmin,
    })

    // ---------- 4) Agenda: recepção mantém tudo, inclusive excluir ----------
    aplicar('consultas', {
      listRule: leituraAutenticada,
      viewRule: leituraAutenticada,
      createRule: escritaAdminRecepcao,
      updateRule: escritaAdminRecepcao,
      deleteRule: escritaAdminRecepcao,
    })
    aplicar('bloqueios_agenda', {
      listRule: leituraAutenticada,
      viewRule: leituraAutenticada,
      createRule: escritaAdminRecepcao,
      updateRule: escritaAdminRecepcao,
      deleteRule: escritaAdminRecepcao,
    })

    // ---------- 5) contas_receber (C2 congelada): leitura só admin/recepção ----------
    aplicar('contas_receber', {
      listRule: leituraClinica,
      viewRule: leituraClinica,
      createRule: null,
      updateRule: null,
      deleteRule: null,
    })
  },
  (app) => {
    // Reverso: devolve as regras anteriores a este alinhamento.
    const leituraAutenticada = "@request.auth.id != ''"
    const antigaEscritaSemLeitura = "(@request.auth.role != 'leitura') && (@request.auth.id != '')"
    const antigaEscritaAdminSemLeitura =
      "(@request.auth.role != 'leitura') && (@request.auth.id != '' && @request.auth.role = 'admin')"

    function aplicar(nome, regras) {
      let col
      try {
        col = app.findCollectionByNameOrId(nome)
      } catch (_) {
        return
      }
      let mudou = false
      for (const op in regras) {
        if (col[op] !== regras[op]) {
          col[op] = regras[op]
          mudou = true
        }
      }
      if (mudou) {
        app.save(col)
      }
    }

    const financeiro = [
      'financeiro_areas_receita',
      'financeiro_receitas',
      'financeiro_parcelas',
      'financeiro_categorias_despesa',
      'financeiro_despesas',
      'financeiro_parcelas_despesa',
    ]
    for (const nome of financeiro) {
      aplicar(nome, {
        listRule: leituraAutenticada,
        viewRule: leituraAutenticada,
        createRule: "@request.auth.id != ''",
        updateRule: "@request.auth.id != ''",
        deleteRule: "@request.auth.id != '' && @request.auth.role = 'admin'",
      })
    }

    aplicar('anamneses', {
      listRule: leituraAutenticada,
      viewRule: leituraAutenticada,
      createRule: antigaEscritaAdminSemLeitura,
      updateRule: antigaEscritaAdminSemLeitura,
      deleteRule: antigaEscritaAdminSemLeitura,
    })

    aplicar('orcamentos', {
      listRule: leituraAutenticada,
      viewRule: leituraAutenticada,
      createRule: antigaEscritaSemLeitura,
      updateRule: antigaEscritaSemLeitura,
      deleteRule: antigaEscritaAdminSemLeitura,
    })

    aplicar('consultas', {
      listRule: leituraAutenticada,
      viewRule: leituraAutenticada,
      createRule: antigaEscritaSemLeitura,
      updateRule: antigaEscritaSemLeitura,
      deleteRule: antigaEscritaSemLeitura,
    })
    aplicar('bloqueios_agenda', {
      listRule: leituraAutenticada,
      viewRule: leituraAutenticada,
      createRule: antigaEscritaSemLeitura,
      updateRule: antigaEscritaSemLeitura,
      deleteRule: antigaEscritaSemLeitura,
    })

    aplicar('contas_receber', {
      listRule: leituraAutenticada,
      viewRule: leituraAutenticada,
      createRule: null,
      updateRule: null,
      deleteRule: null,
    })
  },
)
