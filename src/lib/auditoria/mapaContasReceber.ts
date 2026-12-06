/**
 * Mapa das contas a receber (item C2 do Plano de Correções — Fase 2).
 *
 * RODADA DE MAPEAMENTO: leitura pura do código e do banco, sem alterar nada
 * que o app use. Este arquivo é material de análise para a rodada de
 * unificação — NÃO é um módulo da auditoria (não entra em MODULOS_AUDITORIA,
 * não é exportado como documento). O Plano de Correções Revisado traz a
 * seção "Mapa das contas a receber" com a versão em linguagem funcional.
 *
 * Os "dois sistemas" da C2:
 *  - SISTEMA ANTIGO: coleção `contas_receber` (service contasReceberService,
 *    em src/services/clinica.ts). Alimenta a tela Recibos e IR.
 *  - SISTEMA NOVO: coleções `financeiro_receitas` + `financeiro_parcelas`
 *    (service receitasService/parcelasService, em src/services/financeiro.ts).
 *    Alimenta o módulo Financeiro (Dashboard, Contas a Receber, Fluxo de
 *    Caixa) e a aba Financeiro do prontuário.
 */

export type SistemaContas = 'antigo' | 'novo' | 'nenhum'

export interface GeradorContas {
  /** Identificador curto do fluxo. */
  id: string
  /** Como aparece para a usuária. */
  nome: string
  /** Tela(s) onde o fluxo acontece. */
  tela: string
  sistema: SistemaContas
  /** Coleção(s) gravada(s) pelo fluxo. */
  colecoes: string[]
  /** Campos-chave escritos. */
  camposChave: string
  /** Como o fluxo gera a conta/parcelas. */
  comoGera: string
  /** O que acontece quando o dinheiro entra (baixa). */
  baixa: string
  /** Conversa com o outro sistema? */
  conversaComOutroSistema: string
  /** Destino proposto na unificação. */
  destinoUnificacao: string
}

