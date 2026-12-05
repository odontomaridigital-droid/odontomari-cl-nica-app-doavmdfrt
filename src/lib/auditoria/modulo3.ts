// Conteúdo funcional do documento de auditoria — Módulo 3: Pacientes.
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Módulo 3 — Pacientes',
  mod: 'modulo3-pacientes',
  secoes: [
    {
      titulo: '1. Lista de pacientes e busca',
      paragrafos: [
        'A tela "Pacientes" mostra a lista completa da base da clínica, com foto (quando houver), nome, telefone e os atalhos principais. É o ponto de partida para consultar, editar ou abrir o prontuário de alguém.',
      ],
      listas: [
        {
          titulo: 'Busca',
          itens: [
            'A busca aceita nome E telefone — dá para achar o paciente digitando parte do nome ou os números do telefone.',
            'A busca ignora acentos e maiúsculas/minúsculas: "maria" acha "Maria", "José" acha "jose".',
            'O resultado atualiza enquanto se digita, sem precisar apertar Enter.',
          ],
        },
        {
          titulo: 'Em cada linha da lista',
          itens: [
            'Foto do paciente (ou as iniciais, se não houver foto).',
            'Telefone formatado, com atalho direto para WhatsApp quando o número é celular.',
            'Botão para abrir o prontuário do paciente.',
            'Botões de editar e (para admin) excluir.',
          ],
        },
        {
          titulo: 'Novo paciente',
          itens: [
            'O botão "Novo paciente" no topo abre o cadastro em branco.',
            'Também é possível cadastrar um paciente no meio do fluxo de agendamento, sem sair da agenda.',
          ],
        },
      ],
    },
    {
      titulo: '2. Cadastro completo',
      paragrafos: [
        'O cadastro reúne os dados de contato e as informações que a clínica usa para atender bem. Todos os campos têm rótulo; os essenciais são obrigatórios.',
      ],
      listas: [
        {
          titulo: 'Dados de contato',
          itens: [
            'Nome completo (obrigatório).',
            'Telefone (formato brasileiro) e e-mail, se houver.',
            'Endereço com CEP: ao digitar o CEP, rua/bairro/cidade/UF são preenchidos automaticamente pela busca de endereço.',
          ],
        },
        {
          titulo: 'Data de nascimento',
          itens: [
            'Campo de data próprio; alimenta o aniversariante do dia na Agenda, os avisos de "consulta perto do aniversário" e os parabéns do Painel de Oportunidades.',
          ],
        },
        {
          titulo: 'Foto do paciente',
          itens: [
            'Upload de foto direto do computador ou da câmera do celular.',
            'A foto é comprimida automaticamente antes de ser gravada, para não pesar na lista e no prontuário.',
            'Aparece na lista, no prontuário e nos diálogos da consulta.',
          ],
        },
        {
          titulo: 'Origem / "Como chegou até nós"',
          itens: [
            'Campo de seleção com as origens que a clínica usa (ex.: Indicação, Instagram, Google, Placa na rua, Paciente antigo) + opção "Outro" com complemento livre para escrever o detalhe.',
            'Alimenta o relatório "Origem dos pacientes" do Painel de Oportunidades, que mostra de onde vêm os pacientes da clínica e o percentual de cada origem (quem não tem origem preenchida entra em "Não informado").',
          ],
        },
        {
          titulo: 'Preferência de horário de atendimento',
          itens: [
            'Tipo de preferência (ex.: "Manhã", "Tarde", "Noite", "Sem preferência") + faixa de horário desejada + observação livre (ex.: "só às terças", "melhor depois das 18h").',
            'Serve de guia na hora de agendar: a recepção vê a preferência antes de marcar.',
          ],
        },
      ],
    },
    {
      titulo: '3. Editar paciente',
      paragrafos: [
        'Admin e recepção podem editar qualquer dado do cadastro. Ao salvar, a alteração fica registrada no log de auditoria em nome de quem fez. A foto pode ser trocada a qualquer momento pela mesma tela.',
      ],
    },
    {
      titulo: '4. Exclusão com motivo obrigatório (só admin)',
      paragrafos: [
        'Excluir paciente é uma ação séria e protegida: só o administrador pode fazer, e o sistema exige um motivo — sem motivo, não exclui.',
      ],
      listas: [
        {
          titulo: 'Fluxo da exclusão',
          itens: [
            'Na lista de pacientes, o admin toca no botão de excluir.',
            'O sistema pede o motivo, oferecendo sugestões de 1 toque: "Pedido do paciente", "Mudou de cidade", "Desistiu do tratamento", "Falecimento", "Cadastro duplicado" — ou um motivo livre digitado.',
            'Sem motivo escolhido ou digitado, o botão de confirmar não libera.',
            'Confirmado, o paciente sai da lista e o registro da exclusão (quem, quando e o motivo) vai para o Log de Auditoria, onde aparece com destaque em faixa vermelha.',
            'A recepção não vê o botão de excluir.',
          ],
        },
      ],
    },
    {
      titulo: '5. Atalho para o prontuário',
      paragrafos: [
        'Cada paciente tem, na lista e no cadastro, o caminho direto para o prontuário (histórico de consultas, evolução, anexos, Planejamentos de Tratamento, anamneses, receituários, documentos e financeiro). Um toque leva à ficha completa, sem buscas repetidas.',
      ],
    },
    {
      titulo: '6. Onde os dados do paciente aparecem no sistema',
      paragrafos: [
        'O cadastro alimenta automaticamente todo o resto do sistema — nada precisa ser digitado duas vezes:',
      ],
      listas: [
        {
          titulo: 'Integrações automáticas',
          itens: [
            'Agenda: nome, foto e aniversário aparecem nas consultas; preferência de horário guia o agendamento.',
            'Lembretes e mensagens: nome, telefone e aniversário preenchem os textos prontos de WhatsApp.',
            'Painel de Oportunidades: origem, faltas, retornos e aniversários são calculados a partir do cadastro.',
            'Planejamento de Tratamento e financeiro: os lançamentos ficam vinculados ao paciente e aparecem no prontuário.',
          ],
        },
      ],
    },
  ],
}
