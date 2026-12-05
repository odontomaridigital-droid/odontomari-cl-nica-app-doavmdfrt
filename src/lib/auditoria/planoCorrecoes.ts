// Documento 18 da auditoria do Odontomari: Plano de Correções.
// Consolidado a partir da auditoria externa (PDF) e das decisões da usuária.
// Nível funcional somente: nada de nomes de arquivos, coleções ou código.
// Nomenclatura da usuária: nunca "orçamento" (é Planejamento de Tratamento) e
// nunca "receita" como valor financeiro (é Recebimento).
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Plano de Correções da Auditoria',
  mod: 'plano-correcoes',
  secoes: [
    {
      titulo: 'Sobre este documento',
      paragrafos: [
        'Este documento registra o resultado da auditoria externa feita no aplicativo Odontomari e o plano de correções aprovado pela clínica. Ele acompanha os 17 documentos de módulos e vale como o roteiro oficial das próximas rodadas de construção: cada fase abaixo corresponde a uma rodada, um recorte por vez.',
        'Ao concluir cada correção, o módulo correspondente da auditoria funcional é atualizado (ver a seção "Efeito nos documentos vivos"), mantendo a auditoria como documento vivo.',
      ],
    },
    {
      titulo: 'Diagnóstico — resumo dos itens da auditoria externa',
      paragrafos: [
        'A auditoria externa apontou itens em três categorias: Segurança (S1 a S7), Consistência (C1 a C7) e Qualidade (Q2 a Q4). Dois pontos foram confirmados diretamente no código real do sistema: as planilhas com dados de pacientes existem de fato no projeto, e os lançamentos financeiros realmente não são registrados no log de auditoria. Abaixo, o resumo de cada item.',
      ],
      listas: [
        {
          titulo: 'Segurança (S1 a S7)',
          itens: [
            'S1 — Planilhas com dados de pacientes no repositório do projeto: cerca de 3.600 pacientes reais expostos, urgência de LGPD (Lei 13.709/2018).',
            'S2 — A exclusão de um paciente apaga o prontuário inteiro, sem guarda legal. A Lei 13.787/2018 exige guardar documentos de pacientes por no mínimo 20 anos.',
            'S3 — Anexos e fotos de pacientes acessíveis por link direto, sem exigir login.',
            'S4 — O log de auditoria é gerado no próprio navegador (no cliente), o que o torna falsificável; além disso, os lançamentos financeiros não são registrados nele (confirmado no código).',
            'S5 — O servidor aceita mais operações do que as telas mostram: as regras de permissão não estão garantidas no servidor, apenas na interface.',
            'S6 — Atualização do domínio próprio (app.odontomari.com.br) pendente: o conteúdo do domínio é sincronizado por fora, fora do deploy do sistema.',
            'S7 — Conta de saída / equipe externa ainda com acesso amplo ao sistema.',
          ],
        },
        {
          titulo: 'Consistência (C1 a C7)',
          itens: [
            'C1 — Documentos internos contraditórios sobre quem pode lançar no financeiro.',
            'C2 — Dois sistemas de contas a receber funcionando em paralelo: recebimentos avulsos e parcelas geradas pelo Planejamento de Tratamento, com risco de cobrança em dobro.',
            'C3 — Não há remarcação de consulta: hoje só é possível cancelar e criar a consulta de novo.',
            'C4 — O bloqueio de horário (por exemplo, horário de almoço) não impede que uma consulta seja agendada no período bloqueado.',
            'C5 — Parcelas mensais são geradas a cada 30 dias: a 12ª parcela desloca do dia do Planejamento (perde um dia a cada parcela).',
            'C6 — Sem internet, o aplicativo desloga o usuário.',
            'C7 — A busca de pacientes ignora acentos de forma incompleta: buscar "jose" não encontra "José".',
          ],
        },
        {
          titulo: 'Qualidade (Q2 a Q4)',
          itens: [
            'Q2 — Dependências desatualizadas, com falhas de segurança conhecidas.',
            'Q3 — Aplicativo pesado: o pacote inicial baixado pelo navegador é grande.',
            'Q4 — Listas sem paginação crescem sem limite conforme o número de registros aumenta.',
          ],
        },
      ],
    },
    {
      titulo: 'Decisão registrada — Lançamentos financeiros (resolve C1 e S5)',
      paragrafos: [
        'Decisão da clínica, registrada textualmente:',
        'O lançamento e a baixa no financeiro passam a depender de uma flag de permissão por usuário, chamada "Pode lançar no financeiro". Somente o administrador liga e desliga essa flag por usuário, e o administrador sempre pode lançar, independentemente da flag.',
        'O usuário da recepção com a flag LIGADA pode: lançar recebimentos e pagamentos, dar baixa de parcelas e editar lançamentos. Sem a flag, a recepção vê o financeiro somente para consulta — sem os botões de lançar e de dar baixa.',
        'Os usuários existentes começam com a flag LIGADA: ninguém perde função hoje com a mudança.',
        'Será criada a aba Configurações → Usuários, onde o administrador gerencia a flag de cada usuário.',
        'A regra vale no servidor, não apenas nas telas: mesmo que alguém tente a operação por outro caminho, o servidor recusa quem não tem permissão.',
      ],
    },
    {
      titulo: 'Plano por fases (ordem aprovada)',
      paragrafos: [
        'As correções serão executadas na ordem abaixo, uma fase por rodada de construção, um recorte por vez. A ordem prioriza a urgência de LGPD e depois os itens de confiança e consistência.',
      ],
      listas: [
        {
          titulo: 'Fase 1 — urgência e proteção de dados',
          itens: [
            'S1 — Remover as planilhas de pacientes do repositório do projeto (urgência LGPD).',
            'S3 — Proteger anexos e fotos por token: acesso somente autenticado, sem link aberto.',
            'Q2 — Atualizar as dependências com falhas de segurança.',
          ],
        },
        {
          titulo: 'Fase 2 — permissões, log e contas a receber',
          itens: [
            'C1 e S5 — Flag "Pode lançar no financeiro" por usuário, aba Configurações → Usuários e regra garantida no servidor (decisão registrada na seção anterior).',
            'S4 — Log de auditoria gerado no servidor (não falsificável) e completo, incluindo os lançamentos financeiros.',
            'S2 — Arquivamento de paciente em vez de exclusão destrutiva, mantendo o prontuário para a guarda legal de 20 anos (Lei 13.787/2018) e mantendo o motivo de exclusão já existente.',
            'C2 — Unificar os dois sistemas de contas a receber (recebimentos avulsos e parcelas do Planejamento de Tratamento) em um só, com migração dos dados existentes.',
          ],
        },
        {
          titulo: 'Fase 3 — próximo mês',
          itens: [
            'C3 e C4 — Remarcação de consulta e bloqueio de horário que realmente impede agendamento no período bloqueado.',
            'C5, C6 e C7 — Parcelas geradas no mesmo dia do mês, sessão que não desloga sem internet e busca de pacientes funcionando sem acento.',
            'Q3 e Q4 — Reduzir o peso do aplicativo (pacote inicial menor) e paginação das listas.',
          ],
        },
      ],
    },
    {
      titulo: 'Itens avaliados — adotados e adiados',
      paragrafos: [
        'Além dos itens de correção, a auditoria avaliou funcionalidades sugeridas. A clínica decidiu o seguinte:',
      ],
      listas: [
        {
          titulo: 'Adotados',
          itens: [
            'Termo LGPD assinado na primeira consulta, usando a assinatura do paciente em tela que já existe no sistema.',
            'Exportação de prontuário em PDF.',
            'Backup automático diário.',
          ],
        },
        {
          titulo: 'Adiados',
          itens: [
            'Confirmação de consulta pelo paciente via link — depende do WhatsApp oficial, ainda não contratado.',
            'Pesquisa de satisfação — também depende do WhatsApp oficial.',
            'iDoc / radiologia integrada.',
            'Controle de estoque.',
          ],
        },
      ],
    },
    {
      titulo: 'Efeito nos documentos vivos',
      paragrafos: [
        'Cada correção concluída atualiza o módulo correspondente da auditoria funcional, para que os documentos da clínica continuem descrevendo o sistema como ele realmente é. A correspondência aprovada é:',
      ],
      listas: [
        {
          titulo: 'Correção → módulo atualizado',
          itens: [
            'Flag "Pode lançar no financeiro" → Módulo 1 (Acesso e Segurança) e Módulo 7 (Financeiro).',
            'Arquivamento de paciente no lugar da exclusão destrutiva → Módulo 3 (Pacientes).',
            'Remarcação de consulta → Módulo 2 (Agenda).',
            'Log de auditoria gerado no servidor → Módulo 16 (Logs de Auditoria).',
            'Unificação das contas a receber → Módulo 6 (Planejamento de Tratamento) e Módulo 7 (Financeiro).',
            'Anexos e fotos protegidos por token → Módulo 4 (Prontuário do Paciente).',
          ],
        },
      ],
    },
  ],
}
