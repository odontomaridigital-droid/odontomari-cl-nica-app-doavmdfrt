// Módulo 6 da auditoria funcional: Planejamento de Tratamento.
// Nível funcional somente: nada de nomes de arquivos, coleções ou código.
// Nomenclatura da usuária: nunca "orçamento" (é Planejamento de Tratamento),
// nunca "receita" como valor (é Recebimento).
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Módulo 6 — Planejamento de Tratamento',
  mod: 'modulo-6-planejamento-tratamento',
  secoes: [
    {
      titulo: 'Visão geral',
      paragrafos: [
        'O Planejamento de Tratamento registra, por paciente, o conjunto de procedimentos propostos pela dentista com os valores de cada item e o valor total. O paciente pode aceitar, recusar ou deixar em aberto — e é desse aceite que nascem os Recebimentos parcelados do Financeiro.',
        'A tela principal é uma página dedicada, acessada pelo menu, com a lista de todos os planejamentos da clínica e filtros por status e por paciente. Cada planejamento também abre de dentro do prontuário do paciente, na aba de planejamentos, com o histórico daquele paciente ao lado.',
      ],
    },
    {
      titulo: 'Acesso e perfis',
      paragrafos: [
        'Administrador e recepção veem a lista de planejamentos. Criar e editar planejamento é papel do administrador; recepção acompanha o status e usa os atalhos de contato.',
        'Perfis de somente leitura veem as listas, mas os botões de edição ficam desabilitados.',
      ],
    },
    {
      titulo: 'Criar um planejamento',
      paragrafos: ['A criação acontece na tela do paciente, em um formulário único:'],
      listas: [
        {
          titulo: 'Passo a passo',
          itens: [
            'Escolhe o paciente (busca por nome na mesma tela).',
            'Adiciona itens ao planejamento: cada item é um procedimento do catálogo da clínica, com quantidade e valor. O valor sugerido vem do catálogo e pode ser ajustado por item.',
            'O valor total é calculado automaticamente pela soma dos itens.',
            'Define o status: aberto (aguardando decisão do paciente), aceito ou recusado.',
            'Grava: o planejamento entra na lista do paciente e no funil "Planejamentos em aberto" do painel de Oportunidades enquanto estiver esperando decisão.',
          ],
        },
        {
          titulo: 'Itens do planejamento',
          itens: [
            'Cada item liga o procedimento do catálogo ao planejamento, com dente/face quando aplicável.',
            'Itens podem ser adicionados, editados e removidos enquanto o planejamento está em aberto.',
            'O valor do item alimenta o valor total do planejamento e, depois do aceite, o valor a parcelar nos Recebimentos.',
          ],
        },
      ],
    },
    {
      titulo: 'Aceite com assinatura do paciente',
      paragrafos: [
        'O aceite com assinatura na tela garante o registro visual do consentimento do paciente.',
        'Ao marcar o planejamento como aceito, o sistema abre antes o diálogo de assinatura: o paciente assina na tela (mouse ou toque) e a assinatura é gravada junto com o aceite, com a data e quem registrou. Esse fluxo garante que nenhum aceite fique sem registro visual.',
        'Existe a opção "Aceitar sem assinatura" para os casos em que o paciente aceita verbalmente ou a assinatura não é possível no momento — o aceite é gravado mesmo assim, apenas sem a imagem da assinatura.',
        'A assinatura também pode ser registrada depois: a tela do planejamento mostra se o aceite tem assinatura e permite registrá-la posteriormente. O mesmo vale para a anamnese e para os documentos emitidos, que seguem o mesmo padrão de assinatura na tela.',
      ],
    },
    {
      titulo: 'Mensagem de WhatsApp',
      paragrafos: [
        'Cada planejamento tem o envio da proposta ao paciente pelo WhatsApp: o sistema monta a mensagem com os itens e valores do planejamento, já preenchidos com o nome do paciente e os dados da clínica, e abre o WhatsApp com o texto pronto. O envio é feito pela operadora do telefone, pelo número cadastrado no paciente.',
      ],
    },
    {
      titulo: 'Do aceite ao Recebimento',
      paragrafos: [
        'Quando um planejamento é aceito, a clínica gera a cobrança a partir dele: o valor total é dividido em parcelas com vencimentos definidos na criação, e essas parcelas aparecem no Financeiro como Contas a Receber ligadas ao planejamento e ao paciente.',
        'No Financeiro, uma parcela que tem planejamento abre diretamente a tela do planejamento daquele paciente, com o planejamento correspondente expandido — a recepção vê a origem do valor sem procurar.',
      ],
    },
    {
      titulo: 'Lista e filtros',
      paragrafos: [
        'A lista principal mostra todos os planejamentos com paciente, data, valor total, status e indicador de assinatura. Filtros por status (aberto, aceito, recusado) e busca por paciente reduzem a lista. Ordenação por data, mais recentes primeiro.',
        'O funil "Planejamentos em aberto" do painel de Oportunidades considera apenas os planejamentos com status aberto, agrupados por paciente, com o valor somado e a data do planejamento mais antigo em aberto.',
      ],
    },
  ],
}
