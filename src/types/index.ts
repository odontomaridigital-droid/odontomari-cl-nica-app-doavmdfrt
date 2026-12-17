export interface User {
  id: string
  email: string
  name: string
  /** `leitura` = conta só-leitura usada pelos bots; não altera nada */
  role: 'admin' | 'recepcao' | 'leitura'
  /** true = acesso desativado: não entra no sistema, histórico preservado */
  inativo?: boolean
  /**
   * Flag financeira (Fase 2, migração 0060): pode lançar/dar baixa no
   * financeiro. Admin tem sempre; recepção só com a flag ligada (só o admin
   * altera — regra campo a campo da migração 0061).
   */
  pode_lancar_financeiro?: boolean
  /**
   * Imagem do punho assinado da DENTISTA (migração 0090) — cola no PDF da
   * receita e, nas rodadas seguintes, no pedido de exame. Cada profissional
   * assina com o próprio punho; o arquivo é de cada usuário, não da clínica.
   */
  assinatura?: string
  /*
   * DADOS DA DENTISTA (migração 0096) — saíram de `configuracoes` para cá
   * porque configuração é UMA por clínica: com duas dentistas, a segunda
   * sobrescrevia o CPF e o CRO da primeira. Todos opcionais (a recepção não
   * tem CRO e nunca terá).
   *
   * `dentista_cpf` e `dentista_data_nascimento` chegam ao navegador SÓ para o
   * dono do registro: o campo é `hidden` no servidor e o hook
   * memed_campos_dentista.js libera apenas para quem é o próprio usuário.
   */
  dentista_cpf?: string
  dentista_data_nascimento?: string
  /** Texto livre: a Memed não publica lista fechada de valores. */
  dentista_sexo?: string
  dentista_cro_numero?: string
  dentista_cro_uf?: string
  dentista_cro_cidade?: string
  dentista_especialidade?: string
  /** Identidade desta dentista na plataforma de prescrição (Memed). */
  memed_external_id?: string
  /** Nome da coleção PB do registro (sempre 'users') — usado para montar a URL do arquivo */
  collectionName?: string
  avatar?: string
  created: string
  updated: string
}

/**
 * Tipo de atendimento = como a agenda abre o horário (avaliação, retorno,
 * urgência). Tem duração, não tem preço: o valor vem do procedimento feito.
 */
export interface TipoAtendimento {
  id: string
  nome: string
  duracao_minutos: number
  descricao?: string
  /** Retorno sugerido em dias ao usar este tipo */
  retorno_dias_padrao?: number
  ativo?: boolean
  created?: string
  updated?: string
}

export type ProcedimentoCategoria =
  | 'diagnostico'
  | 'preventivo'
  | 'restaurador'
  | 'endodontia'
  | 'periodontia'
  | 'cirurgia'
  | 'implante'
  | 'protese'
  | 'estetica'
  | 'harmonizacao'
  | 'outro'

/**
 * Procedimento clínico = o que se faz e se cobra (coroa, implante,
 * endodontia). Vive no orçamento e no prontuário, e é o que tem valor.
 */
export interface Procedimento {
  id: string
  nome: string
  categoria: ProcedimentoCategoria
  valor?: number
  codigo?: string
  observacoes?: string
  ativo?: boolean
  /**
   * Migração 0099: restaurações e onlay pedem as faces do dente (cruz de
   * faces + classe de Black) na hora de planejar. False = igual a sempre.
   */
  exige_faces?: boolean
  created?: string
  updated?: string
}

/** Convênio (plano odontológico) — cadastro próprio, lista gerenciável em Configurações */
export interface Convenio {
  id: string
  nome: string
  ativo?: boolean
  created?: string
  updated?: string
}

