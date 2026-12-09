// Módulo 17 da auditoria funcional: Mobile / PWA.
// Nível funcional somente: nada de nomes de arquivos, coleções ou código.
// Nomenclatura da usuária: nunca "orçamento" (é Planejamento de Tratamento) e
// nunca "receita" como valor financeiro (é Recebimento).
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Módulo 17 — Versão Mobile (App Instalado)',
  mod: 'modulo-17-mobile-pwa',
  secoes: [
    {
      titulo: 'Visão geral',
      paragrafos: [
        'O Odontomari funciona inteiro no celular: todas as telas do computador — Agenda, Pacientes, Prontuário, Planejamentos de Tratamento, Financeiro, Lembretes, Oportunidades, Marketing, Esterilização, Recibos e Importação — são as mesmas, adaptadas para tela pequena, com o mesmo login e os mesmos dados em tempo real. Não existe um "app paralelo" com informação diferente: é o mesmo sistema.',
        'A instalação é feita pelo próprio navegador, sem loja de aplicativos (nada de App Store ou Play Store): no celular, aberto o endereço do sistema no navegador, usa-se a opção "Adicionar à tela inicial" e o Odontomari passa a abrir como um aplicativo próprio, com ícone e tela cheia, como qualquer app do telefone.',
        'O sistema se atualiza sozinho: quando uma versão nova é publicada, o app instalado no celular detecta e se atualiza na próxima abertura — não é preciso reinstalar nem limpar o navegador, o que evita o problema antigo de continuar vendo uma versão antiga.',
      ],
    },
    {
      titulo: 'O que muda do desktop para o celular',
      paragrafos: [
        'No celular a navegação e o aproveitamento de tela mudam, mas o conteúdo é o mesmo:',
      ],
      listas: [
        {
          titulo: 'Adaptações do celular',
          itens: [
            'Menu: em vez da barra lateral fixa do computador, o topo tem o menu hambúrguer, que abre a lista completa de telas respeitando o perfil logado (administrador ou recepção) e mostra o perfil ativo abaixo da logo.',
            'Rolagem interna do menu (v0.0.288): quando a lista de telas é maior que a altura disponível, ela rola DENTRO do próprio menu, sem empurrar nem esconder o restante; a altura do menu é calculada para caber na tela, descontando o topo e a barra inferior de atalhos.',
            'Sair fixo no rodapé do menu (v0.0.288): o botão "Sair" fica num bloco fixo na base do menu, fora da área que rola, sempre visível e nunca escondido atrás da barra inferior.',
            'Versão do app no menu do celular: o número da versão aparece em texto pequeno e discreto logo abaixo do "Sair", igual ao rodapé do menu lateral do computador. A mesma versão aparece na tela de entrada.',
            'Sem selo de terceiros: nenhuma tela mostra o aviso flutuante "Criado com o Skip" (que antes ficava sobre a barra inferior no celular). O selo é escondido por regra de estilo (CSS) da própria clínica, ignorando o que o serviço externo injeta na página — nenhum método interno do navegador é alterado. (O texto antes dizia que um "ajuste de inicialização" removia o selo: esse ajuste foi removido em 08/12/2026 porque quebrava a abertura do sistema depois do login. Corrigido em 09/12/2026.)',
            'Barra inferior de atalhos: quatro botões fixos no rodapé — Agenda, Agendar, Pacientes e Lembretes — para o uso mais frequente da recepção em um toque.',
            'Cabeçalho compacto: logo, slogan e perfil do usuário acompanham a rolagem, sempre visíveis no topo.',
            'Listas e cards: as tabelas largas do computador viram empilhamentos de cartões, que ocupam a largura da tela — na Agenda, cada dia é uma coluna única rolável; na busca de pacientes, os resultados em cards de tela cheia abrem o prontuário no toque.',
            'Diálogos e formulários: os mesmos do computador, com campos e botões dimensionados para toque.',
          ],
        },
      ],
    },
    {
      titulo: 'Uso operacional no celular',
      paragrafos: [
        'O fluxo do dia a dia no celular é o mesmo do computador: a recepção agenda e remarca na Agenda, consulta e edita pacientes na busca com filtros, abre o Prontuário do paciente (com Odontograma, anamnese, anexos e Planejamento de Tratamento), envia lembretes de WhatsApp e registra recebimentos.',
        'Aves de conexão: quando o celular perde a internet, um indicador no topo da tela avisa que o sistema está offline — o app continua abrindo o que já está carregado e volta a sincronizar quando a conexão retorna. As ações que exigem rede (gravar, enviar mensagem) devem ser repetidas quando o indicador sumir.',
        'Sessão e segurança: o login no celular é o mesmo do computador — administrador e recepção veem exatamente as mesmas telas permitidas ao seu perfil — e o botão "Sair" encerra a sessão no aparelho.',
      ],
    },
    {
      titulo: 'Desempenho — abertura leve e listas grandes',
      paragrafos: [
        'CARREGAMENTO SOB DEMANDA (concluído — item Q3 do Plano de Correções): o aplicativo não carrega mais todas as telas de uma vez na abertura. Cada tela é baixada pelo navegador só no momento em que é aberta e fica guardada para as visitas seguintes; enquanto o bloco chega, aparece o aviso "Carregando tela..." no lugar do conteúdo. A tela inicial (painel) continua vindo junto com a base do sistema, para o primeiro abrir ser imediato. Em celular com sinal fraco, quem abre o sistema não baixa mais o peso das bibliotecas de PDF, planilha e gráficos das telas que não vai usar.',
        'LISTAS GRANDES (concluído com limitação registrada — item Q4 do Plano de Correções): 1) os Logs de Auditoria são entregues pelo servidor em blocos de 30 registros, com navegação de página — a tela nunca carrega o histórico inteiro. 2) Na tela de Pacientes, a exibição é POR BLOCOS de 60 cartões, com botão "Carregar mais pacientes" ao fim — a navegação fica leve desde o primeiro abrir; a contagem e a busca (sem acento) continuam considerando TODA a lista, sem mudança de comportamento.',
        'LIMITAÇÃO REGISTRADA (Financeiro e Agenda): em Contas a Receber, Contas a Pagar e na Agenda, a lista segue carregada INTEIRA, por decisão documentada — os totais de resumo (abertas, atrasadas, pagas) e a busca sem acento são calculados no aplicativo sobre a lista completa, e o filtro do servidor não ignora acento nem calcula esses totais; paginar por lá quebraria totais e busca. Enquanto a clínica tiver milhares — e não dezenas de milhares — de registros, a navegação segue fluida; quando esse volume chegar, os resumos precisarão primeiro migrar para o servidor, e só então essas listas poderão ser paginadas.',
      ],
    },
    {
      titulo: 'Pendências conhecidas de layout no celular',
      paragrafos: [
        'Esta seção existe para o auditor saber o que AINDA não está resolvido — um documento que só descreve o que funciona não serve para auditar. Os dois itens abaixo foram medidos em tela de 393 px e confirmados também no sistema publicado; não são hipótese.',
      ],
      listas: [
        {
          titulo: 'Medido em 09/12/2026 (aguardando correção)',
          itens: [
            'Tela de Configurações: a barra com as 12 abas não quebra linha nem rola, e a página inteira passa da largura da tela (medido: 1.432 px de conteúdo para 393 px de tela). No celular, abas do fim da barra ficam fora do alcance.',
            'Tela de Recibos e IR: a página passa da largura da tela (medido: 439 px de conteúdo para 393 px).',
            'Correção prevista: quebra ou rolagem na barra de abas e ajuste do bloco de recibos. Não foi feita ainda — fica registrada aqui para não se perder.',
          ],
        },
      ],
    },
  ],
}
