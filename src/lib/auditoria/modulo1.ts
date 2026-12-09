// Conteúdo funcional do documento de auditoria — Módulo 1: Acesso e Segurança.
// Nível funcional somente: nada de nomes de arquivos, coleções ou código.
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Módulo 1 — Acesso e Segurança',
  mod: 'modulo1-acesso-e-seguranca',
  secoes: [
    {
      titulo: '1. Tela de entrada (login)',
      paragrafos: [
        'A entrada no sistema é feita em uma tela com a identidade visual da clínica (logo, slogan e a cor vermelha da marca), acessível somente à equipe. É a porta única do aplicativo: sem entrar, nenhuma tela é aberta.',
      ],
      listas: [
        {
          titulo: 'Como entrar',
          itens: [
            'Informe o e-mail cadastrado e a senha.',
            'Toque em "Entrar no Sistema".',
            'Se os dados estiverem corretos, o sistema abre direto na Agenda do dia.',
            'Se algo estiver errado, aparece uma mensagem em vermelho avisando para conferir o e-mail e a senha.',
          ],
        },
        {
          titulo: 'Detalhes práticos',
          itens: [
            'O campo de senha tem o ícone de olhinho: tocar nele mostra a senha enquanto estiver pressionado, para conferir o que foi digitado.',
            'O campo de e-mail completa sozinho (o navegador pode sugerir o e-mail salvo da pessoa).',
            'Enquanto o sistema verifica os dados, o botão fica desabilitado e mostra "Entrando...", evitando cliques repetidos.',
            'Na parte de baixo da tela há um aviso de que o acesso é restrito à equipe da clínica e o número da versão do sistema.',
          ],
        },
      ],
    },
    {
      titulo: '2. Recuperação de senha',
      paragrafos: [
        'Quem esqueceu a senha resolve sozinho, pela tela de entrada, sem depender de outra pessoa.',
      ],
      listas: [
        {
          titulo: 'Passo a passo',
          itens: [
            'Na tela de entrada, toque em "Esqueceu a senha?" (link ao lado do campo de senha).',
            'A mesma tela muda para o modo "Recuperar Senha".',
            'Informe o e-mail cadastrado e toque em "Enviar Link de Recuperação".',
            'O sistema envia um e-mail com as instruções; a tela confirma em verde que o envio foi feito.',
            'No e-mail, o link abre uma tela própria para definir a senha nova, que precisa ser digitada duas vezes para conferência.',
            'Depois de redefinir, volte à tela de entrada e acesse com a senha nova.',
          ],
        },
        {
          titulo: 'Se o e-mail não chegar',
          itens: [
            'Confira a caixa de spam/lixo eletrônico.',
            'Se o e-mail cadastrado estiver errado ou o acesso não puder ser recuperado, a própria tela orienta: fale com a administração da clínica.',
          ],
        },
      ],
    },
    {
      titulo: '3. Perfis de acesso: o que cada um vê e pode fazer',
      paragrafos: [
        'O sistema tem dois perfis de uso: "Dentista / Administrador" (admin) e "Recepção". O perfil define o que a pessoa vê no menu e o que pode gravar, editar ou excluir. Cada usuário tem login próprio; as ações de cada um ficam registradas em nome de quem as fez.',
      ],
      listas: [
        {
          titulo: 'Recepção pode',
          itens: [
            'Agenda: criar, editar, cancelar e marcar faltas de consultas; EXCLUIR consultas e bloqueios de agenda (decisão da clínica, com registro no log de auditoria); ver a agenda completa.',
            'Pacientes: cadastrar, consultar, editar e abrir o prontuário.',
            'Consultar todas as telas de consulta: histórico, planejamentos, anamnese, anexos, receituários, documentos e a aba financeira do prontuário (somente leitura).',
            'Lembretes e Painel de Oportunidades: consultar e enviar mensagens preparadas (WhatsApp e cópia).',
            'Registrar no log de auditoria as ações que fizer (com exceção de exclusões, que são só do admin).',
            'Financeiro: SE tiver a permissão "Pode lançar no financeiro" (que o administrador liga ou desliga para ela na aba Usuários), lançar Recebimentos e despesas, dar baixa de parcelas e editar lançamentos.',
          ],
        },
        {
          titulo: 'Recepção não pode',
          itens: [
            'Excluir pacientes — ATENÇÃO: exclusão de paciente NÃO EXISTE MAIS para ninguém, nem para o administrador. O que existe é ARQUIVAMENTO, e só o administrador arquiva (ver Módulo 3, seção 4). Esta linha antes dizia que o administrador excluía paciente: estava desatualizada e foi corrigida em 09/12/2026.',
            'Excluir registros financeiros, anexos e configurações, e excluir consultas ou bloqueios de agenda (estes dois a recepção também exclui).',
            'Escrever anotações/evolução no prontuário (só leitura) nem registrar atendimentos no odontograma.',
            'Lançar ou dar baixa em valores — quando NÃO tiver a permissão "Pode lançar no financeiro" (ve o financeiro inteiro, mas somente para consulta).',
            'Ligar ou desligar a própria permissão "Pode lançar no financeiro" (nem a de outra pessoa) — só o administrador altera essa permissão, inclusive por fora das telas.',
            'Alterar Configurações do sistema (procedimentos, tipos de atendimento, mensagens, áreas e categorias, usuários).',
          ],
        },
        {
          titulo: 'Administrador (Dentista) pode — além de tudo da Recepção',
          itens: [
            'Excluir registros com motivo obrigatório (ex.: consulta, anexo, Planejamento de Tratamento), sempre com registro no log de auditoria. PACIENTE NÃO SE EXCLUI: arquiva-se (Módulo 3, seção 4).',
            'Gravar anotações/evolução no prontuário e registrar atendimentos no odontograma.',
            'Criar/editar Planejamentos de Tratamento e gerar Recebimentos a partir deles.',
            'Lançar e dar baixa em valores no financeiro, e ver os dashboards — o administrador pode sempre, com ou sem a permissão por usuário; é ele também quem liga e desliga a permissão "Pode lançar no financeiro" de cada usuário na aba Usuários.',
            'Configurar o sistema inteiro: procedimentos, tipos de atendimento (com retorno sugerido), mensagens automáticas, áreas de receita e categorias de despesa, usuários e a Meta de Faturamento.',
            'Ver a tela completa de Logs de Auditoria com todos os filtros.',
            'Ao marcar uma consulta como "Realizada", abrir o diálogo "Depois / Abrir prontuário" para já registrar o atendimento.',
          ],
        },
      ],
    },
    {
      titulo: '4. Minha conta — troca de senha pelo próprio usuário',
      paragrafos: [
        'Cada pessoa da equipe tem uma tela "Minha conta" no menu, onde vê seu nome, e-mail e perfil, e troca a própria senha na hora, sem depender de e-mail.',
      ],
      listas: [
        {
          titulo: 'Como trocar a senha',
          itens: [
            'Abra "Minha conta" no menu.',
            'Informe a senha atual, a senha nova e a repetição da senha nova.',
            'Toque em "Salvar nova senha".',
            'Regras aplicadas na hora: senha nova com no mínimo 8 caracteres, igual à repetição e diferente da atual; a atual precisa estar correta.',
            'Na próxima entrada, use a senha nova.',
          ],
        },
        {
          titulo: 'Regras de segurança por trás',
          itens: [
            'Ninguém — nem o administrador — consegue ver a senha de outra pessoa; só trocá-la em nome dela.',
            'A troca vale sempre para a própria conta de quem está logado; não há como alterar a senha de outro usuário nesta tela.',
            'Esqueceu a senha atual? Saia e use "Esqueceu a senha?" na tela de entrada, ou peça ao administrador.',
          ],
        },
      ],
    },
    {
      titulo: '5. Logs de auditoria — o rastro de tudo que acontece',
      paragrafos: [
        'Toda ação importante do sistema fica registrada em um histórico de auditoria: quem fez, o que fez, quando e em qual registro. É o mecanismo de rastreabilidade da clínica: diante de qualquer dúvida ("quem excluiu este paciente?", "quem alterou esta consulta?"), a resposta está lá.',
        'A tela "Logs de Auditoria" fica no menu e mostra a lista das ações mais recentes primeiro, com filtros por período, usuário, ação e módulo.',
      ],
      listas: [
        {
          titulo: 'O que é registrado (exemplos reais)',
          itens: [
            'Entrada no sistema (login) de cada usuário.',
            'Criação, alteração e exclusão de consultas, incluindo mudanças de status (falta, cancelamento, realizada).',
            'Cadastro e edição de pacientes; ARQUIVAMENTO (e desarquivamento) de paciente com motivo obrigatório — o motivo e quem arquivou vão para o log. Exclusão de paciente não existe mais (Módulo 3, seção 4).',
            'Gravação de anotações/evolução no prontuário, odontograma, anamneses, receituários, documentos e Planejamentos de Tratamento.',
            'Movimentos financeiros: criação e baixa de Recebimentos e despesas.',
            'Alterações de configuração: procedimentos, tipos de atendimento, mensagens automáticas, áreas/categorias, usuários.',
          ],
        },
        {
          titulo: 'Como usar a tela',
          itens: [
            'Filtre por período (data inicial e final), por usuário, por tipo de ação (criou, alterou, excluiu, entrou) ou por módulo (Agenda, Pacientes, Prontuário, Financeiro...).',
            'Cada linha mostra: data e hora, nome de quem fez, a ação, o módulo e a descrição do registro afetado.',
            'Exclusões aparecem destacadas em faixa vermelha, com o motivo informado.',
            'Os registros de auditoria são mantidos por 6 meses e depois apagados automaticamente (limpeza diária às 03:10 da manhã) — decisão da clínica para o histórico não crescer indefinidamente.',
          ],
        },
      ],
    },
    {
      titulo: '6. Proteção dos dados',
      paragrafos: [
        'O sistema só funciona logado: nenhum dado de paciente, consulta ou financeiro é acessível sem autenticação. Em resumo:',
      ],
      listas: [
        {
          titulo: 'Resumo das proteções',
          itens: [
            'Login obrigatório com e-mail e senha próprios; senhas nunca são exibidas.',
            'Perfis que limitam o que cada pessoa vê e pode fazer (admin e recepção).',
            'Permissão financeira por usuário: lançar e dar baixa no financeiro exige a permissão "Pode lançar no financeiro" — o administrador tem sempre; a recepção só quando o administrador ligar a permissão dela, e só o administrador a altera (a regra vale também no servidor, não apenas nas telas).',
            'Regras garantidas no SERVIDOR, campo a campo (não apenas nas telas): quem lê e quem escreve cada informação é conferido pelo sistema mesmo que a tentativa venha de fora das telas, pela interface de programação.',
            'Dados mais sensíveis (financeiro, recibos, anamneses) só são vistos por admin e recepção: a conta de leitura usada por serviços externos (bots) NÃO lê essas áreas.',
            'Contas DESATIVADAS em três camadas: não entram (login recusado com "Esta conta está desativada. Fale com o administrador da clínica."); não renovam a sessão aberta (recusada); e, se alguém com sessão aberta for desativado no meio do expediente, QUALQUER operação seguinte é recusada na hora pelo servidor com o aviso "Esta conta está desativada. Sua sessão foi encerrada." — o aplicativo limpa a sessão imediatamente, mostra "Sua sessão foi encerrada. Faça login novamente." e volta à tela de entrada. A recusa fica registrada no log de auditoria (quem, quando e papel), visível ao administrador na tela de Logs.',
            'Agenda: recepção mantém criar, editar e EXCLUIR consultas e bloqueios de agenda — decisão da clínica, coberta pela rastreabilidade do log de auditoria; exclusão de Planejamento de Tratamento é só do administrador.',
            'Exclusões restritas ao administrador e sempre com motivo + registro no log.',
            'Log de auditoria com retenção de 6 meses cobrindo quem fez o quê.',
            'POLÍTICA DE DADOS CLÍNICOS A TERCEIROS (item S7): os dados clínicos dos pacientes NÃO são compartilhados com terceiros. Existem apenas dois usos registrados, ambos a serviço da própria clínica: 1) a conta de leitura usada por serviços próprios (bots) — hoje LIMITADA: não lê financeiro, anamneses nem o sistema unificado de recibos, e sua senha deve ser TROCADA PERIODICAMENTE pelo administrador (recomendação: a cada 6 meses); 2) o modelo de inteligência artificial DA PLATAFORMA do sistema, que recebe o texto ditado no prontuário apenas para transcrever e estruturar. As mensagens prontas do sistema (lembrantes e avisos de oportunidades) foram elaboradas com apoio de inteligência artificial e REVISADAS pela clínica. O Termo LGPD assinado pelo paciente — já aprovado para adoção (ver o Plano de Correções) — cobre formalmente esses usos; quando o termo for implantado no aplicativo, esta política passa a ser exibida nele também.',
            'Funcionamento offline (item C6 do Plano de Correções, CONCLUÍDO): o app avisa quando está sem conexão ("Indicador offline") e não perde o que já está na tela; ao voltar a conexão, tudo volta a sincronizar. FALTA DE REDE NÃO DESLOGA: se o aplicativo não consegue falar com o servidor porque a internet caiu, a sessão é MANTIDA — aparece o aviso "Sem conexão. Tente novamente quando a internet voltar." (uma única vez por queda de conexão, sem repetição em cascata) e o que já está na tela permanece; tentar salvar algo sem internet mostra o mesmo aviso amigável, sem apagar o que a pessoa digitou. A SESSÃO SÓ É ENCERRADA pela recusa REAL do servidor — conta desativada (regra acima, item S6) —, com o aviso "Sua sessão foi encerrada. Faça login novamente."; erro de digitação de senha na tela de entrada é erro comum e não dispara nenhum desses avisos.',
          ],
        },
      ],
    },
  ],
}