export interface Paciente {
  id: string
  nome: string
  telefone: string
  email?: string
  data_nascimento?: string
  cpf?: string
  endereco?: string
  cep?: string
  logradouro?: string
  numero?: string
  complemento?: string
  bairro?: string
  cidade?: string
  uf?: string
  observacoes?: string
  /** Preferência de horário de atendimento */
  preferencia_horario_tipo?: PreferenciaHorarioTipo | ''
  preferencia_horario_de?: string
  preferencia_horario_ate?: string
  preferencia_horario_obs?: string
  /** Como o paciente chegou à clínica (marketing futuro) */
  origem?: string
  origem_complemento?: string
  /** Colunas de planilha importada sem campo próprio no banco (nada é descartado) */
  extras?: Record<string, unknown> | null
  /** Foto do paciente (arquivo no PocketBase) */
  foto?: string
  /**
   * Convênio e dados clínicos — seção recolhível do cadastro (v0.0.304+).
   * O convênio é SEMPRE "Particular" por padrão (v0.0.306) — os campos do
   * plano só existem para convênio diferente de Particular; tem_convenio
   * espelha se há convênio de verdade. menor_idade é CALCULADO pela data de
   * nascimento (v0.0.307) — sem data, vale a flag antiga gravada; ao salvar,
   * o campo é sincronizado com o cálculo. Ao limpar um condicional, os
   * campos do bloco são LIMPOS no app antes de gravar.
   */
  tem_convenio?: boolean
  /** Convênio do paciente = vínculo com a coleção "convenios" (nunca texto solto) */
  convenio?: string
  convenio_carteirinha?: string
  convenio_titular?: string
  convenio_ans?: string
  convenio_contrato?: string
  menor_idade?: boolean
  responsavel_nome?: string
  responsavel_cpf?: string
  responsavel_telefone?: string
  responsavel_parentesco?: string
  rg?: string
  cartao_sus?: string
  estado_civil?: string
  nacionalidade?: string
  profissao?: string
  empresa?: string
  nome_pai?: string
  nome_mae?: string
  telefone_fixo?: string
  contato_emergencia?: string
  /** Quem indicou: vínculo com OUTRO paciente da base (nunca texto solto) */
  indicado_por_paciente?: string
  /** Recibo: quem paga não é o paciente */
  recibo_outro_pagador?: boolean
  recibo_pagador_nome?: string
  recibo_pagador_cpf?: string
  recibo_parentesco?: string
  /** S2 (Fase 2): arquivamento em vez de exclusão — campos só alteráveis pelo admin */
  motivo_arquivamento?: string
  arquivado_em?: string
  arquivado_por?: string
  created?: string
  updated?: string
  /**
   * Só no ÍNDICE DE BUSCA do seletor (pacientesService.getIndiceBusca): data
   * da última consulta que conta como atendimento. NÃO é coluna do banco.
   */
  ultima_consulta?: string
}

export type PreferenciaHorarioTipo =
  | 'manha'
  | 'tarde'
  | 'apos17'
  | 'manha_e_tarde'
  | 'faixa'
  | 'livre'

export type ConsultaStatus = 'agendada' | 'confirmada' | 'realizada' | 'cancelada' | 'faltou'

export interface Consulta {
  id: string
  paciente: string
  /**
   * Um ou mais tipos de atendimento (maxSelect 10 na migração 0093).
   * Registro antigo pode chegar como string única; use os helpers de
   * `src/lib/tiposConsulta.ts` (idsTipoAtendimento / tiposDaConsulta) em vez
   * de comparar com string direto.
   */
  tipo_atendimento: string | string[]
  data: string // ISO date string or YYYY-MM-DD
  hora_inicio: string // HH:MM
  duracao_minutos: number
  hora_fim: string // HH:MM
  status: ConsultaStatus
  observacoes?: string
  lembrete_enviado?: boolean
  lembrete_data_envio?: string
  lembrete_enviado_por?: string
  created?: string
  updated?: string
  // expanded fields
  expand?: {
    paciente?: Paciente
    /** Um tipo (registro antigo) ou lista de tipos (agendamento com vários) */
    tipo_atendimento?: TipoAtendimento | TipoAtendimento[]
  }
}

