// Módulo 8 da auditoria funcional: Oportunidades.
// Nível funcional somente: nada de nomes de arquivos, coleções ou código.
// Nomenclatura da usuária: nunca "orçamento" (é Planejamento de Tratamento).
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Módulo 8 — Oportunidades',
  mod: 'modulo-8-oportunidades',
  secoes: [
    {
      titulo: 'Visão geral',
      paragrafos: [
        'O painel de Oportunidades é a lista de trabalho da recepção: um conjunto de listas calculadas automaticamente a partir do cadastro de pacientes, do histórico de consultas, dos planejamentos em aberto e dos tipos de atendimento. Cada lista mostra os pacientes que precisam de um contato agora, com a mensagem de WhatsApp pronta.',
        'O topo da tela resume o total de oportunidades e cada lista tem um cartão com a contagem. No computador, as listas aparecem lado a lado em colunas; no celular, cada cartão abre a lista em um painel sobreposto.',
        'Acesso: administrador e recepção. Perfis de somente leitura veem as listas sem os botões de edição e de mensagem.',
      ],
    },
    {
      titulo: 'A regra das listas',
      paragrafos: [
        'Todas as listas de histórico consideram por DATA, não por status de agendamento: o que já aconteceu é o que tem data até hoje; o que está por vir é o que tem data depois de hoje. Isso mantém as listas corretas mesmo com um histórico grande importado de outro sistema. Um mesmo paciente pode aparecer em mais de uma lista, e dentro de cada lista aparece uma única vez, sempre com a ocorrência mais antiga (mais urgente).',
      ],
    },
    {
      titulo: 'As cinco listas',
      paragrafos: ['O painel mostra cinco listas, cada uma com a sua regra:'],
      listas: [
        {
          titulo: '1. Sem telefone cadastrado',
          itens: [
            'Pacientes sem telefone no cadastro (vazio ou só espaços).',
            'Ação sugerida: cadastrar um telefone ou WhatsApp para conseguir contactar.',
            'Não tem botão de WhatsApp — a própria ausência de telefone é a oportunidade.',
          ],
        },
        {
          titulo: '2. Faltas e desmarcações repetidas',
          itens: [
            'Pacientes com 3 ou mais faltas ou desmarcações nos últimos 12 meses, contadas a partir das consultas.',
            'Mostra o total no período e a data da ocorrência mais recente; ordenado do maior número de faltas para o menor.',
            'Ação sugerida: contatar o paciente para entender a repetição e tentar remarcar.',
          ],
        },
        {
          titulo: '3. Origem dos pacientes',
          itens: [
            'Relatório de leitura: para cada origem do cadastro ("como chegou"), o total de pacientes e a porcentagem sobre o total da clínica, do maior para o menor.',
            'Paciente sem origem preenchida entra na linha "Não informado".',
            'Cada linha expande e mostra os pacientes daquela origem, em ordem alfabética, com link para o prontuário.',
          ],
        },
        {
          titulo: '4. Retornos a agendar',
          itens: [
            'Usa o campo "Retorno sugerido (dias)" do tipo de atendimento: para cada tipo com esse intervalo preenchido, mostra os pacientes cuja última consulta daquele tipo já passou do intervalo e que não têm nenhuma consulta daquele tipo marcada para frente.',
            'Mostra o tipo de atendimento, o intervalo configurado (em dias, semanas ou meses), a data da última consulta e há quantos dias foi.',
            'Exclui faltas e cancelamentos dessas consultas — esses têm listas próprias.',
            'Ação sugerida: agendar o retorno — por mensagem quando o paciente tem telefone, ligar quando não tem.',
          ],
        },
        {
          titulo: '5. Aniversariantes da semana',
          itens: [
            'Pacientes que fazem aniversário nos próximos 7 dias, mais próximos primeiro; o aniversariante do dia aparece destacado como "hoje!".',
            'Cada um com botão de WhatsApp com a mensagem de parabéns da clínica e botão de copiar a mensagem.',
            'Paciente sem telefone mostra o aviso para atualizar o cadastro, com link ao prontuário.',
            'O card dos aniversariantes só aparece quando existe alguém na semana.',
          ],
        },
      ],
    },
    {
      titulo: 'Mensagens de WhatsApp',
      paragrafos: [
        'O envio das mensagens é sempre pelo WhatsApp, com o texto montado pelo sistema.',
        'Cada lista tem a sua mensagem de WhatsApp pronta: o sistema monta o texto do paciente com os dados reais (nome, histórico, valores, nome da clínica, dentista e telefone) e abre o WhatsApp já preenchido. O envio é feito pela operadora do telefone do paciente cadastrado.',
        'Além de enviar, cada paciente tem a opção de copiar o texto da mensagem para colar em outro canal.',
      ],
    },
    {
      titulo: 'Edição das mensagens',
      paragrafos: [
        'O botão "Mensagens" no topo da tela abre o diálogo de mensagens de oportunidades: cada finalidade (uma por lista — planejamento em aberto, retornos, faltas, cancelamentos, sem voltar, sem telefone, faltas repetidas, aniversário, lembrete) tem a sua mensagem editável, com variáveis preenchidas automaticamente ({paciente}, {clinica}, {dentista}, {telefone}, {mes_ano}, {faltas_total} e outras).',
        'Cada finalidade pode ter mais de uma mensagem gravada e uma delas é a ativa — a que a lista usa. A tela mostra a prévia da mensagem com os dados de um paciente real antes de salvar.',
        'Se uma lista não tem mensagem gravada, o envio fica bloqueado e a tela avisa, em vez de mandar ao paciente um texto que ninguém aprovou.',
      ],
    },
  ],
}
