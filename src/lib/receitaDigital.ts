/**
 * Receita digital — ETAPA 0 (sem integração).
 *
 * Este arquivo é a REGRA da receita, num só lugar, sem nenhum import: assim ela
 * pode ser testada fora do navegador (tests/receitaDigital.test.mjs).
 *
 *  1. `prontidaoReceitaDigital` — "dá para emitir receita digital hoje?" em
 *     quatro itens independentes: a plataforma configurada, o certificado, os
 *     dados da dentista e os dados do paciente. Cada item traz ✓/✗ e O QUE FAZER.
 *     Sem isso a dentista só descobre que falta CPF no momento de assinar.
 *
 *  2. `camposObrigatoriosDoPaciente` — a REGRA DO DONO (09/12/2026), textual:
 *     "Quando for fazer a receita, verifica os campos obrigatórios e solicita
 *     antes de prosseguir." Os obrigatórios são nome completo, CPF, data de
 *     nascimento, telefone e E-MAIL. O e-mail entrou em 12/12/2026 (Passo 1 da
 *     integração Memed): a Memed exige nome, e-mail, celular, data de
 *     nascimento e CPF do paciente para liberar as chaves de produção — sem o
 *     e-mail no cadastro, o botão de prescrever não aparece.
 *
 * Nada aqui toca rede nem navegador.
 */

// ======================= VALIDAÇÃO DE CAMPO =======================

/** Só os dígitos de um texto. */
export function apenasDigitos(v?: string | null): string {
  return (v || '').replace(/\D/g, '')
}

/**
 * Valida CPF pelos dois dígitos verificadores.
 * Campo preenchido não é suficiente: CPF errado faz a plataforma recusar na
 * hora de assinar, que é o pior momento possível.
 */
export function cpfValido(valor?: string | null): boolean {
  const d = apenasDigitos(valor)
  if (d.length !== 11) return false
  // sequências repetidas (111.111.111-11) passam no cálculo, mas não existem
  if (/^(\d)\1{10}$/.test(d)) return false

  let soma = 0
  for (let i = 0; i < 9; i++) soma += parseInt(d[i], 10) * (10 - i)
  let resto = (soma * 10) % 11
  if (resto === 10) resto = 0
  if (resto !== parseInt(d[9], 10)) return false

  soma = 0
  for (let i = 0; i < 10; i++) soma += parseInt(d[i], 10) * (11 - i)
  resto = (soma * 10) % 11
  if (resto === 10) resto = 0
  return resto === parseInt(d[10], 10)
}