export interface Prontuario {
  id: string
  paciente: string
  consulta?: string
  data: string
  procedimentos: string
  anotacoes?: string
  dente_regiao?: string
  /** Prazo clínico de retorno em dias, definido no atendimento */
  retorno_dias?: number
  /** Data calculada de retorno (data + retorno_dias) */
  retorno_data?: string
  /** Marca que o paciente já retornou (sai da lista de vencidos) */
  retorno_cumprido?: boolean
  /** Exclusão lógica (mig 0098): evolução cancelada fica riscada, nunca apagada */
  cancelada_em?: string
  cancelada_por?: string
  created?: string
  updated?: string
  expand?: {
    paciente?: Paciente
    consulta?: Consulta
    cancelada_por?: UsuarioExpandido
  }
}

/**
 * Estado de um dente no odontograma de UM planejamento de tratamento.
 * O mesmo paciente pode ter vários planejamentos, cada um com seu mapa.
 */
export interface OdontogramaRegistro {
  id: string
  /** Planejamento dono deste mapa */
  orcamento: string
  /** Mantido para consulta e histórico */
  paciente?: string
  dente: number
  condicao: string
  faces?: string[]
  observacao?: string
  registrado_por?: string
  data: string
  created?: string
  updated?: string
  expand?: {
    paciente?: Paciente
    registrado_por?: User
  }
}

/** Modelo de receita pronto (pós-cirúrgico, antibiótico, analgésico...) */
export interface ReceitaModelo {
  id: string
  nome: string
  categoria: string
  descricao?: string
  itens: ItemReceita[]
  orientacoes?: string
  ativo?: boolean
  created?: string
  updated?: string
}

/** Campanha de marketing da clínica */
export interface Campanha {
  id: string
  nome: string
  canal: string
  status: string
  inicio?: string
  fim?: string
  investimento?: number
  objetivo?: string
  publico?: string
  observacoes?: string
  utm?: string
  responsavel?: string
  created?: string
  updated?: string
}

/** Item da pauta de conteúdo combinada com o produtor */
export interface Conteudo {
  id: string
  titulo: string
  formato: string
  canal: string
  status: string
  tema?: string
  publico_alvo?: string
  data_publicacao?: string
  link?: string
  observacoes?: string
  campanha?: string
  responsavel?: string
  created?: string
  updated?: string
  expand?: {
    campanha?: Campanha
  }
}

/** Modelo de anamnese editável pela dentista */
export interface AnamneseModelo {
  id: string
  nome: string
  descricao?: string
  /** Array de seções com questões (mesma forma de ANAMNESE_SECOES) */
  secoes: unknown
  ativo?: boolean
  padrao?: boolean
  created?: string
  updated?: string
}

/** Modelo de documento (cuidados pós-cirúrgicos, orientações, atestado...) */
export interface DocumentoModelo {
  id: string
  titulo: string
  categoria: string
  /** Corpo com placeholders: {paciente}, {primeiro_nome}, {data}, {clinica}, {dentista}, {cro}, {procedimento} */
  corpo: string
  ativo?: boolean
  created?: string
  updated?: string
}

/** Documento já emitido para um paciente, com o texto final congelado */
export interface DocumentoEmitido {
  id: string
  paciente: string
  modelo?: string
  titulo: string
  categoria: string
  corpo: string
  autor?: string
  data: string
  enviado_em?: string
  enviado_canal?: string
  /** Assinatura do paciente no termo/documento (mig 0056) */
  assinatura_imagem?: string
  assinatura_data?: string
  assinatura_paciente?: string
  assinatura_por?: string
  created?: string
  updated?: string
  expand?: {
    paciente?: Paciente
    autor?: User
    assinatura_por?: User
  }
}

/** Anexo do prontuário (RX, foto ou PDF), por paciente */
export interface AnexoPaciente {
  id: string
  paciente: string
  titulo: string
  tipo: 'imagem' | 'pdf'
  arquivo: string
  data: string
  observacao?: string
  autor?: string
  created?: string
  updated?: string
  expand?: {
    paciente?: Paciente
    autor?: User
  }
}

