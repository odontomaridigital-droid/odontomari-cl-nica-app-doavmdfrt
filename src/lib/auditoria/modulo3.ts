// Conteúdo funcional do documento de auditoria — Módulo 3: Pacientes.
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Módulo 3 — Pacientes',
  mod: 'modulo3-pacientes',
  secoes: [
    {
      titulo: '1. Lista de pacientes e busca',
      paragrafos: [
        'A tela "Pacientes" mostra a lista completa da base da clínica em cartões de DUAS COLUNAS, cada um com foto (ou iniciais), nome, telefone, data de nascimento e e-mail quando houver, além da data do último atendimento. É o ponto de partida para consultar, editar ou abrir o prontuário de alguém.',
      ],
      listas: [
        {
          titulo: 'Busca',
          itens: [
            'A busca aceita nome E telefone — dá para achar o paciente digitando parte do nome ou os números do telefone.',
            'A busca ignora acentos e maiúsculas/minúsculas: "maria" acha "Maria", "jose" acha "José" (item C7 do Plano de Correções, CONCLUÍDO).',
            'A busca é um FILTRO LOCAL: o texto digitado é comparado com a lista de pacientes já aberta no próprio aplicativo, depois de tirar os acentos dos dois lados — nunca é enviado como filtro ao servidor. Por isso caracteres especiais (aspas, parênteses, símbolos) não quebram a busca e nada da base é exposto por ela.',
            'O MESMO comportamento vale em todos os campos de busca de paciente do sistema: Novo Agendamento, Contas a Receber, planejamentos, mensagens e diálogos da consulta — todo campo que usa o componente padrão de busca com lista normaliza acentos da mesma forma.',
            'O resultado atualiza enquanto se digita, sem precisar apertar Enter.',
          ],
        },
        {
          titulo: 'Em cada linha da lista',
          itens: [
            'Foto do paciente (ou as iniciais, se não houver foto) — carregada de forma PROTEGIDA: o arquivo só abre com um token de acesso da sessão autenticada, buscado pelo próprio aplicativo; enquanto ele chega, aparece um indicador de carregamento no lugar da foto.',
            'Telefone formatado, com atalho direto para WhatsApp quando o número é celular.',
            'Botão para abrir o prontuário do paciente.',
            'Botão para agendar consulta para o paciente (vai ao Novo Agendamento com o nome já preenchido).',
            'Botão de editar.',
            'Tocar no card também abre o prontuário. Restaurado na v0.0.281: o visual da lista voltou ao layout de cards em duas colunas aprovado pela clínica — avatar com iniciais, telefone, data de nascimento e e-mail no card; rodapé com "Último atendimento", o link "Abrir Prontuário & Histórico" e o botão "Agendar Consulta"; os ícones de editar e arquivar ficam no canto superior direito, fora do clique do card.',
            'Rodapé "Último atendimento" (corrigido na v0.0.282): mostra a data da última consulta que o paciente realmente TEVE — consultas realizadas e também as antigas marcadas como "agendada"/"confirmada" cuja data já passou (o histórico importado do sistema anterior veio com status "agendada" mesmo para atendimentos que aconteceram). Faltas e cancelamentos NÃO contam como atendimento, e quem nunca foi atendido mostra "—". O cálculo é feito em uma única busca no servidor, sem pesar a abertura da lista.',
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
            'Aparece na lista, no prontuário e nos diálogos da consulta — sempre por acesso protegido, com token da sessão autenticada (sem link aberto: quem tiver o endereço do arquivo, sem login, não abre).',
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
        {
          titulo: 'Convênio e dados clínicos (seção recolhível — v0.0.303)',
          itens: [
            'Seção RECOLHÍVEL no fim do cadastro, FECHADA por padrão: o cadastro rápido (nome + telefone) continua levando menos de 1 minuto — os blocos abaixo só são preenchidos quando a clínica precisa.',
            'Bloco CONVÊNIO (ajuste v0.0.307): o seletor de convênio está SEMPRE VISÍVEL na seção, sem nenhum checkbox "Possui convênio" — já vem preenchido com "Particular" e a clínica só mexe nele quando o paciente TEM plano. Os dados do plano (número da carteirinha, titular, número ANS e número do contrato) SÓ aparecem quando o convênio escolhido é diferente de "Particular"; ao voltar o seletor para "Particular", os campos do plano são LIMPOS ao salvar — nada de convênio sobrando em paciente particular.',
            'Regra do convênio padrão (ajuste v0.0.306, pedido da clínica): TODO paciente é tratado como "Particular" por padrão — o seletor do bloco já vem preenchido com Particular ao abrir o cadastro novo, e paciente já existente sem convênio definido é exibido como Particular. NÃO existe a opção "Não informado" em nenhuma lista, filtro ou exibição de convênio no sistema.',
            'Bloco RESPONSÁVEL (ajuste v0.0.307): NÃO existe mais o checkbox "Menor de idade" — o sistema CALCULA pela DATA DE NASCIMENTO: menos de 18 anos hoje, o bloco aparece e é OBRIGATÓRIO (nome do responsável obrigatório, mais CPF, telefone e parentesco). Sem data de nascimento preenchida, o bloco NÃO aparece e o responsável não é exigido. Ao completar 18 anos, o paciente vira adulto AUTOMATICAMENTE — o responsável deixa de ser exigido sem ninguém editar o cadastro, e os campos limpam no próximo salvamento. Paciente do comportamento antigo com a flag "menor de idade" gravada e sem data de nascimento continua tratado como menor (a data, quando existe, tem prioridade sobre a flag).',
            'Bloco DOCUMENTOS — RG, Cartão SUS, estado civil, nacionalidade, profissão, empresa, nome do pai e nome da mãe.',
            'Bloco RECIBO — aparece só quando "Quem paga não é o paciente" está marcado: nome do pagador, CPF e parentesco. Ao desmarcar, os campos limpam.',
            'Bloco CONTATO ADICIONAL — telefone fixo, contato de emergência e "Quem indicou": vínculo com OUTRO PACIENTE da base (lista de seleção, nunca texto solto), para campanhas de indicação.',
            'Convênio é cadastro PRÓPRIO (coleção "convenios"), não texto solto: a lista já vem com "Particular" e os principais convênios pré-cadastrados (Unimed, Amil, SulAmérica, Bradesco Dental, OdontoPrev, Odonto Empresas, MetLife, Porto Seguro, Itaú, Bradesco Saúde, Hapvida, Nippon, Golden Cross e CaberGS).',
            'Cadastro rápido de convênio IN-LOCO: dentro do bloco Convênio do paciente, o botão "+ Cadastrar novo convênio" cria o convênio ali mesmo, sem sair da tela — e já deixa selecionado. A lista completa é gerenciada em Configurações › Convênios (nome + ativo/inativo; inativos somem da lista do cadastro, mas continuam nos pacientes já vinculados).',
            'Testada em 393 px (celular) e abrindo paciente já existente — o componente é compartilhado por todas as portas do cadastro (lista, agenda e prontuário).',
          ],
        },
      ],
    },
    {
      titulo: '3. Editar paciente',
      paragrafos: [
        'Admin e recepção podem editar qualquer dado do cadastro. Ao salvar, a alteração fica registrada no log de auditoria em nome de quem fez. A foto pode ser trocada a qualquer momento pela mesma tela.',
        'O formulário de cadastro/edição é UM SÓ, usado em TRÊS portas: o botão de editar na lista da tela Pacientes, o botão "Dados do paciente" dentro do diálogo de uma consulta na Agenda (Módulo 2, seção 3.4) e o botão "Dados do paciente" no cabeçalho do Prontuário (Módulo 4, seção 2). Por todas as portas os campos são os mesmos — telefone, endereço, preferência de horário, observações, foto e origem — e a gravação segue o mesmo caminho, com o mesmo registro no log de auditoria.',
        'A porta pela agenda existe para corrigir o cadastro na hora do atendimento: vendo no diálogo da consulta que o celular mudou, a recepção clica em "Dados do paciente", corrige e salva — o dado novo aparece na agenda na hora, sem recarregar a página.',
        'A porta pelo prontuário (v0.0.280) atende o mesmo caso: depois de entrar na ficha, a recepção lembrou de um dado faltante — corrige ali mesmo, pelo botão "Dados do paciente", sem voltar para a lista de Pacientes; o topo do prontuário atualiza na hora.',
      ],
    },
    {
      titulo: '4. Arquivamento de paciente — no lugar da exclusão',
      paragrafos: [
        'A exclusão de pacientes NÃO EXISTE MAIS — nem pela tela (não há botão de excluir), nem pelo servidor (qualquer pedido de exclusão — inclusive pela interface de programação — é recusado para qualquer perfil, administrador incluído). No lugar dela está o ARQUIVAMENTO: nada é apagado, os dados ficam guardados para consulta futura.',
        'Por que o arquivamento: excluir apagava o prontuário inteiro de forma permanente, mas a legislação exige guardar documentos de pacientes por no mínimo 20 anos (Lei 13.787/2018). Arquivando, a clínica cumpre a guarda legal e mantém o cadastro limpo no dia a dia.',
        'Quem arquiva: SOMENTE o ADMINISTRADOR. A regra vale no servidor, campo a campo — a recepção continua editando o cadastro comum (telefone, endereço, preferências…), mas qualquer tentativa de arquivar ou desarquivar vindo dela, da conta de leitura ou de alguém sem login é recusada. Se um paciente arquivado tiver consulta futura agendada, o diálogo avisa antes de concluir.',
      ],
      listas: [
        {
          titulo: 'Como funciona o arquivamento (somente administrador)',
          itens: [
            'Motivo OBRIGATÓRIO, com sugestões prontas: transferiu de clínica, desistiu do tratamento, falecimento, duplicidade/cadastro errado ou outro (com texto livre).',
            'Confirmação digitando o nome do paciente na frase, para nenhum arquivamento acontecer por engano.',
            'Gravados junto do paciente: o motivo, a data/hora e o nome de quem arquivou.',
            'O arquivamento (e o desarquivamento) fica registrado no log de auditoria: quem fez, quando e com qual motivo.',
          ],
        },
        {
          titulo: 'O que acontece com o paciente arquivado',
          itens: [
            'Some de TODAS as listas do aplicativo: busca de pacientes, Agenda, Painel de Oportunidades, Marketing e Financeiro — o dia a dia fica limpo, sem cadastros inativos no caminho.',
            'Os dados NÃO são apagados: o histórico do prontuário, os atendimentos e os lançamentos continuam guardados para consulta futura (guarda legal de 20 anos).',
            'Na tela de Pacientes, o administrador tem a aba "Arquivados" exclusiva, com o motivo, a data e quem arquivou cada paciente.',
            'Na aba "Arquivados" o administrador pode DESARQUIVAR: o paciente volta imediatamente a todas as listas comuns, como se nunca tivesse saído.',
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
