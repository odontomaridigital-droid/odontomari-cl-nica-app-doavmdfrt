// Conteúdo funcional do documento de auditoria — Módulo 2: Agenda.
// Atualizado na Fase 3 do Plano de Correções: remarcação de consulta (C3) e
// validação de agenda no servidor — bloqueios e choque de horário (C4).
// Atualizado de novo (v0.0.275): remarcação rápida, remarcação arrastando com o
// mouse e a regra nova de 06/12 — bloqueio, sobreposição e fim de semana viram
// AVISO e GRAVAM (a agenda não recusa mais nada, só data/hora inválida recusa).
// Atualizado de novo: EDITAR CONSULTA — além de Remarcar, o diálogo da consulta
// ganhou "Editar consulta": procedimento, duração em minutos, data e horário na
// mesma tela (mesmo id e status, avisos de 06/12, recepção também edita).
// Atualizado de novo: DADOS DO PACIENTE — o diálogo da consulta ganhou o botão
// "Dados do paciente", que abre o MESMO formulário de cadastro da tela
// Pacientes (telefone, endereço, preferência de horário...) sem sair da agenda.
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Módulo 2 — Agenda',
  mod: 'modulo2-agenda',
  secoes: [
    {
      titulo: '1. Visão semanal',
      paragrafos: [
        'A Agenda é a tela inicial do sistema. Ela mostra a semana inteira em colunas, uma por dia, com todas as consultas do período. Cada consulta aparece com hora, paciente, tipo de atendimento (procedimento) e uma etiqueta colorida com o status: Agendada, Presença confirmada, Realizada, Cancelada ou Faltou.',
        'Acima da grade ficam os comandos da semana e os resumos do dia: novo agendamento, navegação entre semanas e filtros. Ao tocar em uma consulta, um resumo rápido abre com os dados principais (paciente, horário, status e observações) e os botões de ação — entre eles "Editar consulta" (ver seção 3.3), "Remarcar" (ver seção 3.1) e "Dados do paciente" (ver seção 3.4).',
      ],
      listas: [
        {
          titulo: 'Navegação',
          itens: [
            'Botões "semana anterior" e "próxima semana" movem o período inteiro.',
            'Um seletor de data permite pular direto para qualquer dia; a semana exibida se ajusta a ele.',
            'Um botão "Hoje" (quando a semana visível não é a atual) traz de volta a semana corrente.',
            'Os dias de sábado e domingo aparecem na grade, mas começam marcados como dias sem atendimento (ver seção 6).',
          ],
        },
        {
          titulo: 'Destaques visuais',
          itens: [
            'O dia de hoje fica evidenciado na semana.',
            'O paciente aniversariante do dia aparece em destaque dourado na própria coluna do dia, com o selo de aniversário.',
            'Consultas de pacientes com aniversário nos próximos dias ganham o aviso "Consulta perto do aniversário" (ver seção 7).',
          ],
        },
      ],
    },
    {
      titulo: '2. Criar consulta (novo agendamento)',
      paragrafos: [
        'O botão de novo agendamento abre a tela de marcação. É nela que a agenda se conecta aos tipos de atendimento: ao escolher o tipo, a duração e o valor dele preenchem automaticamente o horário de fim e os dados da consulta.',
      ],
      listas: [
        {
          titulo: 'Passo a passo',
          itens: [
            'Escolha o paciente (busca por nome; se ainda não existir, dá para cadastrar ali mesmo).',
            'Escolha o tipo de atendimento — a duração cadastrada define automaticamente o horário de término.',
            'Escolha a data e o horário de início; o sistema respeita o tempo de duração do procedimento.',
            'Confirme o status inicial (padrão: Agendada) e, se quiser, escreva observações.',
            'Salve: a consulta aparece imediatamente na coluna do dia.',
          ],
        },
        {
          titulo: 'Avisos ao agendar (conferidos no servidor)',
          itens: [
            'Se a nova consulta cair no mesmo horário de outro atendimento ativo, o servidor NÃO recusa: ele GRAVA a consulta e registra no log de auditoria o motivo do aviso ("sobreposição com o atendimento de...") — a recepção vê o aviso na tela e decide.',
            'Dias bloqueados (bloqueios criados na agenda) e fins de semana sem desbloqueio também não param a marcação: o salvamento acontece e o servidor registra o aviso no log ("dia bloqueado na agenda" / "fim de semana").',
            'Regra da clínica (em vigor desde 06/12): a agenda NÃO recusa marcações por bloqueio, sobreposição ou fim de semana — toda tentativa vira um AVISO e GRAVA normalmente. Somente uma data ou hora inválida é recusada de verdade.',
            'Ao salvar, o agendamento entra na contagem do Painel de Oportunidades e das mensagens automáticas (lembretes).',
          ],
        },
      ],
    },
    {
      titulo: '3. Editar, cancelar e marcar falta',
      paragrafos: [
        'Ao abrir uma consulta existente, a recepção e o admin podem alterar qualquer dado (paciente, tipo, data, hora, status, observações) e salvar. As mudanças ficam registradas no log de auditoria em nome de quem fez.',
      ],
      listas: [
        {
          titulo: 'Status possíveis e o que significam',
          itens: [
            'Agendada: marcação normal, ainda vai acontecer.',
            'Presença confirmada: o paciente confirmou que virá (usado nas confirmações de lembrete).',
            'Realizada: o atendimento aconteceu. Ao marcar, um diálogo pergunta o próximo passo (ver seção 8).',
            'Cancelada: o paciente ou a clínica desmarcou; a consulta continua no histórico.',
            'Faltou: o paciente não compareceu. Faltas alimentam a lista "Faltas e desmarcações repetidas" do Painel de Oportunidades (3 ou mais em 12 meses).',
          ],
        },
        {
          titulo: 'Cancelar ou marcar falta',
          itens: [
            'Abra a consulta e mude o status para Cancelada ou Faltou, ou use os botões rápidos no resumo da consulta.',
            'Confirme a ação; o status muda na agenda e o histórico do paciente passa a mostrar essa consulta com a nova etiqueta.',
            'Cancelamentos e faltas também entram no log de auditoria.',
          ],
        },
      ],
    },
    {
      titulo: '3.1 Remarcar consulta (nova data e horário, sem sujar o histórico)',
      paragrafos: [
        'No diálogo de uma consulta existe o botão "Remarcar". Ele abre IMEDIATAMENTE, já pronto para usar: os horários da semana chegam prontos na tela (a grade vem das configurações da clínica — início, fim e intervalo) e os avisos são calculados na memória do próprio aplicativo. Nenhuma consulta à internet acontece na abertura — o diálogo abre na hora, sem espera.',
        'A remarcação NÃO cancela nem recria a consulta: ela muda o dia e o horário da MESMA consulta — o mesmo registro, com o mesmo id e o MESMO status. Por isso o histórico do paciente fica intacto: as faltas e desmarcações continuam valendo nas listas do Painel de Oportunidades, e a consulta remarcada não aparece como "cancelada" em lugar nenhum.',
        'Ao confirmar, a consulta muda na grade na hora (atualização otimista) e a semana é recarregada de leve no fundo, só para conferir os dados da agenda — a tela inteira NÃO recarrega: pacientes, mensagens e as outras telas não são buscados de novo. Aparece UM aviso de confirmação (uma única vez, sem repetição), que diz "com aviso de agenda" quando a nova marcação caiu em dia bloqueado, sobreposição ou fim de semana.',
        'Cada remarcação fica registrada no log de auditoria com a ação "remarcou", dizendo de quando para quando a consulta mudou e quem fez — padrão do log gerado no servidor (Módulo 16).',
      ],
      listas: [
        {
          titulo: 'O que a remarcação mantém',
          itens: [
            'O mesmo registro da consulta: nada é apagado, cancelado ou criado de novo.',
            'O status atual da consulta (Agendada, Presença confirmada…) — remarcar nunca vira falta nem cancelamento.',
            'O histórico do paciente e as listas de faltas/desmarcações do Painel de Oportunidades.',
          ],
        },
        {
          titulo:
            'O que a remarcação faz ao cair em bloqueio, sobreposição ou fim de semana (regra de 06/12)',
          itens: [
            'NADA é recusado: cair dentro de um bloqueio (do dia inteiro ou de parte do dia, ex.: almoço), sobrepor outro atendimento ativo do mesmo dia (a própria consulta não conflita consigo mesma) ou cair em fim de semana sem desbloqueio NÃO impede a remarcação.',
            'Em todos esses casos a remarcação GRAVA normalmente e o servidor registra no log de auditoria o motivo do aviso ("dia bloqueado na agenda", "sobreposição com o atendimento de...", "fim de semana").',
            'A tela mostra o aviso de "com aviso de agenda" no aviso de confirmação — a recepção fica sabendo e decide se ajusta, sem o sistema travar o trabalho.',
            'Somente uma data ou hora inválida é recusada de verdade (a consulta não pode nascer sem quando).',
          ],
        },
      ],
    },
    {
      titulo: '3.2 Remarcar arrastando com o mouse (arrastar a consulta até o horário livre)',
      paragrafos: [
        'Além do botão "Remarcar", a recepção pode pegar uma consulta com o MOUSE na grade da semana e soltar no horário livre desejado — o dia e o horário mudam sozinhos. É o mesmo movimento de "arrastar um cartão": segura, leva, solta.',
        'O arrasto usa EXATAMENTE a mesma rota da remarcação pelo botão: muda o dia e o horário da MESMA consulta (mesmo id, mesmo status), com as MESMAS regras, os MESMOS avisos (inclusive o "com aviso de agenda" quando cai em bloqueio, sobreposição ou fim de semana) e o MESMO registro no log de auditoria com a ação "remarcou". Nada de novo por baixo — só uma forma mais rápida de fazer a mesma coisa.',
        'O clique simples continua sendo clique: um pequeno movimento do mouse (até 6 pixels) é considerado clique e abre o diálogo normal da consulta. Só um arrasto de verdade (movimento maior) troca a consulta de lugar.',
        'Em tela de TOQUE (celular e tablet), o gesto de arrastar NÃO ativa — de propósito: tocar na consulta abre o diálogo dela, onde a remarcação segue pelo botão "Remarcar". Isso evita que a recepção mova uma consulta sem querer ao rolar a agenda no celular.',
      ],
    },
    {
      titulo:
        '3.3 Editar consulta (procedimento, duração, data e horário — a tela única de mudar o agendamento)',
      paragrafos: [
        'Além do botão "Remarcar" (que só muda dia e horário), o diálogo de uma consulta tem o botão "Editar consulta". É a opção para quando o que muda não é só o quando, mas o QUÊ: trocar o procedimento, alongar ou encurtar o tempo — por exemplo, uma consulta marcada com 30 minutos precisa virar uma de 120 minutos.',
        'No diálogo de edição aparecem: o procedimento/tipo de atendimento (a duração cadastrada dele preenche os minutos sozinha, como no novo agendamento), a duração em minutos (editável à mão, sem travar em múltiplos do tipo), a data e o horário — a tela única de "mudar o agendamento", sem precisar passar por dois diálogos diferentes.',
        'A edição usa a MESMA rota da remarcação: muda a MESMA consulta (mesmo id, mesmo status) — nada é cancelado ou recriado, o histórico do paciente e as listas de faltas do Painel de Oportunidades ficam intactos. Também é RÁPIDA como a remarcação: abre na hora (os avisos são calculados na memória, nenhuma consulta à internet na abertura) e, ao confirmar, a consulta muda na grade na hora (atualização otimista) com a semana recarregada de leve no fundo — a tela inteira NÃO recarrega. UM único aviso de confirmação aparece (sem repetição), dizendo "com aviso de agenda" quando a edição caiu em bloqueio, sobreposição ou fim de semana.',
        'A recepção também edita: os botões do diálogo da consulta (Editar consulta, Remarcar, status) valem para a recepção — não há restrição de cargo para mudar procedimento, duração, data ou horário. Cada edição fica registrada no log de auditoria em nome de quem fez (padrão do log gerado no servidor, Módulo 16).',
      ],
      listas: [
        {
          titulo: 'O que pode mudar na edição',
          itens: [
            'Procedimento/tipo de atendimento — ao escolher, a duração dele preenche os minutos sozinha; dá para ajustar os minutos à mão em seguida.',
            'Duração em minutos — editável manualmente (ex.: 30 → 120), com aviso de erro se o valor não for um número maior que zero.',
            'Data e horário — no mesmo diálogo, com a mesma grade de horários da agenda; o horário de fim é recalculado sozinho pela duração.',
          ],
        },
        {
          titulo: 'O que a edição mantém (igual à remarcação)',
          itens: [
            'O mesmo registro da consulta: nada é apagado, cancelado ou criado de novo.',
            'O status atual da consulta — editar nunca vira falta nem cancelamento.',
            'O histórico do paciente e as listas de faltas/desmarcações do Painel de Oportunidades.',
            'A regra de 06/12: cair em bloqueio, sobreposição ou fim de semana NÃO recusa — a edição grava e o servidor registra o motivo do aviso no log de auditoria. Somente data ou hora inválida é recusada.',
          ],
        },
      ],
    },
    {
      titulo: '3.4 Editar os dados do paciente direto da consulta (botão "Dados do paciente")',
      paragrafos: [
        'No diálogo de uma consulta existe também o botão "Dados do paciente". Ele abre o MESMO formulário de cadastro usado na tela Pacientes — com TODOS os campos editáveis: nome, telefone/WhatsApp, e-mail, data de nascimento, CPF, endereço completo (com busca de CEP), observações, foto, preferência de horário e origem ("como chegou à clínica").',
        'O caso de uso é corrigir o cadastro na hora do atendimento: a recepção vê no diálogo que o celular do paciente mudou, clica em "Dados do paciente", corrige o telefone, aproveita para confirmar endereço e preferência de horário e salva — sem sair da agenda nem abrir a tela de Pacientes.',
        'Ao salvar, o paciente é atualizado no banco de dados e o diálogo da consulta (e a grade inteira) passa a mostrar o dado novo IMEDIATAMENTE, sem recarregar a página — a mesma atualização leve usada pela remarcação e pela edição da consulta. Um único aviso de confirmação aparece, disparado pela página (padrão dos diálogos da agenda). Clicando de novo na mesma consulta, o dado corrigido já está lá.',
        'A permissão segue a regra da tela Pacientes: recepção e admin editam pacientes (o botão não aparece para perfis de somente leitura). Cada gravação passa pelo mesmo caminho da edição de paciente, que registra no log de auditoria em nome de quem fez (Módulo 16).',
      ],
    },
    {
      titulo: '4. Tipos de atendimento: duração e valor preenchendo o horário',
      paragrafos: [
        'A marcação é guiada pelos tipos de atendimento cadastrados em Configurações (ex.: Consulta de Avaliação, Limpeza, Restauração). Cada tipo tem duração em minutos e valor — e é isso que a agenda usa.',
      ],
      listas: [
        {
          titulo: 'O que isso significa na prática',
          itens: [
            'Ao escolher o tipo de atendimento no agendamento, o horário de fim é calculado sozinho pela duração do tipo — ninguém precisa contar minutos na cabeça.',
            'Cada tipo tem também um "Retorno sugerido (dias)": ele alimenta o alerta de retornos do Painel de Oportunidades (pacientes que fizeram um procedimento e estão sem marcar o retorno).',
            'Tipos podem ser criados, editados e desativados em Configurações, por quem tem perfil de administrador.',
          ],
        },
      ],
    },
    {
      titulo: '5. Bloqueios de agenda',
      paragrafos: [
        'Além das consultas, a agenda aceita bloqueios: períodos em que não se pode marcar nada (ex.: almoço, reunião, treinamento, falta prevista). Um bloqueio aparece na grade da semana como uma faixa distinta das consultas.',
      ],
      listas: [
        {
          titulo: 'Como funciona',
          itens: [
            'Somente o administrador cria e remove bloqueios.',
            'O bloqueio tem data, horário de início e de fim, e uma descrição do motivo.',
            'O bloqueio aparece na grade e o aplicativo mostra o aviso quando uma marcação cai dentro dele, mas NÃO impede: tentar salvar (agendar, editar ou remarcar) uma consulta que caia dentro do bloqueio GRAVA a consulta e o servidor registra o aviso no log ("dia bloqueado na agenda") — mesmo pela interface de programação (regra da clínica desde 06/12: a agenda avisa, não recusa).',
            'Bloqueio de dia inteiro cobre a data completa; bloqueio de parte do dia (ex.: 12h às 13h) cobre exatamente essa faixa — marcação que caia nela recebe o aviso, e grava (ver acima).',
            'A recepção vê os bloqueios na grade, mas não pode criá-los nem removê-los.',
          ],
        },
      ],
    },
    {
      titulo: '6. Dia inteiro e fins de semana',
      paragrafos: [
        'Além de consultas com hora marcada, a agenda suporta compromissos de "dia inteiro", que aparecem no topo da coluna do dia, fora da grade de horários.',
      ],
      listas: [
        {
          titulo: 'Regras',
          itens: [
            'Compromisso de dia inteiro ocupa o dia sem horário específico — útil para eventos, folgas e compromissos externos.',
            'Sábado e domingo começam bloqueados por padrão: a clínica não atende, e o sistema mostra o aviso "fim de semana" quando alguém marca nesses dias — a marcação GRAVA normalmente e o servidor registra o aviso no log (regra da clínica desde 06/12: avisa e grava, não recusa).',
            'A clínica pode desbloquear uma data específica do fim de semana criando, na agenda, o registro de desbloqueio do dia: com ele, o sábado/domingo daquele dia aceita marcação normalmente.',
            'Se a clínica quiser atender em um fim de dia específico, o bloqueio do dia pode ser ajustado pelas pessoas com perfil de administrador.',
          ],
        },
      ],
    },
    {
      titulo: '7. Aniversariante do dia e consulta perto do aniversário (novo em 2026)',
      paragrafos: [
        'A agenda olha a data de nascimento dos pacientes e cria dois avisos automáticos — nenhum deles precisa de ação da recepção para funcionar.',
      ],
      listas: [
        {
          titulo: 'Aniversariante do dia',
          itens: [
            'O paciente que faz aniversário no dia fica em destaque dourado na coluna do dia em que tem consulta.',
            'No painel de aniversariantes, a linha do aniversariante do dia mantém o fundo e a borda dourados, com o TEXTO em escuro (contraste corrigido na v0.0.282 — antes o texto branco sobre o dourado ficava ilegível). Avatares, selo de "já recebeu" e botão de WhatsApp seguem iguais nas três faixas (passaram, hoje e próximos).',
            'A etiqueta de aniversário acompanha a consulta na grade e no resumo.',
            'Se o aniversariante do dia não tiver consulta marcada, o sistema avisa — oportunidade de parabenizar e tentar o retorno.',
          ],
        },
        {
          titulo: 'Consulta perto do aniversário (3 a 7 dias antes)',
          itens: [
            'Quando uma consulta marcada acontece de 3 a 7 dias antes do aniversário do paciente, um cartão de aviso surge na agenda com o nome da pessoa e a data do aniversário.',
            'Ao abrir a consulta, um aviso âmbar dentro do diálogo repete a informação para quem está ligando/confirmando.',
            'Funciona para admin e recepção, sem configuração.',
          ],
        },
      ],
    },
    {
      titulo: '8. Marcar "Realizada" e o diálogo "Depois / Abrir prontuário"',
      paragrafos: [
        'Marcar que o atendimento aconteceu é o fechamento do ciclo da consulta. Quando isso é feito por um administrador, o sistema oferece encadear o próximo passo.',
      ],
      listas: [
        {
          titulo: 'Fluxo',
          itens: [
            'Na consulta, mude o status para "Realizada" (ou use o botão rápido no resumo).',
            'Para o admin, um diálogo abre em seguida com duas opções: "Depois" (só fecha a consulta) ou "Abrir prontuário" (vai direto para a evolução do paciente naquele dia).',
            'Para a recepção, a consulta fica marcada como realizada e o registro do atendimento fica para o dentista.',
            'Consultas realizadas alimentam o relatório de retornos (Painel de Oportunidades) conforme o "Retorno sugerido (dias)" do tipo de atendimento.',
          ],
        },
      ],
    },
    {
      titulo: '9. Lembretes e mensagens ligadas à agenda',
      paragrafos: [
        'A tela "Lembretes" trabalha junto com a agenda: lista as consultas dos próximos dias separadas por paciente, com o texto de lembrete pronto para enviar por WhatsApp ou copiar. O texto padrão é configurável em Configurações > Mensagens. O envio é manual (a recepção decide quando enviar), e cada envio fica registrado.',
      ],
    },
  ],
}