export interface ItemOrcamento {
  procedimento: string
  valor: number
  dente?: string
  /** id do procedimento do catálogo, quando escolhido de lá */
  procedimento_id?: string
  /**
   * Faces do dente (migração 0099 / facesDente.ts) — itens antigos não têm
   * nenhum destes campos e continuam exibindo só o dente ("16").
   */
  /** Faces escolhidas na cruz (ordem e siglas ficam por conta de facesDente.ts) */
  faces?: FaceDente[]
  /** Cervical é campo separado: não conta como face (V + Cervical = 1 face) */
  cervical?: boolean
  /** Classe de Black escolhida/sugerida — NUNCA aparece no PDF do paciente */
  classe_black?: string
  /** Quantidade de faces gravada (cervical não conta) — só registro, sem preço */
  qtd_faces?: number
}

import type { FaceDente } from '@/lib/odontograma'

/**
 * Situação do planejamento:
 * aberto     → criado, aguardando o paciente decidir
 * aceito     → paciente aprovou (recepção ou dentista registra)
 * concluido  → tratamento executado
 * recusado   → paciente não aceitou (mantido porque a informação existe)
 */
export type OrcamentoStatus = 'aberto' | 'aceito' | 'concluido' | 'recusado'

export interface Orcamento {
  id: string
  paciente: string
  data: string
  status: OrcamentoStatus
  itens: ItemOrcamento[]
  valor_total: number
  observacoes?: string
  validade_dias?: number
  /**
   * Desconto e condição de recebimento (migração 0104). Todos opcionais:
   * planejamento antigo sem eles abre com o total simples (soma dos itens).
   */
  /** 'percentual' = desconto em % do subtotal; 'valor' = desconto em R$ */
  desconto_tipo?: 'percentual' | 'valor'
  /** Valor do desconto na unidade de desconto_tipo (sempre ≥ 0) */
  desconto_valor?: number
  /** Como será pago — texto curto ("À vista", "Parcelado em 3x", "50% entrada + 2x") */
  condicao_recebimento?: string
  /** Total geral após o desconto — gravado junto para o PDF não recalcular errado */
  total_geral?: number
  /** Data em que o paciente aceitou */
  aceito_em?: string
  /** Quem registrou o aceite */
  aceito_por?: string
  /** Data em que o tratamento foi concluído */
  concluido_em?: string
  /** Como o paciente paga (dinheiro, PIX, cartão, cheque...) */
  condicao_pagamento?: string
  /** Máquina usada, quando for cartão */
  maquina?: string
  /** Em quantas parcelas */
  num_parcelas?: number
  /** Assinatura do paciente no aceite (mig 0056) */
  assinatura_imagem?: string
  assinatura_data?: string
  assinatura_paciente?: string
  assinatura_por?: string
  created?: string
  updated?: string
  expand?: {
    paciente?: Paciente
    aceito_por?: User
    condicao_pagamento?: CondicaoPagamento
    maquina?: Maquina
    assinatura_por?: User
  }
}

/** Campos de assinatura do paciente, comuns a planejamento, anamnese e termo */
export interface CamposAssinatura {
  assinatura_imagem?: string
  assinatura_data?: string
  assinatura_paciente?: string
  assinatura_por?: string
  expand?: {
    assinatura_por?: User
  }
}

/** Máquina de cartão (adquirente), com prazo de repasse e taxa por modalidade */
export interface Maquina {
  id: string
  nome: string
  ativo?: boolean
  /** Dias até o dinheiro cair. 0 = mesmo dia */
  dias_debito?: number
  dias_credito_vista?: number
  dias_credito_parcelado?: number
  dias_pix?: number
  /** Taxa em % descontada pela máquina */
  taxa_debito?: number
  taxa_credito_vista?: number
  taxa_credito_parcelado?: number
  taxa_pix?: number
  observacoes?: string
  created?: string
  updated?: string
}

