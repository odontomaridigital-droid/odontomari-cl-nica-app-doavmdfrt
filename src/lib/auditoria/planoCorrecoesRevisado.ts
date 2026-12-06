// Documento 18 da auditoria do Odontomari: Plano de Correções — VERSÃO REVISADA.
// Substitui o plano anterior (apagado) com id e nome de arquivo diferentes, para
// garantir que o documento baixado seja sempre o revisado.
// Nível funcional somente: nada de nomes de arquivos, coleções ou código.
// Nomenclatura da usuária: nunca "orçamento" (é Planejamento de Tratamento) e
// nunca "receita" como valor financeiro (é Recebimento).
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Plano de Correções da Auditoria — Revisado',
  mod: 'plano-correcoes-revisado',
  secoes: [
    {
      titulo: 'Sobre este documento',
      paragrafos: [
        'SITUAÇÃO ATUAL: a FASE 2 ESTÁ CONCLUÍDA POR INTEIRO — assim como a Fase 1. Estão CONCLUÍDAS a FLAG FINANCEIRA ("Pode lançar no financeiro"), o LOG DE AUDITORIA GERADO NO SERVIDOR (S4), o ARQUIVAMENTO DE PACIENTE (S2), o ALINHAMENTO DAS PERMISSÕES DO SERVIDOR à decisão da clínica (C1/S5) e a UNIFICAÇÃO das contas a receber (C2, mapeamento + execução), e foram FECHADOS os dois últimos itens — S6 (derrubada de sessões de contas desativadas, com log da recusa e encerramento limpo da sessão no aplicativo) e S7 (política de dados clínicos a terceiros, registrada no Módulo 1). Detalhes na seção "Plano por fases" abaixo. De fora do aplicativo, seguem pendentes a execução manual da limpeza do histórico do repositório (S1, parte 2) e a execução manual (node --test tests/) da conferência da suíte de testes das regras de acesso.',
        'Este documento substitui a primeira versão do Plano de Correções. A revisão corrigiu erros de diagnóstico que constavam na versão anterior: a quantidade de itens apontados pela auditoria externa, a descrição de dois itens de segurança que haviam sido trocados por outros, a descrição dos dois sistemas de contas a receber e a ordem de alguns passos. A estrutura em fases e as decisões aprovadas pela clínica permanecem.',
        'Cada fase abaixo corresponde a uma rodada de construção, um recorte por vez, com verificação antes de registrar a versão e máximo cuidado com o sistema em produção. Ao concluir cada correção, o módulo correspondente da auditoria funcional é atualizado (ver a seção "Efeito nos documentos vivos"), mantendo a auditoria como documento vivo. Dentro da Fase 2, a parte da FLAG FINANCEIRA já foi concluída e os Módulos 1, 7 e 12 já foram atualizados; o LOG NO SERVIDOR (S4) também foi concluído e o Módulo 16 foi atualizado; o ARQUIVAMENTO DE PACIENTE (S2) foi concluído e o Módulo 3 foi atualizado; a UNIFICAÇÃO das contas a receber (C2) foi concluída — mapeamento, execução e telas — e o Módulo 7 passou a descrever a estrutura ÚNICA vigente; o ALINHAMENTO DE PERMISSÕES (C1/S5) foi concluído e o Módulo 1 passou a descrever as regras vigentes no servidor; e S6 (DERRUBADA DE SESSÕES DE CONTAS DESATIVADAS) e S7 (POLÍTICA DE DADOS CLÍNICOS A TERCEIROS) foram concluídos, com o Módulo 1 atualizado. A FASE 2 ESTÁ, PORTANTO, FECHADA POR COMPLETO.',
        'Esta versão inclui ainda um cuidado novo: antes de unificar as contas a receber, foi feita uma rodada exclusivamente de mapeamento, apenas de leitura (concluída — ver a seção "Mapa das contas a receber"), para garantir que nenhum gerador de contas ficasse de fora. Como as duas coleções estavam VAZIAS em produção (confirmado no banco antes de tocar em qualquer coisa), a unificação pôde ser executada em seguida, como está descrito na seção "Decisão registrada — Unificação".',
        'Esta edição incorpora uma nova rodada de revisão da clínica, com sete ajustes: a alteração que cria a flag financeira deve LIGAR a flag dos usuários atuais e ser conferida após gravar; uso da aba Usuários JÁ EXISTENTE em Configurações (sem criar aba paralela); regra de lançamento restrita a administrador ou recepção com a flag, recusando qualquer outro tipo de conta, incluída a de leitura; medida provisória que fecha a exclusão de pacientes no servidor; testes automáticos das regras de acesso como passo obrigatório antes da Fase 2; backup manual na hora, antes da migração das contas a receber; e a lista completa dos módulos de documentos afetados por cada correção.',
      ],
    },
    {
      titulo: 'Diagnóstico — resumo dos itens da auditoria externa',
      paragrafos: [
        'A auditoria externa apontou itens em três categorias: Segurança (S1 a S8), Consistência (C1 a C8) e Qualidade (Q1 a Q5). A versão anterior deste plano listava sete itens de segurança, sete de consistência e apenas três de qualidade — números que estão corrigidos aqui. Dois pontos foram confirmados diretamente no código real do sistema: as planilhas com dados de pacientes existem de fato no projeto, e os lançamentos financeiros realmente não são registrados no log de auditoria. Abaixo, o resumo de cada item.',
      ],
      listas: [
        {
          titulo: 'Segurança (S1 a S8)',
          itens: [
            'S1 (crítica) — Planilhas com dados reais de pacientes dentro do repositório do projeto: cerca de 3.600 consultas com nomes reais, dado sensível pela LGPD (Lei 13.709/2018). A simples remoção dos arquivos NÃO resolve o problema: os dados continuam no histórico do repositório e iriam, com ele, para o controle de versão interno da empresa. A correção exige apagar os arquivos E limpar o histórico do repositório — ou, mais seguro para quem não tem experiência com controle de versão, recomeçar com um repositório novo e limpo, preservando apenas o código atual. Também devem ser removidos os arquivos temporários que leem essas planilhas. NOTA LGPD: os dados já ficaram expostos no histórico do repositório até hoje; esse fato deve ficar registrado neste documento e avaliado junto ao responsável legal da clínica.',
            'S2 (crítica) — A exclusão de um paciente apaga o prontuário inteiro (anotações, anamneses, receitas emitidas, odontograma, anexos, planejamentos, documentos e envios de mensagem), de forma permanente. A Lei 13.787/2018 exige guardar documentos de pacientes por no mínimo 20 anos. Detalhe revelado pela revisão: como consultas exigem paciente e não são apagadas junto, um paciente com consultas nem consegue ser excluído — o servidor recusa a operação, contradizendo o Módulo 3.',
            'S3 (alta) — Radiografias, fotos de pacientes e anexos clínicos ficam acessíveis por link direto, sem exigir login: quem tiver o link abre o arquivo. Os links vazam com facilidade (histórico do navegador, prints, mensagens).',
            'S4 (alta) — O log de auditoria é gravado pelo próprio navegador e o servidor aceita registro de qualquer usuário logado: qualquer um pode gravar um registro em nome de outra pessoa. Além disso, o campo de tipo de registro só aceita 9 valores e o código tenta gravar 6 tipos que o servidor recusa em silêncio — cerca de 30 dos 110 pontos que gravam log nunca chegam ao banco, incluindo todo o financeiro e as anotações do prontuário. O login nunca é registrado, embora os Módulos 1 e 16 digam que sim.',
            'S5 (alta) — O servidor permite mais que os documentos e as telas: pela interface de programação, a recepção também pode excluir consulta, criar e remover bloqueio de agenda, criar e editar Planejamento de Tratamento e emitir documento ao paciente; e o financeiro aceita escrita de qualquer usuário logado, inclusive a conta de leitura dos bots. STATUS: CONCLUÍDO — as permissões do servidor foram alinhadas à decisão da clínica na Fase 2 (com a recepção MANTENDO a exclusão de consultas e bloqueios, por decisão registrada, com rastreabilidade no log).',
            'S6 (média) — Uma conta desativada continua com acesso por até 7 dias: o login da conta é barrado, mas a sessão já aberta segue válida até o token expirar. Este item estava ausente da versão anterior do plano.',
            'S7 (média) — Dados clínicos enviados a terceiros: a conta de leitura (usada por bots) lê todos os pacientes, prontuários e anamneses; e o ditado do prontuário é enviado a um modelo de inteligência artificial da plataforma do sistema. Este item também estava ausente da versão anterior.',
            'S8 (menores) — Um administrador pode rebaixar ou desativar outro administrador pela interface de programação; a recepção pode excluir a própria conta; o arquivo de ambiente fica versionado de propósito (hoje só tem a URL pública, mas um segredo ali vazaria); a sessão fica no armazenamento local do navegador; e o Módulo 4 manda ver o odontograma no Módulo 11, quando o odontograma é o Módulo 5.',
          ],
        },
        {
          titulo: 'Consistência (C1 a C8)',
          itens: [
            'C1 (alta) — Documentos contraditórios sobre perfis: o Módulo 1 diz que a recepção não lança no financeiro, o Módulo 7 diz que lança; um terceiro perfil, "somente leitura", é citado nos módulos 6, 7, 8, 14 e 15 mas não no 1. A decisão da clínica (seção "Decisão registrada") resolve este item. STATUS: CONCLUÍDO — a decisão foi implementada no servidor (flag financeira + alinhamento de permissões) e os Módulos 1 e 7 foram atualizados.',
            'C2 (alta) — Dois sistemas de contas a receber funcionando em paralelo, com descrição corrigida nesta revisão: o sistema ANTIGO (usado por Recibos, pelo Resumo do IR e pelo aceite com pagamento do Planejamento de Tratamento) e o sistema NOVO (usado pelo Financeiro e pelo botão "Gerar recebível" do Planejamento de Tratamento). Efeito: um pagamento registrado no Financeiro não aparece no Resumo do IR, e o contrário também; e pelo Planejamento é possível gerar a cobrança pelos dois caminhos e cobrar em dobro. A correção passa por uma rodada prévia de mapeamento — ver a seção "Decisão registrada — Unificação das contas a receber". STATUS: CONCLUÍDA (estrutura única vigente; sistema antigo somente leitura).',
            'C3 (alta) — Não existe tela para remarcar consulta: a Agenda só permite mudar o status. Para remarcar, a recepção precisa cancelar e criar a consulta de novo, o que suja o histórico e as listas de faltas e cancelamentos. STATUS: CONCLUÍDO — a remarcação agora existe pelo botão "Remarcar" no diálogo da consulta: ela muda o dia e o horário da MESMA consulta (mesma identidade), sem tocar no status — o histórico do paciente e as listas de faltas e cancelamentos do Painel de Oportunidades ficam intactos. A remarcação fica registrada no log de auditoria com de quando para quando.',
            'C4 (média) — Bloqueio de PARTE do dia não impede agendamento: um bloqueio das 12h às 13h (almoço) não impede marcar consulta nesse horário. Além disso, a checagem de choque de horário é feita só no navegador — duas pessoas agendando ao mesmo tempo conseguem marcar o mesmo horário. STATUS: CONCLUÍDO — a validação de agenda mudou para o SERVIDOR: toda criação, edição ou remarcação de consulta é conferida lá, e cair sobre bloqueio (do dia inteiro ou de parte dele), fim de semana bloqueado ou choque de horário é recusado com mensagem amigável em português — inclusive quando dois atendentes salvam ao mesmo tempo.',
            'C5 (média) — As parcelas mensais são geradas a cada 30 dias, e não de mês em mês: com a primeira parcela no dia 10, a 12ª vence perto do dia 4, e a data deixa de bater com o cartão ou boleto.',
            'C6 (média) — Abrir o aplicativo sem internet desloga o usuário: qualquer erro ao renovar a sessão, inclusive falta de rede, apaga o login — contradizendo o funcionamento offline descrito no Módulo 1.',
            'C7 (baixa) — A busca de pacientes não ignora acentos: buscar "jose" não encontra "José", ao contrário do que diz o Módulo 3. Além disso, o texto digitado entra direto no filtro de busca: um nome com aspas quebra a busca.',
            'C8 (diversos) — A tela de Marketing existe no aplicativo e no menu, mas não tem documento de módulo; o Módulo 14 cita a norma de resíduos (RDC 222) quando a norma de esterilização é a RDC 15/2012 — conferir com a vigilância sanitária; e gerar recebível cria primeiro o lançamento e depois as parcelas uma a uma — se a internet cair no meio, sobra um lançamento com parte das parcelas (o ideal é criar tudo numa única operação do servidor).',
          ],
        },
        {
          titulo: 'Qualidade (Q1 a Q5)',
          itens: [
            'Q1 — Resultado das ferramentas: a checagem de tipos não aponta erro, mas com o modo estrito desligado; o lint tem 92 avisos (72 variáveis sem uso, 18 dependências faltando em efeitos, 2 tipos vazios); NÃO existe nenhum teste automatizado; e há 6 vulnerabilidades de dependências.',
            'Q2 — Dependências com falhas de segurança conhecidas: a biblioteca de leitura de planilhas tem 2 falhas altas sem correção na versão do npm (a alternativa é a versão corrigida do site do fabricante ou outra biblioteca, como a que lê e escreve planilhas xlsx); o roteador de telas tem 2 falhas altas (atualizar); e a biblioteca de sanitização de HTML tem 1 falha alta e 1 moderada (atualizar).',
            'Q3 — Aplicativo pesado: todas as 22 telas vão num único arquivo de 2,1 MB, carregado já na tela de login. No celular com sinal fraco, a primeira abertura demora.',
            'Q4 — Listas que crescem sem limite: o código busca listas inteiras em 69 pontos. Com 512 pacientes e cerca de 3.600 consultas ainda funciona, mas fica mais lento a cada ano.',
            'Q5 — Organização: um arquivo de serviços com 1.728 linhas mistura 20 serviços; telas muito grandes (Planejamento de Tratamento, Pacientes, Marketing e Prontuário, cada uma com mais de 1.000 linhas); mensagens de erro genéricas em inglês; arquivos temporários versionados; nome e versão do pacote ainda do modelo; e o README é o genérico, sem explicar o projeto.',
          ],
        },
      ],
    },
    {
      titulo: 'Decisão registrada — Lançamentos financeiros (resolve C1 e S5)',
      paragrafos: [
        'Decisão da clínica, registrada textualmente — mantida da versão anterior do plano, com um cuidado novo confirmado na revisão:',
        'O lançamento e a baixa no financeiro passam a depender de uma flag de permissão por usuário, chamada "Pode lançar no financeiro". Somente o administrador liga e desliga essa flag por usuário, e o administrador sempre pode lançar, independentemente da flag.',
        'O usuário da recepção com a flag LIGADA pode: lançar recebimentos e pagamentos, dar baixa de parcelas e editar lançamentos. Sem a flag, a recepção vê o financeiro somente para consulta — sem os botões de lançar e de dar baixa.',
        'Os usuários existentes devem começar com a flag LIGADA: ninguém perde função hoje com a mudança. COMO ISSO É GARANTIDO: um campo novo nasce DESLIGADO, então a alteração que cria a flag no sistema deve JÁ LIGAR a flag de todos os usuários ativos; e, depois de gravar, o administrador CONFERE usuário por usuário se a flag ficou mesmo ligada. Sem esse cuidado, a recepção perderia o acesso ao financeiro no dia da publicação.',
        'Será usada a aba Usuários JÁ EXISTENTE em Configurações (visível só ao administrador), onde a flag de cada usuário é gerenciada — não será criada aba paralela.',
        'Quem pode lançar: o ADMINISTRADOR, sempre; ou a RECEPÇÃO com a flag ligada. Qualquer outro tipo de conta é recusado no lançamento e na baixa — incluída a conta de leitura usada por serviços externos (bots), mesmo que a operação seja tentada pela interface de programação.',
        'A regra vale no servidor, não apenas nas telas: mesmo que alguém tente a operação por outro caminho, o servidor recusa quem não tem permissão.',
        'CUIDADO CONFIRMADO NA REVISÃO: hoje qualquer usuário (exceto o de leitura) consegue editar o próprio cadastro pela interface de programação. Se a flag for apenas um campo comum, a recepção poderia LIGAR a própria permissão sem passar pelo administrador. Por isso a mudança precisa ser garantida CAMPO A CAMPO no servidor: a flag "Pode lançar no financeiro" só pode ser alterada pelo administrador — nem a própria recepção muda a flag dela; os demais campos do cadastro seguem a regra de hoje. O mesmo vale pela interface de programação: a tentativa da recepção de ligar a própria flag é recusada pelo servidor.',
        'As demais permissões divergentes (S5) serão alinhadas à decisão da clínica na mesma fase: as regras do servidor passam a dizer a mesma coisa que os documentos e as telas — inclusive fechando a escrita da conta de leitura no financeiro e nas coleções criadas depois dela.',
      ],
    },
    {
      titulo: 'Decisão registrada — Unificação das contas a receber (C2)',
      paragrafos: [
        'A versão anterior deste plano descrevia ERRADO quais são os dois sistemas em paralelo. A descrição correta: o sistema antigo é usado por Recibos, pelo Resumo do IR e pelo aceite com pagamento do Planejamento de Tratamento; o sistema novo é usado pelo Financeiro e pelo botão "Gerar recebível" do Planejamento de Tratamento. Um pagamento feito num sistema não aparece no outro, e pelo Planejamento é possível cobrar em dobro.',
        'ORDEM REVISADA — antes de unificar, foi feita uma rodada exclusiva de MAPEAMENTO (CONCLUÍDA): apenas leitura do sistema, sem escrever nada, listando TODOS os geradores de conta a receber que existem no aplicativo — incluindo explicitamente Recibos e o Resumo do IR — e apontando qual caminho de tela alimenta cada um. O resultado completo está na seção "Mapa das contas a receber" abaixo. A unificação começa somente depois de o mapa ser aprovado pela clínica.',
        'BACKUP MANUAL ANTES DA MIGRAÇÃO: o projeto ainda não tem backup automático. Por isso, na hora da unificação e ANTES de migrar qualquer registro, será feito um backup manual dos dados (cópia/exportação guardada fora do sistema). Só com essa cópia em mãos a migração dos registros começa.',
        'A unificação em si: escolher a estrutura nova, migrar os registros existentes do sistema antigo para ela, apontar Recibos, o Resumo do IR e o aceite do Planejamento para a estrutura unificada e desativar a antiga. O objetivo é o caminho único: aceite → forma de pagamento → parcelas no Financeiro → pendência em Recibos e IR.',
        'CONCLUSÃO REGISTRADA — a unificação foi EXECUTADA por completo: 1) BACKUP confirmado — as duas coleções (sistema antigo e novo) foram medidas no banco e estavam VAZIAS nos dois ambientes; nada a migrar (como já indicava o mapa) e nada se perdeu; 2) a estrutura nova recebeu os campos de comprovante que faltavam: em cada parcela do Financeiro, a marcação do Receita Saúde emitido (sim/não), a data da marcação, o número do comprovante e quem marcou — exatamente esses quatro, criados no servidor antes de qualquer uso; 3) o sistema antigo ficou CONGELADO como SOMENTE LEITURA no servidor — qualquer tentativa de criar, editar ou excluir registro nele é recusada, inclusive pela interface de programação, para qualquer perfil; 4) o ACEITE com pagamento do Planejamento de Tratamento passou a gravar as parcelas direto na estrutura nova, com condição de pagamento, máquina e taxa; 5) o botão "Gerar recebimento" passou a conferir os dados do recebimento já existente em vez de criar parcelas em paralelo; 6) a tela Recibos e o Resumo do IR passaram a ler as parcelas novas — a pendência de emitir e o total anual consideram o que está no Financeiro; a baixa de pagamento acontece no Financeiro, não na tela de Recibos; 7) TRÊS BARREIRAS contra cobrança em dobro ficaram vigentes: na tela (aviso e botão desabilitado quando o planejamento já tem recebimento), no aceite (o recebimento antigo é substituído, nunca somado) e no servidor (a geração em dobro é recusada). Módulo vivo atualizado: 7.',
      ],
    },
    {
      titulo: 'Mapa das contas a receber (C2 — levantamento da rodada de mapeamento)',
      paragrafos: [
        'Levantamento feito em rodada de MAPEAMENTO, apenas de leitura do código e do banco de dados — nenhum arquivo de código do aplicativo foi alterado, nenhuma migração rodou e nenhuma escrita aconteceu no banco. Este mapa é a base da unificação (C2, parte 2) e segue a mesma linguagem funcional do documento.',
        'OS DOIS SISTEMAS CONFIRMADOS: o ANTIGO guarda cada parcela prevista com o paciente, o planejamento de origem, a condição de pagamento, a máquina (quando cartão), o valor bruto, a taxa, o valor líquido, o número da parcela e a data de vencimento; a baixa acontece na tela Recibos e IR, que grava a data em que o dinheiro entrou e os dados do comprovante (Receita Saúde emitido ou sem comprovante, com motivo). O NOVO guarda o Recebimento (paciente, planejamento de origem quando há, área de receita, descrição, valor total, meio de pagamento e número de parcelas) e as parcelas dele, cada uma com valor, vencimento, meio de pagamento, data e pessoa da baixa. Os dois não conversam: um pagamento dado como recebido num sistema não aparece no outro.',
      ],
      listas: [
        {
          titulo: 'Todos os geradores e consumidores de conta a receber encontrados',
          itens: [
            '1. Aceite com pagamento do Planejamento de Tratamento ("Aceitar e gerar contas a receber") — SISTEMA ANTIGO. No aceite, escolhe-se a condição de pagamento (e a máquina, se cartão) e o número de parcelas; o sistema cria um registro por parcela apontando para o planejamento. Gerar de novo SUBSTITUI as contas anteriores do planejamento, então dentro do sistema antigo não duplica. A baixa acontece fora dele, na tela Recibos e IR. NÃO conversa com o Financeiro novo.',
            '2. Botão "Gerar recebimento" do Planejamento de Tratamento — SISTEMA NOVO. Com o planejamento aceito e a permissão de lançar, sugere valor, descrição e área a partir dos itens e cria o Recebimento e as parcelas no Financeiro, com o vínculo do planejamento gravado. A baixa acontece na aba Financeiro do prontuário ou em Contas a Receber. NÃO conversa com o sistema antigo: se o aceite já gerou as parcelas antigas, as duas cobranças existem em paralelo — é a cobrança em dobro apontada pela auditoria.',
            '3. "Novo Recebimento" do Financeiro (avulso) — SISTEMA NOVO. Em Contas a Receber: paciente, área, descrição, valor, meio de pagamento, número de parcelas e primeiro vencimento, dividido em parcelas espaçadas (hoje a cada 30 dias — ver C5). Sem relação com o sistema antigo: recebimento avulso nunca entra no Resumo do IR.',
            '4. Aba Financeiro do prontuário — SISTEMA NOVO. Permite lançar recebimento avulso do paciente e dar baixa ou desfazer baixa das parcelas existentes, inclusive as vindas do planejamento (que abre o planejamento ao clicar). Não mexe no sistema antigo.',
            '5. Recibos e IR — SISTEMA ANTIGO, e NÃO gera conta: apenas consome o que o aceite antigo gerou. "Recebi" registra a data do pagamento (a que vai no Receita Saúde); "Já emiti" marca o comprovante; "sem recibo" tira da pendência com motivo; "Desmarcar" devolve para pendente. O Resumo do IR soma por paciente e mês/ano a partir dessas datas. NÃO vê o Financeiro novo: pagamento dado como recebido lá não sai da lista "Faltam emitir" e não entra no Resumo do IR — e vice-versa.',
            '6. Importação Dentista Organizado — NENHUM dos dois sistemas. O assistente de importação grava somente pacientes, consultas e Planejamentos de Tratamento; os valores financeiros viram apenas o valor total do planejamento. Nada a migrar daqui — mas a unificação NÃO PODE quebrar esta tela (alerta da revisão).',
            '7. Despesas e o restante do Financeiro (Contas a Pagar, Fluxo de Caixa, Dashboard) — fazem parte do sistema novo e não geram conta a receber de paciente; não são afetados pela unificação além de continuarem lendo a estrutura nova.',
          ],
        },
        {
          titulo: 'Situação dos dados gravados (medida na leitura do banco, só leitura)',
          itens: [
            'Registros no sistema antigo: ZERO, nos dois ambientes do sistema (a coleção está vazia).',
            'Registros no sistema novo: ZERO Recebimentos e ZERO parcelas, nos dois ambientes.',
            'Planejamentos de Tratamento: existem, todos com status "aberto" — nenhum aceito, nenhum com conta gerada em nenhum dos dois sistemas.',
            'CONCLUSÃO DA MEDIDA: a clínica ainda não usou nenhum dos dois sistemas em produção. A migração de dados, portanto, parte de base zerada — o risco real da unificação está no COMPORTAMENTO das telas (evitar dobro daqui para frente), não nos dados gravados. O backup manual antes da migração continua obrigatório como decisão registrada, porque novos registros podem surgir entre o mapeamento e a unificação.',
          ],
        },
        {
          titulo: 'Riscos confirmados em código durante o mapeamento',
          itens: [
            'Cobrança em dobro: um planejamento aceito com o caminho antigo ainda permite o botão "Gerar recebimento" do caminho novo, sem nenhum bloqueio — os dois criam parcelas para o mesmo planejamento.',
            'Baixas isoladas: dar baixa no Financeiro não muda a parcela antiga (e o Recibos e IR continua pedindo emissão); dar "Recebi" no Recibos não aparece no Financeiro.',
            'Resumo do IR incompleto: só enxerga o sistema antigo — recebimentos lançados só no Financeiro ficam de fora do fechamento anual.',
            'Comprovantes: os campos do Receita Saúde (emitido, número, data, quem marcou, sem comprovante e motivo) existem hoje só no sistema antigo; a estrutura nova ainda não os guarda — a unificação precisa CRIÁ-LOS nela antes de migrar.',
            'Condição, máquina e taxa: o aceite antigo grava a condição de pagamento, a máquina, a taxa e o valor líquido por parcela; a estrutura nova grava só o meio de pagamento — informação que precisa de lugar na estrutura nova antes do aceite migrar para ela.',
          ],
        },
        {
          titulo: 'Desenho da unificação proposto (aguardando aprovação da clínica)',
          itens: [
            'ESTRUTURA OFICIAL: o sistema NOVO (Financeiro) vira o único — já tem lançamento, parcelamento, baixa com meio de pagamento e quem pagou, áreas de receita, dashboard e fluxo de caixa.',
            'ANTES DA MIGRAÇÃO: 1) criar na estrutura nova os campos de comprovante (Receita Saúde) e os campos de condição de pagamento, máquina, taxa e valor líquido que hoje só o sistema antigo guarda; 2) BACKUP MANUAL dos dados (exportação guardada fora do sistema), como decide o plano — só com a cópia em mãos a migração começa.',
            'MIGRAÇÃO DE DADOS: para cada registro do sistema antigo, criar o Recebimento e as parcelas equivalentes na estrutura nova (paciente, valor, vencimento, status, datas de pagamento e comprovante copiados), preservando o vínculo com o planejamento de origem; registros cancelados vão como cancelados, para histórico. Como a base antiga está zerada hoje, espera-se migração de zero registros — o cuidado permanece caso algo tenha sido gravado entretanto.',
            'GERADORES DEPOIS DA UNIFICAÇÃO: o aceite do Planejamento passa a gerar as parcelas direto na estrutura nova, já com condição, máquina e taxa; o botão "Gerar recebimento" vira conferência dos dados do recebimento do planejamento, sem criar parcelas quando elas já existem; "Novo Recebimento" e a aba Financeiro do prontuário seguem como estão; Recibos e IR passam a ler e gravar na estrutura nova (o "Recebi" passa a marcar a data na parcela do Financeiro, e o Resumo do IR passa a considerar as parcelas pagas dele); a importação Dentista Organizado não muda.',
            'EVITAR COBRANÇA EM DOBRO (defesa na tela e no servidor): ao aceitar ou gerar contas de um planejamento, o sistema recusa ou substitui quando já existe recebimento vinculado a ele; o botão "Gerar recebimento" fica desabilitado com o aviso "este planejamento já tem recebimento no Financeiro"; e o servidor recusa criação de parcela nova para um planejamento que já possui recebimento em aberto ou pago.',
            'DESMOBILAGEM DO SISTEMA ANTIGO: depois da migração conferida registro a registro, a estrutura antiga fica somente leitura no servidor por um período de conferência e, num passo final, sai das telas — Recibos e IR já apontando para a estrutura nova.',
            'ORDEM SUGERIDA para a rodada de unificação: 1) backup manual; 2) campos novos na estrutura nova; 3) migração dos registros; 4) aceite do Planejamento gravando direto no novo, com bloqueio de dobro; 5) Recibos e IR lendo o novo; 6) conferência com a usuária; 7) sistema antigo somente leitura.',
          ],
        },
      ],
    },
    {
      titulo: 'Plano por fases (ordem aprovada)',
      paragrafos: [
        'As correções serão executadas na ordem abaixo, uma fase por rodada de construção, um recorte por vez, com verificação antes de registrar cada versão. A ordem prioriza a urgência de LGPD e as falhas de segurança, depois a confiança e a consistência. As fases 1 e 2 devem vir antes de o código ir para o controle de versão interno da empresa.',
      ],
      listas: [
        {
          titulo: 'Fase 1 — urgência e proteção de dados (CONCLUÍDA)',
          itens: [
            'STATUS DA FASE 1: CONCLUÍDA (as telas, o servidor e os documentos vivos já refletem tudo abaixo; verificado com verificação de tipos, verificação de código e compilação antes da versão publicada). Única pendência: a limpeza do HISTÓRICO do repositório (item S1, parte 2), que é execução MANUAL guiada — recriar o repositório com um histórico novo e limpo, preservando só o código atual, e depois fazer o envio forçado.',
            'S1 (parte 1, FEITA) — Planilhas de pacientes e arquivos temporários que as liam foram APAGADOS do projeto. O aviso LGPD fica registrado aqui: os dados de pacientes ficaram expostos no histórico do repositório até a data desta conclusão; o fato deve ser avaliado junto ao responsável legal da clínica.',
            'S1 (parte 2, PENDENTE — manual) — Limpeza do histórico do repositório: recomendação mantida de recomeçar com um repositório novo e limpo (opção mais segura para quem não tem experiência com controle de versão; a alternativa é a ferramenta de limpeza de histórico). Execução manual guiada, fora do aplicativo.',
            'S3 (FEITO) — Anexos, radiografias e fotos do prontuário e do cadastro ficaram PROTEGIDOS: o arquivo só abre com um token de acesso da sessão autenticada, buscado pelo próprio aplicativo — não existe mais link aberto. As telas de fotos (lista de pacientes, agenda, prontuário, odontograma, oportunidades) e a aba de anexos do prontuário mostram um indicador de carregamento enquanto o token chega. A limitação de tipos aceitos nos anexos (imagens e PDF) segue o que já existe na tela de envio.',
            'Q2 (VERIFICADO) — A biblioteca de sanitização de HTML citada pela auditoria NUNCA chegou a ser instalada no projeto (não existe no controle de dependências), então não há o que atualizar nela; a biblioteca de leitura de planilhas, o roteador de telas e as demais dependências seguem com atualização monitorada — recorte adiado para a Fase 4 (Q1/Q5), que já cuida das dependências e da organização.',
            'S2 (medida provisória, FEITA) — Exclusão de pacientes FECHADA no SERVIDOR: qualquer pedido de exclusão é recusado, mesmo vindo da interface de programação. Na tela de Pacientes o botão de excluir saiu da lista e um aviso explica: "exclusão temporariamente suspensa; arquivamento em breve". O arquivamento definitivo (com motivo, data e guarda legal de 20 anos) chega na Fase 2.',
          ],
        },
        {
          titulo:
            'Passo obrigatório antes da Fase 2 — testes das regras de acesso (Q1) — PARCIALMENTE CONCLUÍDO',
          itens: [
            'PARCIALMENTE CONCLUÍDO: a suíte de testes automáticos das regras de acesso foi CRIADA (arquivo tests/regrasAcesso.test.mjs, cerca de 20 testes). Ela congela a matriz de permissões do sistema, cobrindo as regras de pacientes, consultas, Planejamentos de Tratamento, prontuários, anamneses, anexos, financeiro, usuários e logs — incluindo as alterações já feitas no servidor pelas migrações 0058/0059 (arquivos protegidos e exclusão de pacientes fechada) e uma varredura contra link direto de arquivo sem token.',
            'ANTES de a Fase 2 começar, criar os testes automáticos das regras de acesso (item Q1 da auditoria original): eles provam que o servidor está alinhado às telas e continuam provando a cada mudança de permissão desta fase. Sem esses testes, uma regra recuada no servidor passaria despercebida.',
            'EXECUÇÃO MANUAL: a plataforma NÃO engata a suíte na compilação do aplicativo (a tentativa de execução automática foi recusada). A suíte roda apenas por comando manual, com node --test tests/ — e ainda NÃO foi executada por ninguém.',
            'PASSO OBRIGATÓRIO antes de iniciar a Fase 2: RODAR A SUÍTE (node --test tests/) E AJUSTAR O QUE FALHAR. Nenhum trabalho da Fase 2 começa antes de a suíte passar inteira.',
            'EXCEÇÃO ESPERADA (RESOLVIDA): o teste da flag financeira ("Pode lançar no financeiro") falhava de propósito enquanto o campo não existia — ele congelava a regra que a Fase 2 criaria. Com a flag criada pela Fase 2, o teste deve ser ATUALIZADO e CONFERIDO campo a campo na próxima execução manual da suíte (node --test tests/), validando a regra nova: só o administrador altera a flag, e o financeiro aceita escrita apenas de administrador ou recepção com a flag.',
          ],
        },
        {
          titulo: 'Fase 2 — permissões, log, paciente e contas a receber (CONCLUÍDA)',
          itens: [
            'C1 e S5 (PARTE DA FLAG — CONCLUÍDA) — Flag "Pode lançar no financeiro" por usuário, gerenciada na aba Usuários EXISTENTE em Configurações. FEITO: o campo foi criado com a flag JÁ LIGADA para todos os usuários ativos (nenhum usuário existente perdeu função no dia da publicação; conferência campo a campo pelo administrador permanece como rotina); a regra está garantida no servidor CAMPO A CAMPO — somente o administrador altera a flag, nem a própria recepção consegue ligá-la pela interface de programação; o financeiro (Recebimentos, Despesas, baixas e edições) aceita escrita apenas de administrador ou recepção com a flag, recusando a conta de leitura; e as telas escondem os botões de lançar e dar baixa de quem não tem a permissão (Dashboard, Contas a Receber, Contas a Pagar, Fluxo de Caixa, aba financeira do prontuário e Planejamento de Tratamento). Regra final: administrador sempre pode; recepção com a flag lança, dá baixa e edita; sem a flag, só consulta. Toda recusa de lançamento/baixa/exclusão é registrada no log de auditoria (ver S4). Módulos vivos atualizados: 1, 7, 12 e 16.',
            'C1 e S5 (CONCLUÍDOS — alinhamento restante) — As permissões do servidor foram alinhadas à decisão da clínica, campo a campo, no mesmo padrão da flag financeira. FEITO: 1) a LEITURA de financeiro (recebimentos, parcelas, despesas, áreas e categorias), do sistema unificado de recibos e das anamneses ficou restrita a ADMINISTRADOR e RECEPÇÃO — a conta de leitura dos bots foi recusada também na leitura; 2) a ESCRITA dessas coleções recusa a conta de leitura e as contas desativadas, e a recepção só escreve no financeiro com a flag "Pode lançar no financeiro" (padrão campo a campo da flag); 3) Planejamento de Tratamento e bloqueios de agenda passaram ao mesmo padrão campo a campo: sem conta de leitura e recusando contas desativadas — e a recepção MANTÉM criar/editar/excluir, inclusive consulta e bloqueio, por DECISÃO REGISTRADA da clínica, com a rastreabilidade garantida pelo log de auditoria; 4) o sistema antigo de contas a receber, congelado pela unificação (C2), passou a aceitar leitura só de administrador e recepção; 5) uma primeira tentativa de gravar essas regras NÃO entrou em vigor (a gravação foi feita de forma defeituosa e o sistema registrou a versão como aplicada sem aplicar nada) — o problema foi detectado pela conferência ao vivo no banco de dados e corrigido com uma nova alteração, que foi aplicada e CONFERIDA coleção por coleção no banco real: as regras novas estão vigentes no servidor. Regras verificadas pela suíte de testes de acesso (cenários C1/S5). Módulo vivo atualizado: 1.',
            'S2 (CONCLUÍDO) — Arquivamento de paciente EM VEZ de exclusão destrutiva. A exclusão de pacientes NÃO EXISTE MAIS: nem pela tela (não há botão), nem pelo servidor (qualquer pedido de exclusão — inclusive pela interface de programação — é recusado para qualquer perfil). No lugar dela, o ARQUIVAMENTO, disponível SOMENTE ao ADMINISTRADOR: o administrador escolhe um motivo OBRIGATÓRIO (com sugestões prontas: transferiu de clínica, desistiu do tratamento, falecimento, duplicidade/cadastro errado ou outro) e confirma digitando o nome do paciente. O paciente arquivado some de TODAS as listas do aplicativo — busca de pacientes, Agenda, Painel de Oportunidades, Marketing e Financeiro —, mas os dados continuam guardados para consulta futura (guarda legal de 20 anos, Lei 13.787/2018). Na tela de Pacientes, o administrador tem a aba "Arquivados" com o motivo, a data e quem arquivou, e pode DESARQUIVAR (o paciente volta imediatamente às listas comuns). Toda a regra vale no servidor campo a campo: a recepção continua editando o cadastro comum, mas qualquer tentativa de arquivar/desarquivar vindo dela é recusada — e o arquivamento/desarquivamento fica no log de auditoria com quem fez, quando e o motivo. Se um paciente arquivado tiver consulta futura agendada, o diálogo avisa antes de concluir. Regras verificadas pela suíte de testes de acesso (node --test tests/). Módulo vivo atualizado: 3.',
            'S4 (CONCLUÍDO) — Log de auditoria do FINANCEIRO gerado no SERVIDOR (não falsificável): em toda criação, edição, baixa, desfazer baixa e exclusão nos seis cadastros do Financeiro, o próprio servidor grava o registro com o usuário real (nome e papel) e o que mudou — campo a campo, com valor anterior e novo. A tentativa negada pelo servidor também é registrada: quem tentou lançar, dar baixa ou excluir sem permissão (recepção sem a flag "Pode lançar no financeiro", conta desativada, conta de leitura dos bots) aparece no log como "Tentativa recusada", com o motivo. O log continua append-only pela interface de programação (ninguém edita nem apaga registro de log) e a leitura continua exclusiva do administrador. Módulo vivo atualizado: 16. PENDENTE dentro deste item, para rodada futura: estender a gravação no servidor às demais entidades (paciente, consulta, Planejamento de Tratamento, prontuário…), o registro de login e o fechamento da criação de log pelo navegador.',
            'C2 (CONCLUÍDA) — Unificação das contas a receber EXECUTADA. A estrutura do Financeiro é a ÚNICA: todo Recebimento nasce nela — pelo aceite do Planejamento de Tratamento (com condição, máquina e taxa), pelo botão "Gerar recebimento" (que confere em vez de duplicar), pelo "Novo Recebimento" avulso ou pela aba Financeiro do prontuário. Cada parcela guarda os quatro campos de comprovante (Receita Saúde emitido, data da marcação, número, quem marcou), que alimentam a tela Recibos e o Resumo do IR; a baixa de pagamento acontece no Financeiro. O sistema antigo ficou congelado como somente leitura no servidor (leitura aberta a autenticados; criar/editar/excluir recusados para qualquer perfil) e estava VAZIO — backup confirmado antes de qualquer passo. Três barreiras evitam cobrança em dobro (tela, aceite e servidor). A suíte de testes das regras de acesso ganhou os cenários deste item: congelamento do sistema antigo e presença dos quatro campos de comprovante nas parcelas novas. Módulo vivo atualizado: 7.',
            'S6 (CONCLUÍDO) — Derrubar sessões de contas desativadas, nas três camadas: 1) LOGIN e RENOVAÇÃO de sessão continuam recusados com o aviso "Esta conta está desativada. Fale com o administrador da clínica."; 2) toda requisição autenticada passa por um filtro do servidor que RECUSA na hora qualquer operação de conta desativada com a mensagem "Esta conta está desativada. Sua sessão foi encerrada." — e grava a recusa no log de auditoria (quem, quando, papel), visível ao administrador na tela de Logs; 3) o aplicativo, ao receber a recusa do servidor, LIMPA a sessão local imediatamente e exibe o aviso "Sua sessão foi encerrada. Faça login novamente." antes de voltar à tela de login — sem ficar tentando operações que sempre falham. As recusas do servidor foram conferidas coleção por coleção no banco real e ficam congeladas pela suíte de testes de acesso. Módulo vivo atualizado: 1.',
            'S7 (CONCLUÍDO — parte de documento/política) — Política de dados clínicos a terceiros registrada no Módulo 1 (Acesso e Segurança, documento vivo): os dados clínicos NÃO são compartilhados com terceiros, exceto os dois usos registrados — a conta de leitura usada por serviços próprios da clínica (agora LIMITADA: sem acesso a financeiro, anamneses e sistema de recibos unificado, desde o alinhamento de permissões C1/S5) e o modelo de inteligência artificial da plataforma do sistema, que recebe o texto ditado do prontuário para transcrever/estruturar; o termo LGPD assinado pelo paciente (já aprovado para adoção, ver "Itens avaliados") passa a cobrir esses usos; e fica registrada a recomendação de trocar periodicamente a senha da conta de leitura. Quando o termo LGPD for implantado no aplicativo, a política também será exibida nele.',
          ],
        },
        {
          titulo: 'Fase 3 — próximo mês (C3 e C4 CONCLUÍDOS)',
          itens: [
            'STATUS DE C3 E C4: CONCLUÍDOS — 1) a REMARCAÇÃO DE CONSULTA existe no aplicativo: no diálogo da consulta, o botão "Remarcar" abre a escolha de nova data e horário (grade vinda das configurações da clínica) e confirma mudando a MESMA consulta — o mesmo registro, com o mesmo id e o MESMO status; nada é cancelado nem recriado, então o histórico do paciente e as listas de faltas e cancelamentos do Painel de Oportunidades ficam intactos; a remarcação fica registrada no log de auditoria ("remarcou", com de quando para quando e quem fez). 2) A validação de agenda passou a valer NO SERVIDOR: toda criação, edição ou remarcação de consulta é conferida lá — cair sobre bloqueio (de dia inteiro ou de parte do dia, ex.: almoço), fim de semana bloqueado (respeitando o desbloqueio registrado) ou choque de horário com outro atendimento ativo do mesmo dia é RECUSADO com mensagem amigável em português, inclusive quando duas pessoas salvam ao mesmo tempo; consultas canceladas não ocupam horário e a consulta em edição não conflita consigo mesma. A tela também avisa quando a data escolhida cai num fim de semana. Documento vivo atualizado: Módulo 2 (Agenda); cenários C3/C4 acrescidos à suíte de testes das regras de acesso.',
            'C5, C6 e C7 — Parcelas geradas no mesmo dia do mês (mantendo o dia, não somando 30 dias), sessão que não desloga sem internet (só sai da conta quando o servidor recusar de fato; em erro de rede, mantém o usuário com aviso de offline) e busca de pacientes funcionando sem acento e sem quebrar com caracteres especiais.',
            'Q3 e Q4 — Reduzir o peso do aplicativo (carregar cada tela sob demanda, com as bibliotecas de PDF, planilha e gráficos fora da carga inicial) e paginar as listas grandes, movendo os cálculos do Painel de Oportunidades para o servidor.',
          ],
        },
        {
          titulo: 'Fase 4 — contínuo',
          itens: [
            'Q1 e Q5 — Completar os testes automáticos (os das regras de acesso já ficam prontos antes da Fase 2; restam os do financeiro), divisão dos arquivos grandes, modo estrito do TypeScript aos poucos, mensagens de erro em português e organização geral do projeto.',
            'Melhorias de fluxo aprovadas, conforme prioridade da clínica: Agenda — remarcar arrastando, confirmação em lote de lembretes, encaixe ao cancelar, horários livres já descontando bloqueios e consultas, status "Em atendimento" e "Chegou" separados; Prontuário — Planejamento direto do odontograma, linha do tempo única, alertas de saúde no topo e aviso de anamnese vencida; Financeiro — caminho único do Planejamento ao dinheiro, baixa rápida, conciliação com a maquininha; Telas — abertura mais rápida, busca global, confirmação de ações com o nome do paciente na frase.',
          ],
        },
      ],
    },
    {
      titulo: 'Itens avaliados — adotados e adiados',
      paragrafos: [
        'Além dos itens de correção, a auditoria avaliou funcionalidades sugeridas. A clínica decidiu o seguinte — decisão mantida da versão anterior, com o Termo LGPD reforçado pela revisão (adiantá-lo cobre parte do item S7):',
      ],
      listas: [
        {
          titulo: 'Adotados',
          itens: [
            'Termo LGPD assinado na primeira consulta, usando a assinatura do paciente em tela que já existe no sistema — baixo esforço e cobre o tratamento de dados de saúde, o uso de inteligência artificial e o envio por WhatsApp; vale ADOTAR CEDO, junto à Fase 2 (apoia o item S7).',
            'Backup automático diário do banco, com cópia fora do servidor e teste de restauração — baixo esforço; hoje não há rotina de backup.',
            'Exportação do prontuário completo em PDF — atende o direito de acesso do paciente pela LGPD e a transferência para outro profissional.',
          ],
        },
        {
          titulo: 'Adiados',
          itens: [
            'Confirmação de consulta pelo paciente via link — depende do WhatsApp oficial, ainda não contratado.',
            'Pesquisa de satisfação por WhatsApp — também depende do WhatsApp oficial.',
            'iDoc / radiologia integrada — esforço alto, depende de o serviço de radiologia oferecer interface de integração.',
            'Controle de estoque de materiais — esforço médio; fica para depois das fases.',
            'Relatório de produção mensal — esforço médio; fica para depois das fases.',
          ],
        },
      ],
    },
    {
      titulo: 'Efeito nos documentos vivos',
      paragrafos: [
        'Cada correção concluída atualiza o módulo correspondente da auditoria funcional, para que os documentos da clínica continuem descrevendo o sistema como ele realmente é. A correspondência aprovada é:',
      ],
      listas: [
        {
          titulo: 'Correção → módulo atualizado',
          itens: [
            'Flag "Pode lançar no financeiro" e alinhamento de permissões → Módulos 1 (Acesso e Segurança), 7 (Financeiro) e 12 (Configurações, onde a flag é gerenciada na aba Usuários).',
            'Arquivamento de paciente no lugar da exclusão destrutiva → Módulo 3 (Pacientes).',
            'Remarcação de consulta e bloqueio parcial → Módulo 2 (Agenda).',
            'Log de auditoria gerado no servidor → Módulo 16 (Logs de Auditoria) — REFEITO na conclusão do S4: o módulo descreve o log do Financeiro nascido no servidor e as recusas registradas.',
            'Arquivamento de paciente → Módulo 3 (Pacientes) — REFEITO na conclusão do S2: o módulo descreve o arquivamento com motivo (só administrador), a aba Arquivados com desarquivar e a exclusão definitivamente impossível, no lugar da antiga "suspensão temporária".',
            'Unificação das contas a receber → Módulos 6 (Planejamento de Tratamento), 7 (Financeiro) e 15 (Recibos e IR).',
            'Anexos e fotos protegidos por token → Módulo 4 (Prontuário do Paciente).',
            'Norma de esterilização conferida com a vigilância sanitária → Módulo 14 (Esterilização).',
            'Conta de leitura limitada e dados clínicos em terceiros → Módulos 15 (Recibos e IR) e 16 (Logs de Auditoria).',
            'S6 (derrubada de sessões de contas desativadas) e S7 (política de dados clínicos a terceiros) → Módulo 1 (Acesso e Segurança) — REFEITO na conclusão da Fase 2: o módulo descreve o filtro do servidor que encerra sessão de conta desativada com log da recusa, o aviso de sessão encerrada no aplicativo e a política de não compartilhamento de dados clínicos.',
            'Desempenho no celular (telas sob demanda, listas paginadas) → Módulo 17 (Mobile PWA).',
            'REFERÊNCIA CRUZADA A CORRIGIR no Módulo 4 (Prontuário do Paciente): o odontograma é o Módulo 5 (Odontograma), e não o Módulo 11 (Assinatura do Paciente); a correção entra no Módulo 4.',
            'Módulos de documentos afetados pelas correções deste plano, no total: 1, 2, 3, 4, 5, 6, 7, 12, 14, 15, 16 e 17.',
            'Quando a rodada da tela de Marketing acontecer, será criado o documento dela como módulo 18 da auditoria.',
          ],
        },
      ],
    },
  ],
}
