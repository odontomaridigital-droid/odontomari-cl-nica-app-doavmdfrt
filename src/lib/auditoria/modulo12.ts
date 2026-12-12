// Módulo 12 da auditoria funcional: Configurações.
// Nível funcional somente: nada de nomes de arquivos, coleções ou código.
// Nomenclatura da usuária: nunca "orçamento" (é Planejamento de Tratamento) e
// nunca "receita" como valor financeiro (é Recebimento).
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Módulo 12 — Configurações',
  mod: 'modulo-12-configuracoes',
  secoes: [
    {
      titulo: 'Visão geral e quem pode editar',
      paragrafos: [
        'A tela de Configurações concentra as regras que valem para a clínica inteira: horários de atendimento, tipos de atendimento, catálogos, bloqueios de agenda, mensagens, financeiro, usuários e modelos. É organizada em abas no topo da tela, e um endereço direto pode abrir uma aba específica (por exemplo, abrir direto na aba Financeiro a partir de um atalho do Financeiro).',
        'Somente o perfil Administrador acessa a tela. A recepção que tentar abrir recebe a tela de "Acesso Restrito" com a explicação de que apenas o administrador pode alterar os horários da clínica, procedimentos e regras. Dentro da tela, a aba Correções da IA só aparece para o administrador.',
        'Tudo o que é salvo aqui vale imediatamente para todas as telas: os horários mudam a grade da Agenda, o tipo de atendimento muda o agendamento, a mensagem muda os lembretes e a meta aparece no painel do Financeiro.',
        'No celular, a barra de abas se adapta: as abas quebram em mais de uma linha para que todas fiquem visíveis e alcançáveis (sem rolagem lateral da página), e alguns rótulos longos ganham versões curtas no celular (por exemplo, "Tipos de Atendimento" vira "Tipos", "Modelos de Receita" vira "Receitas" e "Correções da IA" vira "IA"). No computador a barra continua em uma única linha, como sempre foi.',
      ],
    },
    {
      titulo: 'Horários e Geral',
      paragrafos: [
        'A aba "Horários & Geral" define o funcionamento do dia do dentista: o primeiro e o último atendimento do dia (campos de hora) e o intervalo padrão da agenda em minutos (de 10 a 120, de 5 em 5) — que é o espaçamento dos horários livres na grade da Agenda.',
        'No mesmo formulário há a opção "Bloquear fins de semana por padrão": com ela ligada, sábados e domingos ficam restritos na agenda, permitindo desbloqueio pontual por bloqueio de data.',
        'Abaixo ficam os dados da clínica usados nas mensagens e nos documentos: nome da clínica, telefone, nome da dentista e o CRO que assina os receituários. Também fica aqui o modelo padrão da mensagem de lembrete de consulta, com as variáveis preenchidas automaticamente (nome do paciente, data, hora e clínica).',
        'No mesmo card fica o interruptor "Tours de ajuda", que controla APENAS este usuário (cada pessoa da clínica tem o seu): LIGADO (o padrão), as telas novas mostram a apresentação guiada uma vez por usuário na primeira visita, e DEPOIS DELA nunca mais reabrem sozinhas — quem quiser rever, abre pelo botão de ajuda "?" da própria tela, que sempre funciona. DESLIGADO, nenhuma tour abre automaticamente em tela nenhuma: tudo fica pelo "?" (v0.0.398, testado pela usuária).',
        'A marca de "tour já vista" fica guardada no servidor em nome do usuário e da tela, gravada no MOMENTO EM QUE A TOUR ABRE — não no fechamento: se sair da tela com a tour ainda aberta, na próxima visita ela não insiste.',
      ],
    },
    {
      titulo: 'Tipos de Atendimento',
      paragrafos: [
        'A aba "Tipos de Atendimento" lista os atendimentos que a clínica oferece, com a contagem no título da aba. Cada tipo é criado ou editado num diálogo próprio com: nome (o rótulo que aparece na agenda e nos receituários), duração padrão em minutos (de 5 a 480, de 5 em 5) e retorno sugerido em dias — campo opcional que alimenta a lista "Retornos a agendar" do painel de Oportunidades (por exemplo, 180 dias para limpeza).',
        'Cada tipo tem também uma descrição ou instruções do protocolo do atendimento, com botão de fala que transcreve e ainda oferece "Organizar com IA" (a IA arruma o texto falado, com Desfazer caso o resultado não agrade). Tipos podem ser inativados sem perder o histórico das consultas antigas.',
      ],
    },
    {
      titulo: 'Ditado e organização por IA nos campos de texto',
      paragrafos: [
        'Os campos de texto livre e mais longo da tela de Configurações seguem um mesmo padrão de preenchimento por voz: além de digitar, a dentista fala no microfone e o texto é transcrito no campo, e em seguida pode pedir "Organizar com IA" — o sistema reescreve o ditado de forma clara e organizada, com botão "Desfazer" para voltar ao que tinha sido dito. Onde o navegador não tem reconhecimento de fala (como no Firefox), o botão de fala some, mas o campo continua digitável normalmente.',
        'Esse padrão vale para a posologia pré-definida do medicamento, a posologia e as orientações gerais dos modelos de receituário, o conteúdo dos modelos de documento e a descrição dos tipos de atendimento. Nos textos que usam variáveis (como a mensagem padrão de lembrete, com nome do paciente, data, hora e tipo de atendimento), a organização não pode alterar, traduzir ou remover as variáveis: como proteção, se o texto organizado perder alguma variável que estava no ditado, o sistema descarta a organização e mantém o texto original falado.',
        'O mesmo padrão de fala alcançou os campos soltos espalhados pelo sistema: as observações internas do lançamento de Recebimento no financeiro, a observação registrada no dente do Odontograma (que continua limitada a 600 caracteres, mesmo quando o texto vem da fala ou da IA), as observações do catálogo de Procedimentos (materiais, etapas e condições) e a observação da máquina de cartão no catálogo de Pagamentos (taxas e prazos de repasse). Neles os mesmos três botões aparecem abaixo do campo: Falar, Organizar com IA e Desfazer.',
        'Os campos de configuração da própria IA — como a aba "Correções da IA", que ensina a IA a corrigir termos do ditado — ficam de fora: são preenchidos só com digitação, justamente para a IA não reescrever o próprio aprendizado. A mesma regra vale para os demais formulários de apoio que continuam só com digitação (Nova Despesa, Baixa de conta, Arquivar Paciente, Convênios, mensagens de Oportunidades e o diálogo de interpretação do prontuário).',
      ],
    },
    {
      titulo: 'Catálogos: Procedimentos, Pagamentos, Medicamentos e Modelos',
      paragrafos: [
        'As abas de catálogo mantêm o vocabulário do sistema, cada uma com cadastro próprio (criar, editar, inativar):',
      ],
      listas: [
        {
          titulo: 'O que cada aba mantém',
          itens: [
            'Procedimentos: catálogo de procedimentos organizado por categoria (prevenção, restauradora, cirúrgica, estética e outras), usado no Planejamento de Tratamento.',
            'Pagamentos: condições de pagamento e máquinas de cartão, usadas no Planejamento de Tratamento e nas contas a receber.',
            'Medicamentos: catálogo usado nos receituários.',
            'Modelos de Receituário: textos padrão de receituário por categoria, com os itens e orientações.',
            'Modelos de Documento: modelos dos termos e documentos emitidos no prontuário (atestado, orientações pós-cirúrgicas e outros).',
            'Mensagens: catálogo de mensagens automáticas por finalidade (as mesmas do diálogo de mensagens das Oportunidades) — texto editável, variáveis e qual mensagem está ativa.',
          ],
        },
      ],
    },
    {
      titulo: 'Financeiro',
      paragrafos: [
        'A aba Financeiro reúne as regras de recebimento da clínica. As áreas de recebimento (predefinidas, podendo ser editadas) classificam cada entrada do Contas a Receber — o mesmo campo "como chegou" que alimenta o relatório de origens do painel do Financeiro.',
        'Fica aqui também a meta de faturamento mensal: um único valor em reais que vale para todos os meses e aparece como cartão no painel do Financeiro, com o percentual atingido no mês selecionado. Deixar o campo vazio desliga o cartão da meta.',
      ],
    },
    {
      titulo: 'Bloqueios de Agenda',
      paragrafos: [
        'A aba "Bloqueios de Agenda" lista as datas futuras com bloqueio especial (recesso, congresso, férias), com a contagem no título e janela de 90 dias a partir de hoje. O botão "Bloquear Nova Data" escolhe a data e o motivo; o mesmo diálogo registra o tipo "fim de semana desbloqueado", que abre um sábado ou domingo especificamente naquele dia mesmo com a restrição geral ligada.',
        'Cada bloqueio listado mostra a data em destaque, se é dia inteiro bloqueado ou fim de semana desbloqueado, o motivo (ou "sem observação") e o botão Remover. A Agenda respeita esses dias: o dia bloqueado aparece fechado para novos agendamentos e o fim de semana desbloqueado, aberto.',
      ],
    },
    {
      titulo: 'Usuários e Correções da IA',
      paragrafos: [
        'A aba "Usuários" é a gestão dos acessos do sistema: criação de usuários, perfil (administrador ou recepção), troca de senha e desativação — detalhada no Módulo 1 (Acesso e Segurança). É aqui também que fica o interruptor "Pode lançar no financeiro" de cada usuário da recepção, ligado ou desligado pelo administrador (ver Módulo 7, Financeiro).',
        'A aba "Correções da IA" (visível só para o administrador) mantém a lista de correções de vocabulário aplicadas ao ditado por voz do prontuário: termos que a transcrição erra com frequência e o substituto correto, com limite configurado de correções enviadas ao modelo de IA.',
      ],
    },
  ],
}
