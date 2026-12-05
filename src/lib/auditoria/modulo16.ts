// Módulo 16 da auditoria funcional do Odontomari — Logs de Auditoria.
// REFEITO na conclusão do S4 (v0.0.221/222): o log do Financeiro nasce no SERVIDOR.
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Logs de Auditoria',
  mod: 'modulo-16',
  secoes: [
    {
      titulo: 'Visão geral',
      paragrafos: [
        'O sistema mantém um registro de auditoria de tudo o que acontece de importante: quem fez, o que fez, quando fez e, quando é o caso, o motivo. O registro aparece na tela de Logs, em Configurações, visível exclusivamente ao administrador, com busca por texto, filtro por tipo de ação e filtro por período, paginado.',
        'A partir da conclusão do item S4 do Plano de Correções, o log do FINANCEIRO é gerado pelo SERVIDOR, e não mais pelo navegador: em toda gravação nos cadastros do Financeiro (Recebimentos, suas Parcelas, Despesas e suas Parcelas, Áreas de Receita e Categorias de Despesa), o próprio servidor escreve o registro de auditoria com o usuário real da operação — nome, papel (administrador, recepção ou leitura) e, quando se aplica, a flag "Pode lançar no financeiro" do usuário — e o que mudou, campo a campo, com valor anterior e valor novo nas edições.',
        'Isso torna o log do Financeiro não falsificável: não depende de o navegador mandar, não pode ser gravado em nome de outra pessoa e não passa pela regra que veda a escrita de log pela interface de programação — o servidor grava por dentro, com privilégio interno.',
        'Ações registradas no servidor para o Financeiro: criou, editou (com a diferença campo a campo), baixou (parcela paga), desfez baixa e excluiu. Toda tentativa RECUSADA pelo servidor também é registrada — ver a seção de recusas abaixo.',
      ],
    },
    {
      titulo: 'Tentativas recusadas registradas',
      paragrafos: [
        'Além do que foi feito, o servidor registra o que TENTOU ser feito e foi barrado. Antes de aplicar cada gravação no Financeiro, o servidor repete internamente as mesmas checagens das regras de acesso: se o pedido é recusado, o servidor grava no log uma entrada "Tentativa recusada" com quem tentou (nome, papel e flag) e a ação tentada (lançar, dar baixa, desfazer baixa, editar ou excluir), antes de devolver o erro.',
        'São recusas registradas: recepção SEM a flag "Pode lançar no financeiro" tentando lançar, editar, dar baixa, desfazer baixa ou excluir; qualquer tentativa da conta de leitura (bots), que nunca escreve no Financeiro; e tentativa envolvendo conta desativada. Como o servidor aplica a checagem por dentro do próprio mecanismo de gravação, a recusa fica registrada mesmo quando a tentativa vem pela interface de programação e não pela tela.',
        'O log é append-only: pela interface de programação, ninguém edita nem apaga registro de auditoria (regras de alteração e exclusão fechadas). A leitura fica exclusiva do administrador, na tela de Logs.',
        'Retenção: os registros de auditoria são apagados automaticamente após 6 meses, por rotina diária do servidor às 03:10 — decisão da clínica para o log não crescer indefinidamente.',
      ],
    },
    {
      titulo: 'O que continua gravado pelo navegador',
      paragrafos: [
        'As demais áreas do sistema (pacientes, consultas, Planejamento de Tratamento, prontuários, anamneses, documentos, mensagens, configurações e usuários) continuam com o log gravado pelo aplicativo no momento da ação, como descrito nos módulos de cada área — o envio é melhor-esforço: se falhar, a ação principal não é desfazida nem bloqueada.',
        'Estender a gravação no servidor a essas áreas, registrar o login no servidor e fechar a criação de log pelo navegador para essas coleções são as próximas etapas do item S4, previstas no Plano de Correções.',
      ],
    },
  ],
}
