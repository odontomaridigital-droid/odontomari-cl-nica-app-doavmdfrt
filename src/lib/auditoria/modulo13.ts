// Módulo 13 da auditoria funcional: Importação.
// Nível funcional somente: nada de nomes de arquivos, coleções ou código.
// Nomenclatura da usuária: nunca "orçamento" (é Planejamento de Tratamento) e
// nunca "receita" como valor financeiro (é Recebimento).
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Módulo 13 — Importação de Planilha',
  mod: 'modulo-13-importacao',
  secoes: [
    {
      titulo: 'Visão geral e quem acessa',
      paragrafos: [
        'A Importação de Planilha é a porta de entrada dos dados vindos do sistema antigo (Dentista Organizado): a usuária exporta a planilha do sistema anterior e traz pacientes, consultas e Planejamentos de Tratamento (com o detalhamento dos itens) para dentro do aplicativo, sem digitação manual.',
        'O acesso é restrito ao perfil Administrador: no menu lateral a opção só aparece para o administrador, e quem tenta abrir a tela por outro caminho recebe "Área restrita ao administrador" e é devolvido para a Agenda.',
        'O arquivo é lido dentro do próprio navegador: nada é gravado até a confirmação final do assistente, e a tela avisa isso no primeiro passo. A gravação mostra uma barra de progresso (quantas linhas foram feitas do total) e roda linha a linha, com controle de duplicidade a cada registro.',
      ],
    },
    {
      titulo: 'O assistente em 5 passos',
      paragrafos: [
        'A tela é um assistente numerado — Arquivo, Aba, Mapeamento, Prévia e Resultado — em que cada passo só avança quando o anterior está pronto:',
      ],
      listas: [
        {
          titulo: 'Passos do assistente',
          itens: [
            'Passo 1 — Arquivo: escolha do arquivo da planilha (formato .xlsx). Uma marcação "sugerida" destaca a aba que mais se parece com os dados do sistema antigo.',
            'Passo 2 — Aba: a planilha pode ter várias abas e a tela lista todas com o número de linhas e de colunas de cada uma; a usuária escolhe qual importar naquela rodada.',
            'Passo 3 — Mapeamento: coluna a coluna, o app sugere para qual campo do cadastro cada coluna da planilha vai (nome, telefone, data de nascimento, procedimento etc.), com a possibilidade de guardar colunas sem campo próprio em "extras" do registro (nada é perdido) ou ignorar. As abas de Consultas e de Itens do Planejamento do Dentista Organizado são reconhecidas e convertidas por posição própria, com aviso verde/azul explicando o que está sendo feito — inclusive o alerta de importar a aba de itens EM VEZ da aba de planejamentos, para não duplicar.',
            'Passo 4 — Prévia: as primeiras linhas convertidas aparecem com etiqueta "ok" ou com o número de problemas e a lista do que está errado em cada uma (ex.: campo obrigatório vazio, data inválida). Linhas com problema não são gravadas.',
            'Passo 5 — Resultado: resumo final com quantos registros foram criados, quantos atualizados e quantos pulados, com os motivos dos pulos listados e o botão para abrir a lista de Pacientes logo em seguida.',
          ],
        },
      ],
    },
    {
      titulo: 'O que pode ser importado',
      paragrafos: ['Cada rodada importa um tipo de informação, escolhido no seletor do passo 3:'],
      listas: [
        {
          titulo: 'Tipos de importação',
          itens: [
            'Pacientes: o cadastro completo do sistema antigo, com nome, telefone, data de nascimento, e guarda em extras o que não tiver campo próprio.',
            'Consultas: a aba de consultas do sistema antigo, lida por posição fixa — a data e a hora vêm juntas numa única coluna ("14/03/2022 - 09:50") e são separadas automaticamente, o nome do paciente é lido da coluna certa (que no arquivo original também trazia o nome da dentista) e o status é convertido para o status do app (realizada, faltou, cancelada). Linhas sem data legível são descartadas e a quantidade é mostrada na prévia.',
            'Itens do Planejamento de Tratamento: a aba que traz o detalhamento de cada planejamento (procedimento, dente, face e valor). As linhas são agrupadas por planejamento e cada grupo vira um registro completo, com todos os itens dentro — não é preciso importar a aba resumo.',
          ],
        },
      ],
    },
    {
      titulo: 'Deduplicação: o que acontece ao reimportar',
      paragrafos: [
        'Ao importar pacientes, o app carrega a lista de pacientes já existentes e compara linha a linha antes de gravar: quando a pessoa já existe, o registro existente é ATUALIZADO com os dados da planilha em vez de criar um segundo cadastro — e o mesmo paciente nunca fica duplicado por reimportar a planilha atualizada.',
        'Isso torna a importação idempotente no dia a dia: a usuária pode reexportar a planilha do sistema antigo com dados novos ou corrigidos e rodar a importação de novo; quem já existe é atualizado, quem é novo é criado e quem não pôde ser gravado por problema de dado é pulado e contado no resumo final.',
        'Registros vinculados (consultas e planejamentos) seguem a mesma lógica de ligação por referência do paciente: a gravação busca o paciente correspondente já importado para amarrar o registro à pessoa certa, em vez de recriar cadastros paralelos.',
      ],
    },
    {
      titulo: 'O que conferir depois da importação',
      paragrafos: [
        'A importação grava direto no cadastro real da clínica, e a tela pede uma confirmação explícita antes ("Esta ação grava no banco real da clínica"). Depois de uma rodada, a usuária deve conferir:',
      ],
      listas: [
        {
          titulo: 'Conferências recomendadas',
          itens: [
            'No resumo final: se houve "pulados", ler os motivos listados — são dados que a planilha trouxe incompletos ou ilegíveis e precisam de correção na planilha (ou cadastro manual).',
            'Na lista de Pacientes: conferir a contagem, a formatação de telefones e datas e a ausência de duplicados (o mesmo nome/CPF duas vezes).',
            'Na Agenda: conferir que as consultas importadas caíram nos dias e horas certos e com o status correto.',
            'Nos Planejamentos de Tratamento: abrir alguns e conferir que os itens (procedimento, dente, valor) vieram completos e que o paciente está vinculado.',
            'Se algo saiu errado: corrigir na planilha e reimportar — como quem já existe é atualizado, a nova rodada conserta os dados em vez de duplicá-los.',
          ],
        },
      ],
    },
  ],
}
