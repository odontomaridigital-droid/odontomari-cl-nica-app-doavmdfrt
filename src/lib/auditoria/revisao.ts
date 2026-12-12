// Validade do documento de auditoria.
//
// POR QUE ESTE ARQUIVO EXISTE: a auditoria era um documento vivo mantido à mão.
// Cada módulo traz no cabeçalho "atualizado na vX" — mas ninguém confere contra a
// versão real do app. O resultado medido em 09/12/2026: o gerador de .docx
// escrevia "versão 0.0.202 — gerado em 06/12/2026" e o app já estava na 0.0.289.
// Um auditor que recebesse esse Word estaria lendo um retrato ~87 versões velho
// sem saber.
//
// O que este módulo resolve: dá VALIDADE por módulo, calculada contra a versão
// real (lida do package.json, a mesma do rodapé) — não contra uma data digitada.
//
// REGRA DE HONESTIDADE: `revisadoEm` só recebe valor quando o documento FOI de
// fato revisado naquela versão. Módulo que nunca passou por revisão fica com
// `null` e aparece como "sem registro" — nunca inventamos data para deixar o
// painel bonito. É justamente essa marcação que diz ao auditor onde olhar.
import { VERSAO_BUILD_SEM_V } from '../versao'
import { MODULOS_AUDITORIA } from './modulos'

/**
 * Versão real do app — a mesma que aparece no rodapé.
 *
 * Vem de src/lib/versao.ts e NÃO do package.json direto: o build de
 * desenvolvimento do Skip lê o package.json do build anterior (o Skip carimba a
 * versão depois de compilar), então `pkg.version` aqui deixava a auditoria uma
 * versão atrás do rodapé. Uma fonte só, para os dois nunca se contradizerem.
 */
export const VERSAO_ATUAL: string = VERSAO_BUILD_SEM_V

/**
 * Acima de quantas versões publicadas um módulo passa de "em dia" para
 * "a verificar". Cada publicação do Skip incrementa a versão do package.json,
 * então 15 versões é pouco mais de um ciclo de trabalho.
 */
export const LIMITE_VERSOES = 15

/** Quando esta rodada de auditoria deve ser refeita por inteiro. */
export const PROXIMA_REVISAO_COMPLETA = '2027-03-09' // 90 dias a partir de 09/12/2026

/** Versão em que este mecanismo de validade entrou. */
export const VALIDADE_DESDE = '0.0.290'

export interface RevisaoModulo {
  /** Identificador do módulo (o mesmo `mod` do documento). */
  id: string
  /**
   * Versão do app em que o documento foi revisado pela última vez.
   * `null` = sem registro: ninguém revisou este módulo desde que a validade
   * passou a ser medida.
   */
  revisadoEm: string | null
  /** O que mudou nessa revisão — para o auditor saber o que conferir. */
  nota?: string
}

/**
 * Registro de revisões. Evidência usada para preencher os valores abaixo: o
 * cabeçalho e o corpo do próprio módulo, que citam a versão da mudança
 * ("Restaurado na v0.0.281", "corrigido na v0.0.282", "v0.0.288"...).
 * Onde o documento não cita versão, o campo fica `null` — não há prova.
 */
export const REVISOES: RevisaoModulo[] = [
  {
    id: 'modulo1-acesso-e-seguranca',
    revisadoEm: null,
    nota: 'Revisado agora só no ponto que contradizia o Módulo 3 (exclusão de paciente). O restante não passou por conferência contra o app atual.',
  },
  {
    id: 'modulo2-agenda',
    revisadoEm: '0.0.326',
    nota: 'Agendamento com MAIS DE UM tipo de atendimento (migração 0093): seleção múltipla no novo agendamento e na edição, duração sugerida pela soma com a conta visível, atalho "usar o maior tempo", nomes em lista na agenda e retorno pelo maior intervalo em Oportunidades.',
  },
  {
    id: 'modulo3-pacientes',
    revisadoEm: '0.0.282',
    nota: 'Lista em cards restaurada (0.0.281) e "Último atendimento" corrigido (0.0.282).',
  },
  {
    id: 'modulo4-prontuario',
    revisadoEm: '0.0.386',
    nota: 'Seção de Editar/Excluir com o mesmo padrão nas sete abas do prontuário (v0.0.386): Anotações só cancelar/riscada, Anamnese editar+excluir, Exames pelo menu ⋮ (editar PDF já emitido não regenera), Documentos com modelo/data/categoria travados, Receituários só excluir, parcelas do Financeiro valor+vencimento, Anexos com diálogo de rastro. Seção da aba Exames (antiga 10) renumerada para 11.',
  },
  {
    id: 'modulo5-odontograma',
    revisadoEm: '0.0.391',
    nota: 'Faces + Classe de Black: cruz de faces ao registrar/planejar restauração, sugestão automática editável, contagem Simples/Composta/Complexa, faces pintadas no mapa, busca de procedimento no menu do dente (corrigida na v0.0.393) e exibição "16 MOD (Classe II)" nas telas internas com PDF só "16 MOD".',
  },
  {
    id: 'modulo6-planejamento',
    revisadoEm: '0.0.396',
    nota: 'Faces/Black nos itens, validação por item com aviso vermelho no campo que falta (v0.0.395), aviso de procedimento fora do catálogo com o Voltar devolvendo ao planejamento preenchido (v0.0.396, confirmado pela usuária) e Editar/Excluir nos itens pelo menu de opções.',
  },
  { id: 'modulo7-financeiro', revisadoEm: null },
  {
    id: 'modulo8-oportunidades',
    revisadoEm: '0.0.326',
    nota: 'Retornos a agendar calculados por CONSULTA e não por um tipo só: com vários tipos no mesmo agendamento vale o MAIOR retorno entre eles (pedido do dono, 10/12/2026).',
  },
  { id: 'modulo9-anamnese', revisadoEm: null },
  { id: 'modulo10-mensagens', revisadoEm: null },
  { id: 'modulo11-assinatura', revisadoEm: null },
  {
    id: 'modulo12-configuracoes',
    revisadoEm: '0.0.398',
    nota: 'Interruptor "Tours de ajuda" na aba Horários & Geral: por usuário, padrão ligado; desligado, nenhuma tour automática em tela nenhuma, só pelo "?" da tela. Marca de "já vista" gravada no servidor por usuário+tela na abertura da tour.',
  },
  { id: 'modulo13-importacao', revisadoEm: null },
  { id: 'modulo14-esterilizacao', revisadoEm: null },
  { id: 'modulo15-recibos', revisadoEm: null },
  {
    id: 'modulo-16',
    revisadoEm: '0.0.222',
    nota: 'Log do Financeiro gerado no servidor (S4).',
  },
  {
    id: 'modulo-17-mobile-pwa',
    revisadoEm: '0.0.335',
    nota: 'Rodapé passa a mostrar a versão da build em execução e o identificador do bundle (antes ficava uma versão atrás por ordem do pipeline do Skip). Conferência de cache documentada; medido em duas builds seguidas.',
  },
  { id: 'plano-correcoes-revisado', revisadoEm: null },
]