export const GERADORES: GeradorContas[] = [
  {
    id: 'aceite-planejamento-antigo',
    nome: 'Aceite com pagamento ("Aceitar e gerar contas a receber")',
    tela: 'Planejamentos de Tratamento — diálogo de detalhe do planejamento',
    sistema: 'antigo',
    colecoes: ['contas_receber', 'orcamentos (condicao_pagamento, maquina, num_parcelas)'],
    camposChave:
      'paciente, orcamento, condicao, maquina, descricao, valor, valor_liquido, taxa_percentual, parcela, total_parcelas, vencimento, status (previsto/recebido/cancelado), recebido_em',
    comoGera:
      'No aceite, escolhe condição de pagamento (e máquina, se cartão) e número de parcelas; contasReceberService.gerarParaOrcamento cria um registro por parcela (cartão = um só, na data do repasse) apontando para o planejamento. Gerar de novo SUBSTITUI as contas anteriores (apaga as previstas do planejamento e cria outras) — dentro do sistema antigo não duplica.',
    baixa:
      'Fora desta tela: a baixa acontece na tela Recibos e IR ("Recebi"), que grava status=recebido e recebido_em (e pago_em, para o recibo). O Financeiro novo não vê nada disso.',
    conversaComOutroSistema:
      'NÃO conversa com o financeiro_*: nenhum registro é criado lá e nenhuma baixa é propagada.',
    destinoUnificacao:
      'Este é o caminho que DEVE virar o caminho único: aceite → gera parcelas direto no sistema oficial (financeiro_*), já com condição/máquina/taxa. O gerador de contas antigo é desativado no fim da migração.',
  },
  {
    id: 'gerar-recebimento-planejamento-novo',
    nome: 'Botão "Gerar recebimento" do Planejamento',
    tela: 'Planejamentos de Tratamento — rodapé do diálogo de detalhe (só com planejamento "aceito" e quem pode lançar)',
    sistema: 'novo',
    colecoes: ['financeiro_receitas', 'financeiro_parcelas'],
    camposChave:
      'financeiro_receitas: paciente, orcamento, area, descricao, valor_total, meio_pagamento, num_parcelas, observacoes, status; financeiro_parcelas: receita, numero, valor, vencimento, status (aberta/paga/atrasada), meio_pagamento, pago_em, pago_por',
    comoGera:
      'GerarReceitaPlanejamentoDialog sugere valor/descrição/área a partir dos itens do planejamento e chama receitasService.createComParcelas, que cria o recebimento e as parcelas (uma a uma, na ordem — risco C8 de queda no meio). Vínculo com o planejamento fica no campo orcamento da receita.',
    baixa:
      'Na aba Financeiro do prontuário ou em Financeiro > Contas a Receber: parcelasService.marcarPago grava status=paga, meio_pagamento, pago_em, pago_por; desmarcarPago volta para aberta.',
    conversaComOutroSistema:
      'NÃO conversa com contas_receber: se o aceite antigo já gerou as parcelas lá, as duas existem em paralelo — é a cobrança em dobro apontada pela C2.',
    destinoUnificacao:
      'Vira o MESMO fluxo do aceite (a geração nasce no aceite); o botão sobrevive só como "conferir/completar dados do recebimento do planejamento", impedido de criar parcelas quando elas já existem para o planejamento.',
  },
  {
    id: 'financeiro-novo-recebimento',
    nome: '"Novo Recebimento" do Financeiro (avulso)',
    tela: 'Financeiro > Contas a Receber (e Aba Financeiro do prontuário, sem vínculo de planejamento)',
    sistema: 'novo',
    colecoes: ['financeiro_receitas', 'financeiro_parcelas'],
    camposChave: 'idem gerador anterior; orcamento fica vazio no avulso',
    comoGera:
      'NovaReceitaDialog: paciente, área de receita, descrição, valor, meio de pagamento, número de parcelas e primeiro vencimento; divide em parcelas com vencimentos espaçados (a cada 30 dias — risco C5).',
    baixa: 'parcelasService.marcarPago / desmarcarPago (mesma baixa do gerador anterior).',
    conversaComOutroSistema:
      'Sem relação com contas_receber — recebimento avulso nunca aparece no IR.',
    destinoUnificacao: 'Permanece como está (é o sistema oficial escolhido).',
  },
  {
    id: 'baixa-financeiro-prontuario',
    nome: 'Baixas e edições na Aba Financeiro do prontuário',
    tela: 'Prontuário do paciente > aba Financeiro',
    sistema: 'novo',
    colecoes: ['financeiro_parcelas', 'financeiro_receitas (edição)'],
    camposChave: 'status, meio_pagamento, pago_em, pago_por; lançamento novo avulso',
    comoGera:
      'Permite lançar recebimento avulso do paciente e dar baixa/desfazer baixa das parcelas existentes (incluindo as vindas do planejamento, que abrem o planejamento ao clicar).',
    baixa: 'Mesma parcelasService.marcarPago/desmarcarPago.',
    conversaComOutroSistema: 'Não mexe em contas_receber.',
    destinoUnificacao:
      'Permanece; passa a ser também onde a baixa aparece no histórico do paciente.',
  },
  {
    id: 'recibos-ir',
    nome: 'Recibos e IR (baixa + emissão de Receita Saúde + Resumo do IR)',
    tela: 'Recibos e IR (menu principal)',
    sistema: 'antigo',
    colecoes: ['contas_receber (baixa e campos de recibo)'],
    camposChave:
      'status=recebido, recebido_em, pago_em, recibo_emitido, recibo_emitido_em, recibo_numero, recibo_marcado_por, sem_recibo, sem_recibo_motivo',
    comoGera:
      'Não gera conta: consome o que o aceite antigo gerou. "Recebi" registra a data do pagamento; "Já emiti" marca o Receita Saúde; "sem recibo" tira da pendência com motivo.',
    baixa:
      'marcarRecebido grava status=recebido + recebido_em + pago_em (a data que vai no Receita Saúde); desfazerRecebido volta para previsto. O Resumo do IR soma pago_em por paciente/mês/ano.',
    conversaComOutroSistema:
      'NÃO vê financeiro_*: pagamento dado como recebido no Financeiro não sai da lista de "Faltam emitir" e não entra no Resumo do IR — e vice-versa.',
    destinoUnificacao:
      'Continua existindo como TELA, mas passando a ler/gravar na estrutura unificada (financeiro_*): a pendência de emitir e o Resumo do IR passam a considerar as parcelas pagas do Financeiro, incluindo os campos de recibo (recibo_emitido etc.) que hoje só existem em contas_receber.',
  },
  {
    id: 'importacao-dentista-organizado',
    nome: 'Importação Dentista Organizado',
    tela: 'Importação (wizard de planilhas)',
    sistema: 'nenhum',
    colecoes: ['pacientes', 'consultas', 'orcamentos'],
    camposChave:
      'somente pacientes/consultas/orcamentos; valores financeiros viram valor_total do planejamento',
    comoGera:
      'NÃO grava conta a receber em NENHUM dos sistemas — os destinos do wizard são só pacientes, consultas e planejamentos. Nada a migrar daqui; a unificação não pode quebrar esta tela (alerta do Fernando).',
    baixa: 'Não se aplica.',
    conversaComOutroSistema: 'Não se aplica.',
    destinoUnificacao: 'Inalterado — conferir apenas que a migração não toque em orcamentos.',
  },
]