export type CondicaoTipo =
  | 'dinheiro'
  | 'pix'
  | 'cartao_credito'
  | 'cartao_debito'
  | 'cheque'
  | 'boleto'

/**
 * Como o dinheiro entra no contas a receber:
 * um_lancamento  → cartão: cai tudo de uma vez na data do repasse
 * por_parcela    → uma conta por parcela, cada uma no seu vencimento
 * na_compensacao → cheque
 */
export type FormaLancamento = 'um_lancamento' | 'por_parcela' | 'na_compensacao'

/** Condição = como o paciente paga. A forma (parcelamento) fica dentro dela. */
export interface CondicaoPagamento {
  id: string
  nome: string
  tipo: CondicaoTipo
  maquina?: string
  permite_parcelamento?: boolean
  /** 0 = sem limite (a máquina limita) */
  max_parcelas?: number
  forma_lancamento: FormaLancamento
  ativo?: boolean
  created?: string
  updated?: string
  expand?: {
    maquina?: Maquina
  }
}

export type ContaReceberStatus = 'previsto' | 'recebido' | 'cancelado'

/** Uma conta a receber. Cartão = uma só no repasse; os outros, uma por parcela. */
export interface ContaReceber {
  id: string
  paciente?: string
  orcamento?: string
  condicao?: string
  maquina?: string
  descricao?: string
  /** Valor que o paciente deve */
  valor: number
  /** Valor que efetivamente cai (valor menos a taxa) */
  valor_liquido?: number
  taxa_percentual?: number
  parcela?: number
  total_parcelas?: number
  /** Data em que o dinheiro deve entrar */
  vencimento: string
  status: ContaReceberStatus
  recebido_em?: string
  observacoes?: string
  // ---- Receita Saúde (migration 0028) ----
  /** Data efetiva em que o dinheiro entrou */
  pago_em?: string
  /** O recibo eletrônico (Receita Saúde) deste pagamento já foi emitido? */
  recibo_emitido?: boolean
  recibo_emitido_em?: string
  /** Identificador devolvido na emissão, para conferência */
  recibo_numero?: string
  recibo_marcado_por?: string
  /** Pagamento sem recibo por natureza (cortesia, valor zero) */
  sem_recibo?: boolean
  sem_recibo_motivo?: string
  created?: string
  updated?: string
  expand?: {
    paciente?: Paciente
    orcamento?: Orcamento
    condicao?: CondicaoPagamento
    maquina?: Maquina
  }
}

/**
 * Mensagem configurável. As finalidades cobrem o aniversário (Agenda) e as
 * seis listas de contato de /oportunidades — o texto de cada uma é editável
 * na tela, nunca fixo no código.
 */
export interface MensagemAutomatica {
  id: string
  nome: string
  finalidade: FinalidadeMensagem
  texto: string
  ativo?: boolean
  created?: string
  updated?: string
}

/** Registro de uma mensagem já enviada a um paciente */
export interface EnvioMensagem {
  id: string
  paciente: string
  mensagem?: string
  finalidade: FinalidadeMensagem
  /** Ano de referência: no ano seguinte a pessoa volta a aparecer pendente */
  ano_referencia: number
  canal: 'whatsapp_manual' | 'whatsapp_api'
  status: 'enviado' | 'falhou'
  enviado_em?: string
  enviado_por?: string
  observacoes?: string
  created?: string
  updated?: string
  expand?: {
    paciente?: Paciente
    mensagem?: MensagemAutomatica
    enviado_por?: User
  }
}

export interface BloqueioAgenda {
  id: string
  data: string
  dia_inteiro?: boolean
  hora_inicio?: string
  hora_fim?: string
  motivo?: string
  tipo?: 'bloqueio' | 'desbloqueio_fds'
  created?: string
  updated?: string
}

