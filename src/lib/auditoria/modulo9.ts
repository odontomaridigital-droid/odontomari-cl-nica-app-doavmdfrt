// Módulo 9 da auditoria funcional: Anamnese.
// Nível funcional somente: nada de nomes de arquivos, coleções ou código.
// Nomenclatura da usuária: nunca "orçamento" (é Planejamento de Tratamento).
import type { ModuloAuditoria } from './tipos'

export const doc: ModuloAuditoria = {
  titulo: 'Módulo 9 — Anamnese',
  mod: 'modulo-9-anamnese',
  secoes: [
    {
      titulo: 'Visão geral',
      paragrafos: [
        'A anamnese é o questionário de saúde do paciente, preenchido dentro do prontuário, na aba "Anamnese". A clínica usa um modelo odontológico padrão, embutido no app, e também pode cadastrar modelos próprios em Configurações — quando existe um modelo padrão gravado, é ele que o preenchimento usa.',
        'A lista da aba mostra todas as anamneses do paciente, com a data de preenchimento, a identificação "Anamnese Odontológica" e o nome de quem preencheu. Cada uma tem os botões "Ver Respostas" e, para o administrador, "Editar". Quando não existe nenhuma, a tela mostra um aviso e o botão "Criar Primeira Anamnese".',
        'Acesso: apenas o administrador (dentista) cria e edita anamneses — a recepção tem acesso somente de leitura e recebe um aviso de acesso restrito se tentar. A leitura das respostas fica disponível a ambos os perfis.',
      ],
    },
    {
      titulo: 'As seções do modelo padrão',
      paragrafos: ['O modelo odontológico padrão cobre a avaliação em oito seções, nesta ordem:'],
      listas: [
        {
          titulo: '1. Queixa Principal e História Atual',
          itens: [
            'Campos de texto livre: a queixa principal do paciente, há quanto tempo sente, o que melhora e o que piora — cada um com exemplo de preenchimento como ajuda.',
          ],
        },
        {
          titulo: '2. Histórico Médico',
          itens: [
            'Perguntas de sim/não com campo de detalhe quando a resposta é "sim": diabetes, pressão alta, doença do coração, doenças respiratórias, doença renal, epilepsia, hepatite, anemia, câncer, cirurgias, internações e outras doenças — cada detalhe com pergunta-guia (ex.: no diabetes, tipo, uso de insulina e última glicose).',
          ],
        },
        {
          titulo: '3. Alergias',
          itens: ['Sim/não com detalhe para medicamentos, anestésicos, látex e outras alergias.'],
        },
        {
          titulo: '4. Medicações em Uso Contínuo',
          itens: [
            'Texto livre com as medicações em uso e pergunta de sim/não sobre anticoagulante, com detalhe.',
          ],
        },
        {
          titulo: '5. Hábitos',
          itens: [
            'Sim/não com detalhe para fumo, álcool, bruxismo, uso de fio dental e escovação.',
          ],
        },
        {
          titulo: '6. Experiências Anteriores com Tratamento',
          itens: [
            'Sim/não com detalhe: trismo, sangramento, reação à anestesia, consultas anteriores e medo de dentista.',
          ],
        },
        {
          titulo: '7. Para Pacientes Mulheres',
          itens: [
            'Perguntas de sim/não com detalhe sobre gestação e amamentação, com a dica de que valem apenas para pacientes mulheres.',
          ],
        },
        {
          titulo: '8. Observações Gerais',
          itens: ['Campo de texto livre para o que não coube nas seções anteriores.'],
        },
      ],
    },
    {
      titulo: 'Preenchimento e respostas',
      paragrafos: [
        'No preenchimento, o diálogo abre com o nome do paciente, o modelo em uso e a data de preenchimento (editável, começa no dia de hoje). As perguntas de sim/não são respondidas com Sim ou Não e, no Sim, abrem o campo de detalhe; as de texto livre aceitam parágrafos.',
        'Ao salvar, o registro fica no histórico do paciente com a data escolhida e o autor. A edição reabre o mesmo formulário com as respostas gravadas. A visualização "Ver Respostas" mostra todas as seções e respostas em modo somente leitura, para qualquer perfil.',
      ],
    },
    {
      titulo: 'Assinatura do paciente',
      paragrafos: [
        'Antes de salvar, o administrador pode capturar a assinatura do paciente: o botão "Assinatura do paciente" (que vira "Assinar de novo" se já houver traço capturado) abre a tela de assinatura em que o paciente traça com o dedo, com a data, a hora e o nome exibidos no momento da captura.',
        'A assinatura é anexada ao mesmo registro da anamnese, com a imagem, a data e a hora, o nome do paciente e quem registrou. Na visualização posterior das respostas, a assinatura aparece no rodapé com a marca "Assinado pelo paciente".',
      ],
    },
    {
      titulo: 'Registro e rastreabilidade',
      paragrafos: [
        'A criação e a edição de anamneses ficam no log de auditoria da clínica, com autor e data. A assinatura capturada também fica registrada, com a justificativa "capturada ao finalizar a anamnese" e o nome do paciente.',
      ],
    },
  ],
}