/** Formata CPF para 000.000.000-00 enquanto digita. */
export function formatarCpf(valor?: string | null): string {
  const d = apenasDigitos(valor).slice(0, 11)
  if (d.length <= 3) return d
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`
}

/**
 * Normaliza telefone para o formato que a plataforma espera: DDI + DDD + número.
 * A base da clínica costuma ter 10 dígitos (fixo) ou celular antigo sem o 9.
 * Recolocamos o nono dígito quando o número é celular no formato antigo.
 */
export function telefoneParaPlataforma(valor?: string | null): string | null {
  const d = apenasDigitos(valor)
  if (d.length === 13 && d.startsWith('55')) return d
  if (d.length === 11) return `55${d}`
  if (d.length === 10) {
    const ddd = d.slice(0, 2)
    const numero = d.slice(2)
    if (numero.startsWith('9')) return `55${ddd}9${numero}`
    return `55${d}` // fixo: a plataforma aceita, mas não recebe WhatsApp
  }
  return null
}

/** O número é celular? Fixo recebe SMS, não WhatsApp. */
export function ehCelular(valor?: string | null): boolean {
  const d = apenasDigitos(valor)
  if (d.length === 11) return d[2] === '9'
  if (d.length === 10) return d[2] === '9'
  return false
}

/** A receita exige nome E sobrenome: "Maria" sozinho não identifica o paciente. */
export function nomeCompletoOk(nome?: string | null): boolean {
  const partes = (nome || '')
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 1)
  return partes.length >= 2
}

/** Data de nascimento preenchida e em formato válido. */
export function dataNascimentoOk(data?: string | null): boolean {
  if (!data) return false
  const iso = data.split(' ')[0].split('T')[0]
  const d = new Date(`${iso}T12:00:00`)
  if (Number.isNaN(d.getTime())) return false
  const ano = d.getFullYear()
  return ano > 1900 && d.getTime() <= Date.now()
}

/** E-mail com formato mínimo aceitável (usado pela Etapa 1, não pela regra atual). */
export function emailOk(email?: string | null): boolean {
  const v = (email || '').trim()
  if (!v) return false
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)
}

// ======================= REGRA DO DONO =======================

/** Os cinco campos que a receita exige do paciente, na ordem em que a tela pergunta. */
export type CampoObrigatorioPaciente = 'nome' | 'cpf' | 'data_nascimento' | 'telefone' | 'email'

export interface DadosPacienteCadastro {
  nome?: string | null
  cpf?: string | null
  data_nascimento?: string | null
  telefone?: string | null
  email?: string | null
}

export interface CampoFaltando {
  campo: CampoObrigatorioPaciente
  /** Rótulo curto do campo, como aparece no formulário. */
  rotulo: string
  /** Por que a receita precisa deste dado, em uma frase. */
  motivo: string
}

/**
 * O que falta no cadastro para prescrever. Lista vazia = paciente liberado.
 * A hora de corrigir é antes de começar a receita, não no momento de salvar:
 * a dentista está com o paciente na cadeira e o cadastro está aberto.
 * O e-mail é o quinto obrigatório (12/12/2026, exigência da Memed — RDC e
 * critérios de homologação: chaves de produção só saem com e-mail do paciente).
 */
export function camposObrigatoriosDoPaciente(p: DadosPacienteCadastro): CampoFaltando[] {
  const faltando: CampoFaltando[] = []

  if (!(p.nome || '').trim()) {
    faltando.push({
      campo: 'nome',
      rotulo: 'Nome completo',
      motivo: 'A receita precisa identificar o paciente.',
    })
  } else if (!nomeCompletoOk(p.nome)) {
    faltando.push({
      campo: 'nome',
      rotulo: 'Nome completo',
      motivo: 'Falta o sobrenome — a receita precisa do nome completo.',
    })
  }

  if (!(p.cpf || '').trim()) {
    faltando.push({
      campo: 'cpf',
      rotulo: 'CPF',
      motivo: 'O CPF identifica o paciente na receita.',
    })
  } else if (!cpfValido(p.cpf)) {
    faltando.push({
      campo: 'cpf',
      rotulo: 'CPF',
      motivo: 'O CPF do cadastro não é válido — confira os números.',
    })
  }

  if (!dataNascimentoOk(p.data_nascimento)) {
    faltando.push({
      campo: 'data_nascimento',
      rotulo: 'Data de nascimento',
      motivo: 'A data de nascimento entra na receita.',
    })
  }

  if (!telefoneParaPlataforma(p.telefone)) {
    faltando.push({
      campo: 'telefone',
      rotulo: 'Telefone',
      motivo: 'É por ele que o paciente recebe a receita.',
    })
  }

  if (!emailOk(p.email)) {
    faltando.push({
      campo: 'email',
      rotulo: 'E-mail',
      motivo: 'A plataforma de prescrição exige o e-mail do paciente.',
    })
  }

  return faltando
}

/** Atalho: o paciente tem os cinco campos obrigatórios (incl. e-mail)? */
export function pacienteLiberadoParaReceita(p: DadosPacienteCadastro): boolean {
  return camposObrigatoriosDoPaciente(p).length === 0
}

/** Texto de apoio ao diálogo: "faltam 3 dados" / "falta 1 dado". */
export function resumoFaltando(qtd: number): string {
  if (qtd <= 0) return 'Tudo preenchido'
  return qtd === 1 ? 'falta 1 dado' : `faltam ${qtd} dados`
}

// ======================= PRONTIDÃO (4 ITENS) =======================

export type EstadoItem = 'ok' | 'falta' | 'por_paciente'

export interface ItemProntidao {
  id: 'plataforma' | 'certificado' | 'dentista' | 'paciente'
  titulo: string
  estado: EstadoItem
  /** O que está como está / o que falta, em uma frase. */
  situacao: string
  /** O que fazer — sempre preenchido quando falta. */
  comoResolver: string
  /** Para onde ir (aba de Configurações, cadastro do paciente…). */
  onde?: string
}

export interface DadosDentista {
  nome?: string | null
  cpf?: string | null
  cro_numero?: string | null
  cro_uf?: string | null
  cro_cidade?: string | null
  especialidade?: string | null
}

export interface DadosPlataforma {
  /** Identidade da dentista na plataforma (memed_usuario_externo). */
  usuarioExterno?: string | null
  /** A assinatura digital está ligada (par de chaves configurado)? Etapa 1. */
  certificadoConfigurado?: boolean
  /** Nome de quem assina, quando houver (ex.: "Bird ID — Dra. Mari"). */
  certificadoNome?: string | null
}

export interface ReceitaDigitalProntidao {
  /** Os nomes que a tarefa pediu, para a tela poder exibir ✓/✗ item a item. */
  memedConfigurada: boolean
  certificadoValido: boolean
  dentistaCompleta: boolean
  /** `null` quando a tela não está presa a um paciente (Configurações). */
  pacienteCompleto: boolean | null
  itens: ItemProntidao[]
  /** Quantos dos quatro estão ok/decididos. */
  totalOk: number
  /** Dá para emitir a receita DIGITAL hoje? */
  pronta: boolean
  /** Dá para emitir o receituário simples (o de sempre)? */
  simplesDisponivel: boolean
}

export const UF_VALIDAS = [
  'AC',
  'AL',
  'AP',
  'AM',
  'BA',
  'CE',
  'DF',
  'ES',
  'GO',
  'MA',
  'MT',
  'MS',
  'MG',
  'PA',
  'PB',
  'PR',
  'PE',
  'PI',
  'RJ',
  'RN',
  'RS',
  'RO',
  'RR',
  'SC',
  'SP',
  'SE',
  'TO',
]

/** CRO número + UF + cidade: os três, preenchidos e com UF válida. */
export function dentistaCadastroCompleto(d: DadosDentista): boolean {
  const numero = apenasDigitos(d.cro_numero)
  const uf = (d.cro_uf || '').trim().toUpperCase()
  const cidade = (d.cro_cidade || '').trim()
  return numero.length > 0 && UF_VALIDAS.includes(uf) && cidade.length >= 2
}

/**
 * Monta a prontidão da receita digital.
 *
 * `paciente` é opcional de propósito: em Configurações não há paciente em
 * atendimento, e inventar um "paciente médio" seria mentira. Sem paciente, o
 * quarto item aparece como "por paciente" — a conferência acontece na hora de
 * emitir, com o paciente real.
 *
 * O receituário simples (PDF baixado, impresso, enviado no WhatsApp) NÃO
 * depende de nada disto — é o que garante "nada muda para quem não usa receita
 * digital".
 */
export function prontidaoReceitaDigital(
  dentista: DadosDentista,
  plataforma: DadosPlataforma,
  paciente?: DadosPacienteCadastro | null,
): ReceitaDigitalProntidao {
  const itens: ItemProntidao[] = []

  // 1. Plataforma de prescrição configurada
  const memedConfigurada = Boolean((plataforma.usuarioExterno || '').trim())
  itens.push({
    id: 'plataforma',
    titulo: 'Plataforma de prescrição configurada',
    estado: memedConfigurada ? 'ok' : 'falta',
    situacao: memedConfigurada
      ? `Identidade da dentista cadastrada: ${plataforma.usuarioExterno}`
      : 'A identidade da dentista na plataforma ainda não foi preenchida.',
    comoResolver: memedConfigurada
      ? 'Nada a fazer por aqui.'
      : 'Etapa 1 (integração): o dono ainda vai fornecer o par de chaves. Até lá a receita sai pelo receituário simples.',
    onde: 'Configurações → Receita digital',
  })

  // 2. Certificado / assinatura digital válido
  const certificadoValido = Boolean(plataforma.certificadoConfigurado)
  itens.push({
    id: 'certificado',
    titulo: 'Certificado de assinatura válido',
    estado: certificadoValido ? 'ok' : 'falta',
    situacao: certificadoValido
      ? `Assinatura ligada${plataforma.certificadoNome ? ` — ${plataforma.certificadoNome}` : ''}.`
      : 'Nenhum certificado configurado.',
    comoResolver: certificadoValido
      ? 'Nada a fazer por aqui.'
      : 'Etapa 1: o certificado (Bird ID ou equivalente) é da dentista e entra junto com a integração.',
    onde: 'Configurações → Receita digital',
  })

  // 3. Cadastro da dentista completo
  const dentistaCompleta =
    (dentista.nome || '').trim().length >= 3 &&
    cpfValido(dentista.cpf) &&
    dentistaCadastroCompleto(dentista)
  itens.push({
    id: 'dentista',
    titulo: 'Cadastro da dentista completo',
    estado: dentistaCompleta ? 'ok' : 'falta',
    situacao: dentistaCompleta
      ? 'Nome, CPF e CRO (número, UF e cidade) preenchidos.'
      : 'Falta dado da dentista: CPF, número do CRO, UF ou cidade de inscrição.',
    comoResolver: dentistaCompleta
      ? 'Nada a fazer por aqui.'
      : 'Preencha CPF, número do CRO, UF e cidade de inscrição nos campos desta aba.',
    onde: 'Configurações → Receita digital',
  })

  // 4. Cadastro do paciente completo (a regra do dono)
  if (!paciente) {
    itens.push({
      id: 'paciente',
      titulo: 'Dados do paciente completos',
      estado: 'por_paciente',
      situacao:
        'Conferido a cada receita: nome completo, CPF, data de nascimento, telefone e e-mail. Faltando algum, o app pede antes de prosseguir.',
      comoResolver:
        'Não precisa fazer nada aqui. O pedido aparece no prontuário, na hora de emitir a receita, e o dado fica salvo no cadastro.',
      onde: 'Prontuário → Receitas',
    })
  } else {
    const faltamPaciente = camposObrigatoriosDoPaciente(paciente)
    const pacienteCompleto = faltamPaciente.length === 0
    itens.push({
      id: 'paciente',
      titulo: 'Dados do paciente completos',
      estado: pacienteCompleto ? 'ok' : 'falta',
      situacao: pacienteCompleto
        ? 'Nome completo, CPF, nascimento, telefone e e-mail preenchidos.'
        : `Falta: ${faltamPaciente.map((f) => f.rotulo).join(', ')}.`,
      comoResolver: pacienteCompleto
        ? 'Nada a fazer por aqui.'
        : 'O app pede só o que falta na hora de emitir a receita e salva no cadastro do paciente.',
      onde: 'Prontuário → Receitas',
    })
  }

  const totalOk = itens.filter((i) => i.estado !== 'falta').length
  const pacienteCompleto =
    itens.find((i) => i.id === 'paciente')?.estado === 'ok'
      ? true
      : itens.find((i) => i.id === 'paciente')?.estado === 'por_paciente'
        ? null
        : false

  return {
    memedConfigurada,
    certificadoValido,
    dentistaCompleta,
    pacienteCompleto,
    itens,
    totalOk,
    pronta: itens.every((i) => i.estado !== 'falta'),
    // O receituário simples nunca depende da plataforma nem do certificado.
    simplesDisponivel: true,
  }
}
