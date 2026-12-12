// Conteúdo funcional do documento de auditoria — Módulo 4: Prontuário do Paciente.
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Módulo 4 — Prontuário do Paciente',
  mod: 'modulo4-prontuario',
  secoes: [
    {
      titulo: '1. Visão geral da ficha',
      paragrafos: [
        'O prontuário é a ficha completa do paciente, organizada em abas. Ele abre pela lista de Pacientes, por um toque no nome na Agenda, ou pelo diálogo "Abrir prontuário" que aparece ao marcar uma consulta como Realizada.',
        'No topo ficam sempre os dados de identificação — foto (ou iniciais), nome, idade a partir da data de nascimento, telefone com atalho para WhatsApp, e-mail, endereço e a origem ("como chegou até nós"). Abaixo, as abas com o conteúdo clínico e administrativo.',
      ],
      listas: [
        {
          titulo: 'Abas do prontuário',
          itens: [
            'Histórico — todas as consultas do paciente, passadas e futuras, com status.',
            'Anotações — evolução/atendimentos gravados pelo dentista.',
            'Planejamento — os Planejamentos de Tratamento e seus itens.',
            'Anamnese — o questionário de saúde respondido pelo paciente.',
            'Receituários — receitas médicas emitidas.',
            'Exames — pedidos de exame radiográfico (panorâmica, periapical, interproximal, oclusal, ATM), com o PDF do pedido e o link que o paciente mostra na clínica de imagem.',
            'Documentos — documentos e declarações emitidos.',
            'Anexos — radiografias, fotos e arquivos.',
            'Financeiro — os Recebimentos vinculados ao paciente.',
          ],
        },
        {
          titulo: 'Quem vê o quê',
          itens: [
            'Admin e recepção veem todas as abas; as de escrita clínica (anotações, odontograma, planejamento) são só do admin.',
            'Na aba financeira, recepção é somente leitura; admin lança e dá baixa.',
          ],
        },
      ],
    },
    {
      titulo: '2. Dados pessoais no topo',
      paragrafos: [
        'A identificação do paciente fica sempre visível, em qualquer aba, para não ser preciso voltar à lista para saber com quem se está falando. Ali ficam também os botões de ação rápida: editar cadastro (admin/recepção) e, para o admin, excluir paciente com motivo obrigatório (ver módulo Pacientes).',
        'O botão "Dados do paciente" no cabeçalho abre o MESMO formulário de cadastro usado na tela Pacientes e na Agenda (Módulo 3, seção 3): telefone, endereço, preferência de horário, observações, foto e origem. Serve para corrigir um dado de contato no lugar — entrou no prontuário e lembrou de algo, corrige ali mesmo, sem voltar à lista de Pacientes (v0.0.280).',
        'Ao salvar, os dados exibidos no topo do prontuário (telefone, endereço, origem, preferência) atualizam na hora, sem recarregar a página nem refazer as buscas do histórico; a alteração fica registrada no log de auditoria em nome de quem fez.',
      ],
    },
    {
      titulo: '3. Histórico de consultas',
      paragrafos: [
        'A aba de histórico reúne todas as consultas do paciente em ordem, com data, tipo de atendimento, profissional, status (Agendada, Presença confirmada, Realizada, Cancelada, Faltou) e observações.',
      ],
      listas: [
        {
          titulo: 'O que dá para fazer',
          itens: [
            'Ver de relance o "caminho" do paciente na clínica: quando veio, o que fez, quando volta.',
            'Consultas futuras aparecem separadas das passadas, facilitando ver o próximo retorno.',
            'A consulta futura pode ser editada/cancelada direto daqui (respeitando os perfis).',
            'Faltas e cancelamentos aparecem com a etiqueta própria — e alimentam a lista de "Faltas e desmarcações repetidas" do Painel de Oportunidades.',
          ],
        },
      ],
    },
    {
      titulo: '4. Anotações / evolução (só admin)',
      paragrafos: [
        'É o registro clínico do atendimento, feito pelo dentista. A recepção consulta, mas não grava.',
      ],
      listas: [
        {
          titulo: 'Como registrar um atendimento',
          itens: [
            'Toque em "Nova Anotação no Prontuário".',
            'Preencha: Data da Sessão, Dente/Região (opcional), Retorno em (dias) — a data prevista do retorno aparece calculada — e Procedimentos Realizados.',
            'Escreva as Anotações do Dentista / Conduta / Próximos Passos.',
            'Toque em "Gravar no Prontuário": o registro entra na lista com data e autor.',
          ],
        },
        {
          titulo: 'Atalhos de preenchimento',
          itens: [
            'Ditado por voz: cada campo de texto tem um botão de microfone para ditar em vez de digitar.',
            'Ditado estruturado com IA: descreva o atendimento falando normalmente e a inteligência artificial separa o texto nos campos certos (procedimentos, anotações, dente, retorno); antes de gravar, aparece a confirmação para conferir.',
            'Se a IA não conseguir separar os campos, o texto integral vai para as anotações — nada é perdido.',
            'Correções de interpretação da IA podem ser cadastradas em Configurações para melhorar as próximas transcrições.',
          ],
        },
      ],
    },
    {
      titulo: '5. Odontograma (dentro do prontuário)',
      paragrafos: [
        'O prontuário abre o odontograma do paciente: a visão gráfica dos dentes com a condição de cada um (ex.: saudável, restaurado, cariado, ausente) e o histórico de eventos por dente. Somente o administrador registra ou altera condições; a recepção visualiza.',
        'É de onde saem os registros que alimentam o Planejamento de Tratamento (ex.: "dente 26 precisa de restauração"). A tela completa do odontograma com histórico detalhado fica descrita no módulo 11 (dentro do módulo Prontuário, esta é a visão resumida).',
      ],
    },
    {
      titulo: '6. Anexos (inclusive foto por câmera no celular)',
      paragrafos: [
        'A aba de anexos guarda os arquivos do paciente: radiografias, fotos clínicas, documentos digitalizados e PDFs.',
      ],
      listas: [
        {
          titulo: 'Como funciona',
          itens: [
            'Envio de arquivos do computador ou, no celular, tirando a foto direto pela câmera.',
            'Cada anexo tem descrição e data; a lista mostra tudo em ordem.',
            'Os anexos abrem em visualização própria (imagens e PDFs).',
            'Envio e exclusão de anexos são ações do administrador; a recepção visualiza.',
            'A exclusão é registrada no log de auditoria.',
          ],
        },
      ],
    },
    {
      titulo: '7. Aba financeira no prontuário',
      paragrafos: [
        'A aba financeira mostra, dentro da ficha do paciente, tudo o que está ligado a dinheiro: os Recebimentos (parcelas pagas, pendentes e vencidas), os planos de pagamento e a situação geral.',
      ],
      listas: [
        {
          titulo: 'Comportamento por perfil',
          itens: [
            'Admin: lança novos Recebimentos, divide em parcelas, registra pagamentos e dá baixa.',
            'Recepção: consulta tudo (valores, vencimentos, status), mas não lança nem recebe — tela somente leitura.',
            'Cada parcela mostra data, valor, meio de pagamento e status, com as etiquetas visuais usadas em todo o sistema financeiro.',
            'O conteúdo desta aba é o mesmo do módulo Financeiro, recortado para este paciente.',
          ],
        },
      ],
    },
    {
      titulo: '8. Navegação para Planejamento, Anamnese e demais abas',
      paragrafos: [
        'As abas do prontuário são caminhos para os módulos completos, sempre já posicionados no paciente atual:',
      ],
      listas: [
        {
          titulo: 'Para onde cada aba leva',
          itens: [
            'Planejamento: abre a tela de Planejamentos de Tratamento deste paciente (itens, valores, aceite com assinatura, geração de Recebimentos — detalhes no módulo próprio).',
            'Anamnese: abre o questionário de saúde; respostas ficam versionadas por data (módulo próprio).',
            'Receituários e Documentos: emissão e impressão/PDF com a identidade da clínica (módulo próprio).',
            'No fim da lista de cada aba existe o botão de adicionar ("Novo Planejamento", "Nova anamnese" etc.) — a ação vem depois de ver o que já existe.',
          ],
        },
      ],
    },
    {
      titulo: '9. Receita digital — dados obrigatórios e PDF guardado (Etapa 0)',
      paragrafos: [
        'Antes de prescrever, o app confere quatro dados do paciente: nome completo (nome e sobrenome), CPF, data de nascimento e telefone. Faltando algum, abre o pedido com APENAS os campos que faltam, grava no cadastro e segue direto para a receita. Quem tem os quatro dados não vê o pedido; e-mail não é exigido aqui.',
        'A receita emitida passa a ter o PDF guardado no próprio registro do prontuário. O documento é protegido: só abre com sessão autenticada. A via pedida depois sai do mesmo arquivo, idêntico ao entregue ao paciente. Receita anterior a esta versão, ainda sem PDF guardado, gera e guarda na primeira vez que alguém pedir a via.',
        'A aba Receita digital de Configurações mostra a prontidão em quatro itens (plataforma de prescrição, certificado, cadastro da dentista e dados do paciente), com ✓ ou ✗ e o que fazer em cada um. O certificado e a plataforma dependem da Etapa 1 (integração de assinatura), que ainda não entrou: enquanto ela não entra, nada muda no atendimento e a receita continua saindo pelo receituário simples.',
        'O campo CRO impresso na receita (o texto que aparece assinado no PDF) NÃO é alterado pela aba nova: os campos separados (número, UF e cidade) servem à assinatura digital e convivem com ele.',
      ],
    },
    {
      titulo: '10. Editar e excluir registros — mesmo padrão em todas as abas (v0.0.386)',
      paragrafos: [
        'Todas as abas do prontuário seguem o mesmo padrão para corrigir e tirar um registro: EDITAR reabre o formulário preenchido com o que já estava gravado; EXCLUIR pede confirmação antes de tirar, e toda exclusão fica no log de auditoria com autor e data. O padrão vale nas sete abas de conteúdo, com os detalhes de cada uma listados abaixo (respeitando sempre os perfis: o que é escrita clínica continua só do administrador).',
      ],
      listas: [
        {
          titulo: 'Comportamento por aba',
          itens: [
            'Anotações (Evolução Clínica): apenas CANCELAR — o registro não é apagado, fica riscado/invalidado, preservando o histórico clínico.',
            'Anamnese: EDITAR reabre o questionário com as respostas gravadas; EXCLUIR com confirmação.',
            'Exames: menu de opções (três pontinhos) em cada pedido — EDITAR reabre o diálogo do pedido preenchido; EXCLUIR com confirmação e rastro. A recepção vê os pedidos sem os menus (só o administrador edita/exclui). Detalhe: editar um pedido NÃO regenera o PDF já emitido — o documento segue o que saiu.',
            'Documentos: EDITAR reabre o editor com o texto atual — modelo, data e categoria ficam travados na edição (não se troca o modelo de um documento já emitido).',
            'Receituários: apenas EXCLUIR, com confirmação.',
            'Financeiro (parcelas): EDITAR permite corrigir valor e vencimento; o menu só aparece para quem pode lançar no financeiro (ver Módulo 7).',
            'Anexos: EXCLUIR com diálogo de confirmação próprio, mostrando o rastro do arquivo (o antigo "tem certeza?" do navegador foi aposentado).',
          ],
        },
      ],
    },
    {
      titulo: '11. Pedidos de exame radiográfico (aba Exames)',
      paragrafos: [
        'A aba Exames registra o pedido de radiografia: escolhe-se o tipo de exame, marca-se o dente no odontograma (nas modalidades que pedem dente) ou a região anatômica (ATM), e o app gera o pedido em PDF com a identidade da clínica. O pedido nasce como Emitido, passa a Enviado ao paciente quando o link é enviado e a Resultado anexado quando a clínica de imagem devolve o arquivo.',
        'O PDF fica guardado no próprio pedido, como arquivo protegido: só abre com sessão autenticada. O paciente, que não tem login, recebe um link próprio — válido por 90 dias e renovado no mesmo código a cada reenvio — e mostra esse link na clínica de imagem. Link vencido e código errado repetido em excesso caem na mesma página de aviso, sem revelar qual foi o motivo.',
        'O texto do WhatsApp do pedido é editável em Configurações → Mensagens, em duas versões: rotina e urgente. Só o administrador (dentista) cria o pedido; a recepção baixa o PDF, envia, copia o link e anexa o resultado; a conta de leitura apenas consulta.',
        'Correção de 10/12/2026 (v0.0.323): a coleção de pedidos nasceu sem os carimbos de data de criação e de atualização, e a lista pedia ordenação justamente por essa data — o servidor recusava, a ficha do paciente inteira deixava de carregar e aparecia "Paciente não encontrado" para QUALQUER paciente. O carimbo foi acrescentado e a lista passou a ordenar pelo identificador do registro, que não depende de campo. Ficha e criação de pedido foram medidas no preview depois da correção.',
      ],
    },
  ],
}