export type EstadoValidade = 'em_dia' | 'a_verificar' | 'sem_registro'

export interface ValidadeModulo {
  id: string
  titulo: string
  nomeArquivo: string
  revisadoEm: string | null
  /** Quantas versões publicadas se passaram desde a revisão (null sem registro). */
  versoesAtras: number | null
  estado: EstadoValidade
  nota?: string
}

/** Compara duas versões numéricas ("0.0.289" x "0.0.275"). */
function compararVersao(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0)
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (d !== 0) return d
  }
  return 0
}

/**
 * Distância em versões. O Skip incrementa só o último número a cada publicação,
 * então a diferença no patch é a contagem real de publicações.
 */
export function versoesDesde(revisadoEm: string, atual: string = VERSAO_ATUAL): number {
  const a = revisadoEm.split('.').map((n) => parseInt(n, 10) || 0)
  const b = atual.split('.').map((n) => parseInt(n, 10) || 0)
  if (b[0] !== a[0] || b[1] !== a[1]) {
    // mudança de minor/major: não dá para contar publicações — trata como muito atrás
    return 999
  }
  return Math.max(0, b[2] - a[2])
}

/** Validade de cada módulo da auditoria, na ordem em que aparecem na tela. */
export function validadeDosModulos(atual: string = VERSAO_ATUAL): ValidadeModulo[] {
  return MODULOS_AUDITORIA.map((m) => {
    const rev = REVISOES.find((r) => r.id === m.id)
    const revisadoEm = rev?.revisadoEm ?? null
    if (!revisadoEm) {
      return {
        id: m.id,
        titulo: m.doc.titulo,
        nomeArquivo: m.nomeArquivo,
        revisadoEm: null,
        versoesAtras: null,
        estado: 'sem_registro' as const,
        nota: rev?.nota,
      }
    }
    const atras = versoesDesde(revisadoEm, atual)
    return {
      id: m.id,
      titulo: m.doc.titulo,
      nomeArquivo: m.nomeArquivo,
      revisadoEm,
      versoesAtras: atras,
      estado: atras <= LIMITE_VERSOES ? ('em_dia' as const) : ('a_verificar' as const),
      nota: rev?.nota,
    }
  })
}

export interface ResumoValidade {
  versaoAtual: string
  validadeDesde: string
  total: number
  emDia: number
  aVerificar: number
  semRegistro: number
  /** Percentual de módulos conferidos dentro do limite. */
  percentualEmDia: number
  /** Módulo mais desatualizado (o que o auditor deve abrir primeiro). */
  maisAtrasado: ValidadeModulo | null
  proximaRevisaoCompleta: string
  /** Dias até a próxima auditoria completa (pode ser negativo se venceu). */
  diasParaProximaRevisao: number
}

export function resumoValidade(atual: string = VERSAO_ATUAL): ResumoValidade {
  const lista = validadeDosModulos(atual)
  const emDia = lista.filter((m) => m.estado === 'em_dia').length
  const aVerificar = lista.filter((m) => m.estado === 'a_verificar').length
  const semRegistro = lista.filter((m) => m.estado === 'sem_registro').length
  const comRegistro = lista.filter((m) => m.versoesAtras !== null)
  const maisAtrasado =
    comRegistro.length > 0
      ? [...comRegistro].sort((a, b) => (b.versoesAtras ?? 0) - (a.versoesAtras ?? 0))[0]
      : null

  const hoje = new Date()
  const alvo = new Date(`${PROXIMA_REVISAO_COMPLETA}T00:00:00`)
  const dias = Math.round((alvo.getTime() - hoje.getTime()) / 86400000)

  return {
    versaoAtual: atual,
    validadeDesde: VALIDADE_DESDE,
    total: lista.length,
    emDia,
    aVerificar,
    semRegistro,
    percentualEmDia: lista.length ? Math.round((emDia / lista.length) * 100) : 0,
    maisAtrasado,
    proximaRevisaoCompleta: PROXIMA_REVISAO_COMPLETA,
    diasParaProximaRevisao: dias,
  }
}

/** Verdadeiro quando compararVersao(a) < compararVersao(b) — usado nos testes. */
export function versaoAnterior(a: string, b: string): boolean {
  return compararVersao(a, b) < 0
}
