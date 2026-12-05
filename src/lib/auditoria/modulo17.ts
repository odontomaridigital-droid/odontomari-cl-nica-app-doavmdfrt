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
  ],
}
