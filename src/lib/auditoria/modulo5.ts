// Módulo 5 da auditoria funcional: Odontograma.
// Nível funcional somente: nada de nomes de arquivos, coleções ou código.
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Módulo 5 — Odontograma',
  mod: 'modulo-5-odontograma',
  secoes: [
    {
      titulo: 'Visão geral',
      paragrafos: [
        'O Odontograma é o registro visual da situação bucal do paciente: um mapa com os 32 dentes permanentes, em que cada dente é marcado com a condição encontrada (sadio, carie, restaurado, extraído, implante, prótese, em tratamento, ausente e outras). Ele aparece em dois lugares: uma aba dentro do Prontuário do paciente, para consultar e registrar; e uma tela própria de análise, acessada pelo ícone ao lado do nome do paciente no prontuário, que mostra a visão completa com histórico e resumo.',
        'O objetivo é que a dentista veja, de relance, o histórico de cada dente — o que foi feito, quando e por quê — sem precisar ler todo o texto do prontuário.',
      ],
    },
    {
      titulo: 'Acesso e perfis',
      paragrafos: [
        'O Odontograma é acessível a administrador e recepção. Somente leitura: consultou, pode ver o mapa e o histórico. Escrever registros novos é papel da dentista (administrador), que é a única usuária do consultório no papel clínico.',
        'A tela própria de análise abre pelo ícone ao lado do nome do paciente dentro do prontuário — não é um caminho solto no menu, sempre a partir de um paciente.',
      ],
    },
    {
      titulo: 'Como marcar um dente',
      paragrafos: ['O registro acontece sempre a partir do mapa, dente por dente:'],
      listas: [
        {
          titulo: 'Passo a passo do registro',
          itens: [
            'Clica no dente desejado no mapa (todos os 32 dentes estão sempre visíveis, organizados por quadrante superior e inferior).',
            'Abre um diálogo de registro para aquele dente, mostrando o histórico dele.',
            'Escolhe a condição (carie, restaurado, extraído etc.) e, quando a condição envolve faces, escolhe a face do dente (oclusal, mesial, distal, vestibular, lingual/palatina).',
            'Escreve a descrição do que foi feito ou encontrado — é esse texto que alimenta a linha do histórico.',
            'Grava: o dente muda de cor no mapa conforme a condição, e a linha nova entra no histórico do dente.',
          ],
        },
        {
          titulo: 'O que a tela de análise mostra',
          itens: [
            'O mapa completo com cores por condição — dente sadio, dente com problema, dente tratado e dente ausente ficam visualmente distintos.',
            'O resumo por condição: quantos dentes em cada situação (carie, restaurado, extraído etc.).',
            'O histórico de eventos por dente: cada registro com data, condição, face, status (ativo, resolvido ou corrigido) e de onde veio (registro manual do odontograma, prontuário ou planejamento).',
            'A possibilidade de editar o status de um evento do histórico — marcar um tratamento como resolvido, por exemplo, ou corrigir um registro errado.',
          ],
        },
      ],
    },
    {
      titulo: 'Histórico construído a partir do prontuário',
      paragrafos: [
        'Além dos registros feitos direto no odontograma, o histórico de cada dente é construído também a partir do texto dos atendimentos do prontuário: o sistema reconhece no texto quando um dente é citado e associa o evento ao dente, com a condição inferida do que foi escrito. Assim, atendimentos antigos registrados só em texto também aparecem na linha do tempo do dente.',
        'Registros vindos do texto do prontuário podem ter o status ajustado (resolvido, corrigido) para o mapa refletir a realidade atual do paciente.',
      ],
    },
    {
      titulo: 'Resumo por condição',
      paragrafos: [
        'A tela traz a contagem de dentes por condição, para o resumo da consulta: quantos dentes com carie, quantos restaurados, quantos extraídos, quantos com implante ou prótese. É o panorama que a dentista usa para explicar o quadro ao paciente e decidir o que entra no Planejamento de Tratamento.',
      ],
    },
    {
      titulo: 'Faces do dente e Classe de Black (restaurações)',
      paragrafos: [
        'Quando o procedimento planejado para um dente envolve faces (uma restauração, por exemplo), o registro pede QUAIS faces do dente são afetadas. A escolha é feita numa cruz de faces desenhada sobre o próprio dente no mapa: cada braço da cruz é uma face, e marcar ou desmarcar é um toque no braço.',
      ],
      listas: [
        {
          titulo: 'Como a cruz funciona',
          itens: [
            'As quatro faces principais ficam nos braços da cruz: Mesial (a face entre o dente e o vizinho da frente), Distal (entre o dente e o vizinho de trás), Vestibular (a face da bochecha/lábio) e Lingual/Palatina (a face da língua ou do palato).',
            'A face central da cruz muda conforme o dente: nos dentes da frente chama-se Incisal (a borda que corta) e nos dentes de trás Oclusal (a superfície que mastiga) — o sistema ajusta o nome sozinho pelo quadrante do dente, sem a dentista precisar escolher.',
            'O botão "Cervical" (a face junto à gengiva) fica FORA da cruz, como um marcador avulso ao lado, porque não é uma face de mastigação nem de contato — é marcado em separado quando o problema está junto da gengiva.',
            'A face só é pedida quando o procedimento realmente exige: procedimento de dente inteiro (extração, implante) ou de superfície que não se divide em faces não abre a cruz.',
          ],
        },
        {
          titulo: 'Classe de Black sugerida',
          itens: [
            'A partir das faces marcadas, o sistema SUGERE automaticamente a Classe de Black da restauração (de I a VI — a classificação clássica de onde o dente foi comprometido): restauração só na oclusal/incisal sugere Classe I, nas faces de contato (mesial/distal) sem a oclusal sugere Classe III nos dentes da frente e Classe II nos de trás, com a vestibular/lingual entra Classe IV ou V, e assim por diante.',
            'A sugestão vem JÁ SELECIONADA, mas é EDITÁVEL antes de confirmar: a dentista pode trocar a classe quando o caso clínico pede — a escolha dela é a que fica gravada.',
            'O sistema também mostra a contagem do tipo de restauração: SIMPLES (uma face), COMPOSTA (duas faces) ou COMPLEXA (três ou mais faces) — a mesma conta que o plano de tratamento usa para precificar restaurações maiores.',
          ],
        },
      ],
    },
    {
      titulo: 'Busca de procedimento no menu do dente',
      paragrafos: [
        'Ao clicar num dente, o menu de registro traz a busca de procedimento do catálogo da clínica: a dentista digita parte do nome (ex.: "restau") e a lista filtra enquanto se digita, para achar o procedimento sem percorrer a lista inteira.',
        'Correção entregue na v0.0.393: a busca NÃO funcionava quando o menu era aberto pelo clique no dente (só funcionava pela busca avulsa, fora do dente) — digitava-se e nada era filtrado. Corrigido: o filtro funciona pelas duas portas, pelo clique no dente e pela busca direta. Verificado pela usuária no Paciente Teste.',
      ],
    },
    {
      titulo: 'Como o dente e as faces aparecem (telas internas e PDF)',
      paragrafos: [
        'Quando um dente tem faces planejadas ou concluídas, o mapa PINTA as faces marcadas com a cor de status daquele registro (planejado, em tratamento, concluído etc.) — o dente não é pintado inteiro de uma cor só: a pinta segue exatamente as faces escolhidas na cruz, de modo que se vê no mapa, de relance, que a restauração do dente 16 é mesial-oclusal-distal e não só o dente "com algo".',
        'Nas telas internas (histórico do dente, itens do planejamento, detalhes do registro), a informação aparece resumida no formato "16 MOD (Classe II)": o número do dente, as siglas das faces (M = mesial, O = oclusal, D = distal, e assim por diante) e a Classe de Black entre parênteses.',
        'No PDF do Planejamento de Tratamento — o documento impresso ou enviado ao paciente — a exibição é SÓ "16 MOD", sem a Classe entre parênteses: a classe é classificação interna de trabalho da dentista e não entra no documento que o paciente lê.',
      ],
    },
  ],
}
