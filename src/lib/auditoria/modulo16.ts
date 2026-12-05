// Módulo 16 da auditoria funcional: Logs de Auditoria.
// Nível funcional somente: nada de nomes de arquivos, coleções ou código.
// Nomenclatura da usuária: nunca "orçamento" (é Planejamento de Tratamento) e
// nunca "receita" como valor financeiro (é Recebimento).
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Módulo 16 — Logs de Auditoria',
  mod: 'modulo-16-logs',
  secoes: [
    {
      titulo: 'Visão geral e quem vê',
      paragrafos: [
        'A tela de Logs de Auditoria é o histórico de tudo o que aconteceu no aplicativo: quem fez, o que fez, em qual registro e quando. Ela serve de comprovação nos casos de "quem alterou isso?", "quem apagou?" e "a mensagem partiu ou não?" — e é o que garante a rastreabilidade exigida para liberar permissões mais amplas para a recepção.',
        'O acesso é restrito ao perfil Administrador: no menu lateral a opção "Logs" só aparece para o administrador, e a recepção que tentar abrir a tela por outro caminho recebe "Área restrita ao administrador".',
      ],
    },
    {
      titulo: 'O que é registrado',
      paragrafos: [
        'Cada evento guarda o usuário, a ação, a entidade (qual tipo de cadastro), o registro afetado, o momento e, quando a ação pede, um motivo digitado pela usuária. Os eventos gravados cobrem:',
      ],
      listas: [
        {
          titulo: 'Eventos registrados',
          itens: [
            'Login no sistema (quem entrou e quando).',
            'Alterações de cadastros — paciente, consultas, Planejamentos de Tratamento, cadastros do Financeiro e dos catálogos.',
            'Exclusões, com o motivo obrigatório digitado no diálogo — inclusive a exclusão de paciente, que exige o campo de motivo antes de confirmar.',
            'Envios de mensagem pelo painel de Lembretes WhatsApp e pelas Oportunidades (quem enviou, para qual paciente e qual finalidade).',
            'Aceites e assinaturas do paciente em Planejamentos de Tratamento, ficha de anamnese e termos do prontuário.',
            'Movimentos do Financeiro: recebimentos registrados, baixas e exclusões de contas.',
            'Emissão e marcação de comprovantes (Receita Saúde) na tela de Recibos e IR.',
          ],
        },
      ],
    },
    {
      titulo: 'Como consultar',
      paragrafos: [
        'A tela lista os eventos do mais recente para o mais antigo, com a data e a hora, o nome do usuário, a ação e a entidade em destaque e o detalhe do registro afetado. Quando a ação é uma exclusão, o motivo digitado aparece na linha do evento.',
        'No topo há filtros para encurtar a lista: por período (data inicial e final), por usuário, por ação (criou, alterou, excluiu, enviou mensagem, assinou, entrou no sistema) e por entidade (paciente, consulta, Planejamento de Tratamento, recebimento e outros). Combinando os filtros, por exemplo, é possível ver tudo o que um usuário específico excluiu num mês.',
      ],
    },
    {
      titulo: 'Retenção automática: apagamento após 6 meses',
      paragrafos: [
        'Os registros de auditoria não ficam guardados para sempre: após 6 meses da data do evento, o registro é apagado automaticamente pelo sistema, sem intervenção da usuária. A verificação roda todos os dias de madrugada (configuração fixa atual, programada para as 03h10).',
        'Esse limite foi decisão da clínica para que o histórico não cresça indefinidamente: quem precisar comprovar algo mais antigo deve exportar ou conferir dentro da janela de 6 meses. Nenhum dado operacional (pacientes, consultas, Planejamentos de Tratamento, recebimentos) é apagado por essa rotina — só o histórico de auditoria que expirou.',
      ],
    },
  ],
}
