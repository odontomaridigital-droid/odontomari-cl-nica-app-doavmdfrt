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
    {
      titulo: 'Mapa das contas a receber (mapeamento da unificação)',
      paragrafos: [
        'O aplicativo tem DOIS sistemas de contas a receber que não conversam entre si — é o item C2 do Plano de Correções. O sistema ANTIGO guarda as parcelas do aceite com pagamento do Planejamento de Tratamento e é a única fonte da tela Recibos e IR (emissão do Receita Saúde e Resumo anual do imposto de renda). O sistema NOVO alimenta todo o módulo Financeiro (Dashboard, Contas a Receber, Fluxo de Caixa) e a aba Financeiro do prontuário. Um pagamento registrado num sistema não aparece no outro, e pelo Planejamento é possível gerar a cobrança pelos dois caminhos — cobrando em dobro. Uma rodada exclusiva de mapeamento, apenas de leitura, levantou todos os geradores; o resultado está nesta seção e fundamenta a unificação descrita no Plano de Correções.',
        'GERADORES ENCONTRADOS (todos): 1) Aceite com pagamento do Planejamento — no aceite do Planejamento de Tratamento, ao escolher a condição de pagamento e o número de parcelas, o sistema antigo cria um registro por parcela (no cartão, um só, na data do repasse), apontando para o planejamento; gerar de novo substitui as contas anteriores, então dentro do próprio sistema não duplica. A baixa dessas parcelas NÃO fica no Planejamento: acontece na tela Recibos e IR, com o botão "Recebi". 2) Botão "Gerar recebimento" do Planejamento — com o planejamento aceito, cria um Recebimento no Financeiro com as parcelas, vinculado ao planejamento; NÃO verifica se o aceite antigo já gerou as parcelas dele — é o caminho da cobrança em dobro. 3) "Novo Recebimento" avulso do Financeiro — recebimento direto em Contas a Receber (ou pela aba Financeiro do prontuário), sem vínculo com planejamento, dividido em parcelas com vencimentos a cada 30 dias. 4) Aba Financeiro do prontuário — permite lançar recebimento avulso do paciente e dar baixa/desfazer baixa das parcelas existentes, inclusive as vindas do planejamento. 5) Recibos e IR — não gera conta: consome o que o sistema antigo gerou, registrando a data do pagamento ("Recebi"), marcando o Receita Saúde como emitido e montando o Resumo do IR (que soma as datas de pagamento por paciente e mês). 6) Importação Dentista Organizado — NÃO grava conta a receber em nenhum dos dois sistemas (grava só pacientes, consultas e planejamentos); nada a migrar, mas a unificação não pode quebrá-la.',
        'COMO FUNCIONA A BAIXA em cada sistema: no ANTIGO, "Recebi" na tela Recibos e IR grava status=recebido com a data em que o paciente pagou — essa data é a que vai no Receita Saúde — e o Resumo do IR soma essas datas; no NOVO, a baixa da parcela acontece em Financeiro > Contas a Receber ou na aba Financeiro do prontuário, gravando status=paga com data e meio de pagamento (e quem registrou). As duas baixas são independentes: dar baixa num sistema não muda nada no outro.',
        'O QUE O BANCO TEM HOJE (leitura feita na rodada de mapeamento, em produção e no ambiente de testes): a estrutura antiga está VAZIA (nenhum registro), a estrutura nova também está vazia (nenhum Recebimento, nenhuma parcela) e não existe nenhum Planejamento aceito — todos estão em aberto. Ou seja: a clínica ainda não usou nenhum dos dois sistemas para gravar dinheiro; a migração de dados começa do zero e o risco real está no comportamento das telas, não em registros a corrigir.',
        'DESENHO DA UNIFICAÇÃO (a aprovar pela clínica; nada foi alterado nesta rodada): a estrutura NOVA do Financeiro vira a única. Antes da migração: criar na estrutura nova os campos de recibo que hoje só a antiga tem (marcação de Receita Saúde emitido, número, data, quem marcou, marcação de "sem comprovante" com motivo) e os campos de condição de pagamento/taxa/máquina que o aceite antigo grava; e fazer o BACKUP MANUAL dos dados, guardado fora do sistema, como decide o plano. Migração: como a estrutura antiga está vazia, espera-se migração de zero registros — o cuidado permanece para o caso de algo ter sido gravado entre o mapeamento e a unificação. Depois: o aceite do Planejamento passa a gerar as parcelas direto no Financeiro (já com condição/máquina/taxa); o botão "Gerar recebimento" vira conferência dos dados, sem criar parcelas novas quando o planejamento já tem recebimento vinculado; "Novo Recebimento" avulso e a aba Financeiro do prontuário seguem como estão; Recibos e IR passam a ler e gravar na estrutura nova — a pendência de emitir e o Resumo do IR passam a considerar as parcelas pagas do Financeiro; e a estrutura antiga fica somente leitura até a retirada final. Para evitar cobrança em dobro: gerar contas para um planejamento que já tem recebimento é recusado ou substitui as anteriores — na tela e no servidor.',
      ],
    },
  ],
}