/** Riscos confirmados em código durante o mapeamento. */
export const RISCOS_CONFIRMADOS: string[] = [
  'Cobrança em dobro: um planejamento aceito com "Aceitar e gerar contas a receber" (antigo) ainda permite o botão "Gerar recebimento" (novo) sem nenhum bloqueio — os dois criam parcelas para o mesmo planejamento, em coleções diferentes.',
  'Baixas isoladas: dar baixa no Financeiro não muda a parcela antiga (e o Recibos/IR continua pedindo emissão); dar "Recebi" no Recibos não aparece no Financeiro.',
  'Resumo do IR incompleto: só enxerga contas_receber com pago_em — recebimentos lançados só no Financeiro ficam de fora do fechamento anual.',
  'Campos de recibo (recibo_emitido/recibo_numero/sem_recibo) existem hoje só em contas_receber; financeiro_parcelas não os tem — a unificação precisa CRIAR esses campos na estrutura nova antes de migrar.',
  'Taxa e máquina (taxa_percentual, valor_liquido, condicao, maquina) existem em contas_receber; financeiro_parcelas grava meio_pagamento sem taxa/repasse por parcela — o aceite antigo tem informação que a estrutura nova ainda não guarda.',
]

/**
 * Volumes medidos na leitura do banco (db_query, somente leitura), tanto no
 * ambiente de pré-visualização quanto em PRODUÇÃO — base para dimensionar a
 * migração. Valores medidos na data do mapeamento (aproximados).
 */
export const VOLUMES_BANCO = {
  contas_receber: '0 registros nos dois ambientes — a coleção antiga está vazia',
  financeiro_receitas: '0 registros nos dois ambientes — nenhum Recebimento lançado ainda',
  financeiro_parcelas: '0 registros nos dois ambientes — nenhuma parcela lançada ainda',
  orcamentos:
    "somente planejamentos com status 'aberto' (nenhum 'aceito' nem 'concluido') — até o momento do mapeamento, nenhum planejamento gerou conta a receber em nenhum dos dois sistemas",
  leitura:
    'A clínica ainda NÃO usou nenhum dos dois sistemas em produção: a unificação começa com base de dados zerada, o que simplifica a migração (o risco está no comportamento das telas, não nos dados gravados).',
}

/**
 * Desenho da unificação proposto no documento (aguardando aprovação da
 * clínica — nada foi implementado nesta rodada).
 */
export const RECOMENDACAO_UNIFICACAO: string[] = [
  'ESTRUTURA OFICIAL: o sistema NOVO (financeiro_receitas + financeiro_parcelas) vira o único. Ele já tem lançamento, parcelamento, baixa com meio de pagamento e quem pagou, áreas de receita, dashboard e fluxo de caixa.',
  'ANTES DA MIGRAÇÃO: 1) criar em financeiro_parcelas os campos de recibo hoje exclusivos de contas_receber (recibo_emitido, recibo_emitido_em, recibo_numero, recibo_marcado_por, sem_recibo, sem_recibo_motivo) e os campos de condição de pagamento/taxa (condicao, maquina, taxa_percentual, valor_liquido); 2) BACKUP MANUAL dos dados (exportação guardada fora do sistema), como decide o plano — só com a cópia em mãos a migração começa.',
  'MIGRAÇÃO DE DADOS: no dia da unificação, para cada registro de contas_receber criar recebimento+parcela equivalente em financeiro_* (paciente, valor, vencimento, status, datas de pagamento e recibo copiados), preservando o vínculo com o planejamento de origem; registros cancelados vão como cancelados para histórico. Como a coleção antiga está vazia hoje, espera-se migração de zero registros — o cuidado permanece para o caso de terem gravado algo entre o mapeamento e a unificação.',
  'GERADORES DEPOIS DA UNIFICAÇÃO: o aceite do Planejamento passa a gerar as parcelas direto em financeiro_* (com condição/máquina/taxa); o botão "Gerar recebimento" vira conferência dos dados, sem criar parcelas novas quando o planejamento já tem recebimento vinculado; "Novo Recebimento" e a aba Financeiro do prontuário seguem como estão; Recibos e IR passam a ler/gravar na estrutura nova (a baixa "Recebi" passa a marcar pago_em na parcela do Financeiro); a importação Dentista Organizado não muda.',
  'EVITAR COBRANÇA EM DOBRO (defesa na tela e no servidor): ao aceitar/generar contas para um planejamento, o sistema recusa ou substitui quando já existe recebimento vinculado a ele; o botão "Gerar recebimento" fica desabilitado com o aviso "este planejamento já tem recebimento no Financeiro"; e o servidor recusa criação de parcela nova para um planejamento que já possui recebimento em aberto ou pago.',
  'DESMOBILAGEM DA ESTRUTURA ANTIGA: depois da migração conferida registro a registro, contas_receber fica somente leitura (regras do servidor) por um período de conferência e, num passo final, é retirada das telas — Recibos e IR já apontando para a estrutura nova.',
  'ORDEM SUGERIDA para a rodada de unificação: 1) backup manual; 2) campos novos em financeiro_*; 3) migração dos registros; 4) aceite do Planejamento gravando direto no novo + bloqueio de dobro; 5) Recibos e IR lendo o novo; 6) conferência com a usuária; 7) contas_receber somente leitura.',
]
