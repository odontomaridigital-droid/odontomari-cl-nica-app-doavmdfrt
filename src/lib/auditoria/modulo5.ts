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
  ],
}