export interface ClinicaConfig {
  horario_inicio: string
  horario_fim: string
  intervalo_minutos: number
  bloquear_fins_de_semana: boolean
  nome_clinica: string
  telefone_clinica: string
  mensagem_lembrete_padrao: string
  /** Dados do dentista para assinatura de receitas */
  dentista_nome?: string
  /**
   * CRO como aparece IMPRESSO na receita (ex.: "CRO-SP 108.613").
   * NÃO é o mesmo que o CRO em campos separados abaixo: este é o texto do PDF,
   * e mexer nele muda o que já está impresso. Mantido por compatibilidade.
   */
  dentista_cro?: string
  /** Receita digital (Etapa 0): CPF da dentista, exigido na assinatura */
  dentista_cpf?: string
  /** CRO em partes — número, UF e cidade de inscrição (a plataforma pede assim) */
  dentista_cro_numero?: string
  dentista_cro_uf?: string
  dentista_cro_cidade?: string
  dentista_especialidade?: string
  /** Identidade da dentista na plataforma de prescrição (Etapa 1) */
  memed_usuario_externo?: string
  /** Meta de faturamento mensal da clínica, em R$ — um único valor, vale para todos os meses */
  meta_faturamento_mensal?: number
  /**
   * Título da dentista impresso no PDF e nas mensagens (migração 0090):
   * "Dr." ou "Dra." — "Dra. Marinalva" sai sob a linha de assinatura.
   * VAZIO por padrão: sem título cadastrado sai só o nome (correção de
   * 10/12/2026 — antes o padrão era 'Dr.' e imprimia "Dr. Marinalva").
   */
  dentista_titulo?: '' | 'Dr.' | 'Dra.'
  /**
   * URL da imagem do punho assinado da dentista que emite (migração 0090,
   * campo assinatura do users). Preenchida por quem chama gerarPdfReceita;
   * sem ela, o PDF sai com a linha de assinatura em branco.
   */
  assinatura_url?: string
}

import type { RespostasAnamnese } from '@/lib/anamneseModelo'
import type { FinalidadeMensagem } from '@/lib/mensagens'

export interface Anamnese {
  id: string
  paciente: string
  autor?: string
  modelo?: string
  respostas: RespostasAnamnese
  data: string
  /** Assinatura do paciente ao finalizar (mig 0056) */
  assinatura_imagem?: string
  assinatura_data?: string
  assinatura_paciente?: string
  assinatura_por?: string
  created?: string
  updated?: string
  expand?: {
    autor?: User
    assinatura_por?: User
  }
}

/** Item de medicamento dentro de uma receita emitida */
export interface ItemReceita {
  /** id do medicamento do catálogo, quando escolhido de lá; ausente quando digitado livremente */
  medicamento_id?: string
  nome: string
  apresentacao?: string
  posologia: string
}

export interface Medicamento {
  id: string
  nome: string
  apresentacao?: string
  posologia_padrao?: string
  ativo?: boolean
  created?: string
  updated?: string
}

export type ReceitaOrigem = 'manual' | 'birdid'

export interface Receita {
  id: string
  paciente: string
  autor?: string
  itens: ItemReceita[]
  orientacoes?: string
  origem: ReceitaOrigem
  data: string
  /**
   * Assinatura digital (migração 0077). Tudo opcional e vazio nesta etapa:
   * a integração (Memed) só entra quando o dono tiver o par de chaves.
   * Receita sem `assinado` é o receituário simples de sempre.
   */
  assinado?: boolean
  assinatura_provider?: string
  assinatura_status?: string
  assinatura_id?: string
  assinatura_hash?: string
  assinado_em?: string
  assinado_por?: string
  /** PDF da receita guardado no próprio registro (arquivo protegido) */
  pdf_assinado?: string
  link_paciente?: string
  erro_assinatura?: string
  created?: string
  updated?: string
  expand?: {
    autor?: User
  }
}

// =================== FINANCEIRO ===================

/** Como o dinheiro entrou (ou vai entrar) na clínica */
export type MeioPagamento =
  | 'dinheiro'
  | 'pix'
  | 'cartao_credito'
  | 'cartao_debito'
  | 'cheque'
  | 'boleto'

