// Módulo 7 da auditoria funcional: Financeiro.
// Nível funcional somente: nada de nomes de arquivos, coleções ou código.
// Nomenclatura da usuária: nunca "orçamento" (é Planejamento de Tratamento),
// nunca "receita" como valor (é Recebimento).
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Módulo 7 — Financeiro',
  mod: 'modulo-7-financeiro',
  secoes: [
    {
      titulo: 'Visão geral',
      paragrafos: [
        'O módulo Financeiro controla o dinheiro do consultório em quatro telas: Dashboard (visão geral do mês), Contas a Receber, Contas a Pagar e Fluxo de Caixa. Tudo é alimentado pelo cadastro de Recebimentos (valores recebidos dos pacientes) e Despesas (gastos da clínica), com parcelamento em todos os casos.',
        'Acesso: administrador e recepção, com uma permissão por usuário chamada "Pode lançar no financeiro", gerenciada pelo administrador na aba Usuários de Configurações. O administrador SEMPRE pode lançar, independentemente da permissão; a recepção COM a permissão lançando dá baixa de parcelas e edita lançamentos; a recepção SEM a permissão vê todo o financeiro somente para consulta — as telas não mostram os botões de lançar, dar baixa ou editar. Perfis de somente leitura também veem os números sem os botões de alteração. A permissão só pode ser ligada ou desligada pelo administrador — nem a própria recepção consegue alterá-la — e a regra vale também fora das telas: qualquer tentativa de lançamento sem permissão é recusada pelo servidor e registrada no log de auditoria.',
      ],
    },
    {
      titulo: 'Permissão "Pode lançar no financeiro"',
      paragrafos: [
        'Cada usuário da recepção tem, na aba Usuários (Configurações), um interruptor "Pode lançar no financeiro". Ligado, a pessoa lança Recebimentos e despesas, dá baixa de parcelas e edita lançamentos normalmente. Desligado, a pessoa continua vendo Dashboard, Contas a Receber, Contas a Pagar e Fluxo de Caixa inteiros — nada é escondido dos números — mas sem os botões de lançar, dar baixa ou editar.',
        'Regras firmes dessa permissão: o administrador tem sempre, com ou sem o interruptor; usuários novos começam SEM a permissão e o administrador liga depois, caso precise; quem altera o interruptor é apenas o administrador; e a mesma regra vale por trás das telas — o servidor recusa o lançamento, a baixa, a edição e a tentativa de ligar a própria permissão de quem não tem direito, inclusive pela interface de programação e vindo da conta de leitura usada por serviços externos.',
        'Toda alteração do interruptor fica registrada no log de auditoria, em nome do administrador que a fez.',
      ],
    },
    {
      titulo: 'Dashboard financeiro',
      paragrafos: [
        'A tela inicial do Financeiro mostra o resumo do mês selecionado (seletor de mês no topo): Recebido no mês, A receber (parcelas em aberto, incluindo as atrasadas), Em atraso (parcelas vencidas e não pagas, com a contagem) e Despesas do mês. Todos os valores são do mês escolhido.',
        'Todo card do dashboard é clicável e abre o detalhe: a lista dos lançamentos que formam aquele número, com data, descrição, paciente e status. O card "Em atraso" abre a lista das parcelas vencidas, cada uma com o botão de cobrança pelo WhatsApp — mensagem pronta com nome do paciente, valor, data de vencimento e nome da clínica.',
        '"De onde vêm os ganhos": barra horizontal por área de receita, com valor e porcentagem de cada área sobre o total recebido no mês. Cada barra é clicável e abre os lançamentos daquela área — é daqui que sai a visão de origem dos recebimentos do mês.',
      ],
    },
    {
      titulo: 'Contas a Receber',
      paragrafos: [
        'Lista todas as parcelas de Recebimentos com paciente, descrição, valor, vencimento e status (paga, aberta, atrasada). Filtros por status e busca por paciente. Cada parcela permite registrar o pagamento (define a data de pagamento e o meio), editar e excluir (com confirmação).',
        'Novo Recebimento: escolhe o paciente, descreve o que está sendo cobrado, escolhe a área de receita, o valor total, o número de parcelas e a data da primeira parcela. O sistema divide automaticamente em parcelas com vencimentos espaçados.',
        'Uma parcela que veio de um Planejamento de Tratamento abre a tela do planejamento daquele paciente ao ser clicada, com o planejamento correspondente expandido — a recepção vê de onde vem aquele valor sem procurar.',
      ],
    },
    {
      titulo: 'Contas a Pagar',
      paragrafos: [
        'Lista as despesas da clínica com descrição, fornecedor, categoria, valor, vencimento e status. Nova despesa: descrição, categoria (catálogo editável), fornecedor, valor, número de parcelas e vencimento — também dividida em parcelas automaticamente.',
        'Filtros por status e período, com o mesmo padrão de pagamento (registrar a data em que pagou).',
      ],
    },
    {
      titulo: 'Fluxo de Caixa',
      paragrafos: [
        'Visão mês a mês juntando entradas (parcelas pagas no mês) e saídas (despesas do mês, pagas ou não), com o saldo do mês. Permite navegar entre meses e ver a composição de cada lado.',
      ],
    },
    {
      titulo: 'Áreas de receita',
      paragrafos: [
        'As áreas de receita são um catálogo próprio, editável em Configurações > Financeiro: cada área tem nome e cor. Já vem predefinida com as áreas típicas do consultório e pode ser ampliada, renomeada ou desativada.',
        'Todo Recebimento tem uma área, e é por ela que o dashboard calcula "De onde vêm os ganhos". A cor da área aparece na barra do dashboard.',
      ],
    },
    {
      titulo: 'Meta de faturamento',
      paragrafos: [
        'A meta de faturamento mensal é um único valor definido em Configurações > Financeiro. No dashboard, o card da meta aparece ao lado dos demais e mostra: o valor da meta, o total recebido no mês selecionado e uma barra de progresso com a porcentagem atingida.',
        'A meta é única (vale para todos os meses) e acompanha o seletor de mês do dashboard — mudar o mês muda o recebido e a porcentagem, não a meta.',
      ],
    },
    {
      titulo: 'Recebimentos, planos e repasses',
      paragrafos: [
        'Além do pagamento direto do paciente, o sistema calcula planos de recebimento por modalidade: para cada forma de pagamento (crédito, débito, pix e outras) define a taxa e os dias de repasse, e mostra quando o dinheiro cai na conta — a clínica sabe a data líquida de cada parcela antes de aceitar a modalidade.',
      ],
    },
  ],
}
