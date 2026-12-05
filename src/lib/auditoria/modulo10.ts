// Módulo 10 da auditoria funcional: Mensagens e WhatsApp.
// Nível funcional somente: nada de nomes de arquivos, coleções ou código.
// Nomenclatura da usuária: nunca "orçamento" (é Planejamento de Tratamento).
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Módulo 10 — Mensagens e WhatsApp',
  mod: 'modulo-10-mensagens-whatsapp',
  secoes: [
    {
      titulo: 'Visão geral',
      paragrafos: [
        'Todas as mensagens que a clínica envia aos pacientes são montadas pelo sistema a partir de textos editáveis pela própria equipe. Nada é fixo no código: cada finalidade de contato (aniversário, retorno, faltas, planejamento em aberto, lembrete e outras) tem um texto próprio, gravado e editável na tela, com variáveis que o sistema preenche com os dados reais do paciente antes de abrir o WhatsApp.',
        'O envio é sempre por link do WhatsApp: o sistema abre o aplicativo do WhatsApp já com o telefone do paciente e a mensagem preenchida, e quem envia é a recepção pela operadora do telefone. Além do envio direto, toda mensagem tem um botão para copiar o texto, para colar em outro canal.',
        'Acesso: administrador e recepção podem usar as mensagens. Perfis de somente leitura veem as listas sem os botões de mensagem e de edição.',
      ],
    },
    {
      titulo: 'Diálogo de mensagens por finalidade',
      paragrafos: [
        'O botão "Mensagens" das telas de Oportunidades abre um diálogo com uma aba para cada finalidade que tem mensagem própria: Planejamento em aberto, Retorno vencido, Faltou à consulta, Cancelou e não remarcou, Sem voltar há 6+ meses, Sem telefone cadastrado, Faltas e desmarcações repetidas, Aniversário e Lembrete de consulta. A aba "Aniversário" serve tanto ao painel de aniversariantes quanto ao aviso de consulta próximo ao aniversário do paciente.',
        'Em cada aba o texto é um campo livre com botões que inserem variáveis na posição do cursor. As variáveis disponíveis incluem: {paciente}, {clinica}, {dentista}, {dentista_cro}, {telefone}, {mes_ano}, {idade}, {data}, {hora}, {tipo}, {ultimo_tratamento}, {plano_procedimentos}, {plano_valor}, {dias_sem_voltar}, {faltas_total}, {aniversario_data}, {proximo_dia} e {proximo_horario}. Uma legenda explica o que cada variável preenche e mostra um exemplo.',
      ],
    },
    {
      titulo: 'Prévia e gravação do texto',
      paragrafos: [
        'Antes de salvar, o diálogo mostra a prévia "Como chega no celular": a mensagem com as variáveis já trocadas pelos dados de um paciente real da clínica (ou por dados de exemplo quando não há nenhum), para a equipe aprovar exatamente o que o paciente vai receber.',
        'Cada finalidade pode ter mais de uma mensagem gravada, e uma delas é a ativa — a que as listas usam. Salvar um texto novo para uma finalidade que já tem mensagem ativa a torna a nova versão em uso.',
        'Se uma finalidade não tem mensagem gravada, o envio fica bloqueado e a tela avisa, em vez de mandar ao paciente um texto que ninguém aprovou. Uma mensagem não pode ser salva com as variáveis quebradas aparecendo: a prévia mostra o texto já preenchido e o sistema nunca deixa uma variável vazia ir para o WhatsApp.',
      ],
    },
    {
      titulo: 'Onde as mensagens aparecem',
      paragrafos: [
        'Painel de Oportunidades: cada lista (planejamento em aberto, retornos, faltas, cancelamentos, sem voltar, faltas repetidas) tem o botão de WhatsApp por paciente, com o texto da finalidade correspondente.',
        'Aniversariantes: a faixa de aniversariantes da Agenda e o card do painel usam a mensagem de aniversário, com a idade que o paciente completa e a data.',
        'Financeiro: a cobrança de parcela em atraso abre o WhatsApp com mensagem pronta de cobrança (nome do paciente, valor, data de vencimento e nome da clínica).',
        'Planejamento de Tratamento: o envio da proposta ao paciente pelo WhatsApp usa os itens e valores do planejamento na mensagem.',
      ],
    },
  ],
}