export const ROTULO_MEIO_PAGAMENTO: Record<MeioPagamento, string> = {
  dinheiro: 'Dinheiro',
  pix: 'PIX',
  cartao_credito: 'Cartão de crédito',
  cartao_debito: 'Cartão de débito',
  cheque: 'Cheque',
  boleto: 'Boleto',
}

/** Usuário expandido (nome para auditoria: quem lançou / quem deu a baixa) */
export interface UsuarioExpandido {
  id: string
  name?: string
  email?: string
}

/** Área de recebimento do contas a receber (Cirurgia, Prótese, Endodontia...) */
export interface AreaReceita {
  id: string
  nome: string
  /** Cor da área no dashboard (nome da paleta: vermelho, roxo, azul...) — migração 0054 */
  cor?: string
  ativa?: boolean
  ordem?: number
  created?: string
  updated?: string
}

/** Parcela de uma receita financeira */
export interface ParcelaFinanceira {
  id: string
  receita: string
  numero: number
  total_parcelas: number
  valor: number
  vencimento: string
  status: 'aberta' | 'paga'
  data_pagamento?: string
  meio_pagamento?: MeioPagamento
  /** Quem deu a baixa (auditoria — migração 0055) */
  pago_por?: string
  /** Recibo (Receita Saúde) — migração 0064: são EXATAMENTE estes 4 campos na parcela */
  recibo_emitido?: boolean
  recibo_emitido_em?: string
  recibo_numero?: string
  recibo_marcado_por?: string
  /** Marcação de "sem recibo", com motivo (também existem na parcela) */
  sem_recibo?: boolean
  sem_recibo_motivo?: string
  created?: string
  updated?: string
  expand?: {
    receita?: ReceitaFinanceira
    pago_por?: UsuarioExpandido
  }
}

/**
 * Receita financeira (Contas a Receber). O status é DERIVADO das parcelas:
 * aberta enquanto houver parcela aberta, paga quando todas forem pagas.
 */
export interface ReceitaFinanceira {
  id: string
  paciente?: string
  /** Planejamento de Tratamento de origem (opcional) — nome interno mantido */
  orcamento?: string
  area?: string
  descricao: string
  valor_total: number
  num_parcelas?: number
  meio_pagamento?: MeioPagamento
  observacoes?: string
  /** Quem lançou o recebimento (auditoria — migração 0055) */
  lancado_por?: string
  created?: string
  updated?: string
  expand?: {
    paciente?: Paciente
    orcamento?: Orcamento
    area?: AreaReceita
    lancado_por?: UsuarioExpandido
  }
}

/** Categoria de despesa (Materiais, Laboratório, Aluguel...) */
export interface CategoriaDespesa {
  id: string
  nome: string
  ativa?: boolean
  ordem?: number
  created?: string
  updated?: string
}

/** Despesa da clínica (Contas a Pagar) */
export interface Despesa {
  id: string
  descricao: string
  categoria?: string
  valor: number
  vencimento: string
  status: 'aberta' | 'paga'
  data_pagamento?: string
  meio_pagamento?: MeioPagamento
  recorrente_mensal?: boolean
  fornecedor?: string
  num_parcelas?: number
  lancado_por?: string
  pago_por?: string
  created?: string
  updated?: string
  expand?: {
    categoria?: CategoriaDespesa
    lancado_por?: UsuarioExpandido
    pago_por?: UsuarioExpandido
  }
}

/** Parcela de uma despesa parcelada (Contas a Pagar) */
export interface ParcelaDespesa {
  id: string
  despesa: string
  numero: number
  total_parcelas: number
  valor: number
  vencimento: string
  status: 'aberta' | 'paga'
  data_pagamento?: string
  meio_pagamento?: MeioPagamento
  created?: string
  updated?: string
  expand?: {
    despesa?: Despesa
    pago_por?: UsuarioExpandido
  }
}
