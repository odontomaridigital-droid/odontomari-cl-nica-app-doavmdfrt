// Módulo 15 da auditoria funcional: Recibos e Imposto de Renda.
// Nível funcional somente: nada de nomes de arquivos, coleções ou código.
// Nomenclatura da usuária: nunca "orçamento" (é Planejamento de Tratamento) e
// nunca "receita" como valor financeiro (é Recebimento).
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Módulo 15 — Recibos e Imposto de Renda',
  mod: 'modulo-15-recibos',
  secoes: [
    {
      titulo: 'Visão geral e quem acessa',
      paragrafos: [
        'A tela "Recibos e IR" organiza o controle dos comprovantes de pagamento da clínica. Como a clínica atende como dentista pessoa física, o comprovante válido para o paciente deduzir no imposto de renda é o Receita Saúde — recibo eletrônico emitido no aplicativo da Receita Federal, um para cada pagamento (pagamento parcelado gera um para cada parcela).',
        'O aplicativo não emite o Receita Saúde: ele acompanha quais pagamentos já receberam o comprovante, aponta os que ainda faltam e monta o resumo anual que o paciente leva ao contador. Todo comprovante interno de pagamento gerado pelo app carrega o aviso de que o documento válido para o imposto de renda é o Receita Saúde.',
        'O acesso é liberado para Administrador e Recepção, pelo menu "Recibos e IR". A conta somente leitura navega e confere, mas os botões de registrar pagamento e marcar emissão ficam desabilitados — escrita fica fora do alcance desse perfil.',
      ],
    },
    {
      titulo: 'O que aparece no documento emitido',
      paragrafos: [
        'Os comprovantes internos e o resumo impresso seguem a identidade visual da clínica: cabeçalho com a logo e o slogan em vermelho, seguidos dos dados do pagamento (paciente, data e valor). Nos receituários — que são documentos médicos, não comprovantes de pagamento — o cabeçalho traz também o nome da dentista e o CRO que assina o documento.',
        'No comprovante interno fica sempre gravado o aviso de que aquele papel é apenas comprovante interno, e que o documento válido para dedução no imposto de renda é o Receita Saúde, emitido no aplicativo da Receita Federal em cada data de pagamento.',
      ],
    },
    {
      titulo: 'Como emitir (o fluxo real)',
      paragrafos: ['A tela é organizada em três abas, com o ano selecionável no topo:'],
      listas: [
        {
          titulo: 'Fluxo de emissão',
          itens: [
            'Registrar o pagamento: no bloco "Registrar pagamento" (parte de baixo da tela), a usuária informa a data em que o paciente pagou sobre a parcela prevista e aperta "Recebi". É essa data a usada no Receita Saúde.',
            'Ver o que falta: a aba "Faltam emitir" lista cada pagamento que entrou e ainda não recebeu comprovante, com contador em vermelho no título da aba.',
            'Marcar como emitido: depois de emitir o Receita Saúde no app da Receita Federal, a usuária aperta "Já emiti no app da Receita" na linha do pagamento. A linha sai da lista de pendências e passa a exibir a etiqueta verde "Receita Saúde emitido" na aba "Pagamentos do ano".',
            'Exceção: pagamentos sem comprovante (por exemplo, pago por outra pessoa ou sem emissão) podem ser marcados com o motivo, o que os tira da contagem de pendência.',
            'Desmarcar: se a marcação foi feita por engano, o botão "Desmarcar" devolve o pagamento para pendente.',
          ],
        },
      ],
    },
    {
      titulo: 'Resumo anual para o imposto de renda',
      paragrafos: [
        'A aba "Resumo para o IR" entrega o fechamento do ano escolhido: cartões com o total pago, a quantidade de pagamentos e de pacientes atendidos e a contagem de pagamentos ainda sem comprovante; e, abaixo, o total por paciente, com o detalhamento mês a mês aberto ao clicar. Esse é o documento que o paciente leva ao contador na declaração.',
        'O resumo pode ser impresso com o botão "Imprimir resumo" no topo da tela, e a versão impressa traz o mesmo aviso do Receita Saúde no rodapé. A lista de anos disponíveis é montada automaticamente a partir dos anos que têm algum pagamento registrado, com o ano atual sempre presente.',
      ],
    },
  ],
}
