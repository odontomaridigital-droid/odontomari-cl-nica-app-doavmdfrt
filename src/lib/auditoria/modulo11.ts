// Módulo 11 da auditoria funcional: Assinatura do Paciente.
// Nível funcional somente: nada de nomes de arquivos, coleções ou código.
// Nomenclatura da usuária: nunca "orçamento" (é Planejamento de Tratamento).
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Módulo 11 — Assinatura do Paciente',
  mod: 'modulo-11-assinatura-paciente',
  secoes: [
    {
      titulo: 'Visão geral',
      paragrafos: [
        'A assinatura do paciente é capturada em tela, com o dedo, no momento em que o documento é firmado, e fica gravada junto do documento com a data, a hora e o nome de quem assinou — além de quem registrou (o usuário logado). O objetivo é dar lastro formal ao aceite, como pede o Código de Ética odontológico, sem papel.',
        'A captura é um diálogo próprio: o paciente desenha o traço num quadro de assinatura na tela (funciona com o dedo no celular ou com o mouse no computador), e o quadro mostra a data e a hora correntes, o nome do paciente e o título do documento sendo assinado. Ao confirmar, o traço vira uma imagem que é anexada ao registro.',
        'Acesso: administrador e recepção executam a captura da assinatura no atendimento. A visualização posterior fica disponível a quem pode abrir o documento.',
      ],
    },
    {
      titulo: 'Os três pontos de assinatura',
      paragrafos: ['A assinatura em tela existe em três momentos do fluxo do paciente:'],
      listas: [
        {
          titulo: '1. Aceite do Planejamento de Tratamento',
          itens: [
            'Ao mudar o status de um planejamento para "aceito", o diálogo de assinatura abre antes de gravar: primeiro a assinatura é anexada, só depois o status vira aceito com a data e o autor.',
            'No aceite com pagamento (que gera as contas a receber), a assinatura também é pedida ao final.',
            'Existe a opção "Aceitar sem assinatura": o aceite não fica travado quando o paciente não pode assinar naquele momento — nesse caso o registro fica sem a imagem, mas com o status e a data.',
          ],
        },
        {
          titulo: '2. Anamnese',
          itens: [
            'No fim do formulário de anamnese há o botão "Assinatura do paciente": a captura abre antes de salvar e a imagem é anexada ao registro da anamnese.',
            'Ao editar a anamnese depois, é possível assinar de novo — a nova assinatura substitui a anterior.',
            'Se a gravação da assinatura falhar, a anamnese já salva não se perde: a assinatura pode ser reaplicada editando o registro.',
          ],
        },
        {
          titulo: '3. Documentos emitidos',
          itens: [
            'Os termos e documentos emitidos no prontuário também recebem a assinatura do paciente pelo mesmo diálogo, gravada no registro do documento emitido.',
          ],
        },
      ],
    },
    {
      titulo: 'O que fica gravado e a visualização posterior',
      paragrafos: [
        'Cada assinatura grava: a imagem do traço, a data e a hora ("Assinado em dd/mm/aaaa às hh:mm"), o nome do paciente que assinou e o usuário que registrou. O registro de quem gravou alimenta o log de auditoria da clínica, que mantém o rastro de quando a assinatura foi capturada e por quem.',
        'Na visualização posterior — no detalhe do Planejamento de Tratamento, na leitura das respostas da anamnese e nos documentos emitidos — a assinatura aparece identificada como "Assinado pelo paciente", com o traço, o nome, a data e quem registrou. Quando o documento não tem assinatura gravada, o bloco simplesmente não aparece.',
        'O traço é capturado como imagem dentro do próprio app: não há dependência de serviço externo, e a imagem fica junto do documento que ela valida.',
      ],
    },
  ],
}
