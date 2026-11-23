/**
 * Regras de validação dos dados que a prescrição digital exige.
 *
 * POR QUÊ: a plataforma de prescrição (Memed) exige nome com sobrenome, e-mail,
 * celular, data de nascimento e CPF. Se o dado estiver errado, ela só recusa no
 * momento de assinar — com a dentista no meio do atendimento. Aqui a checagem
 * acontece antes de abrir a plataforma, com mensagem clara do que corrigir.
 *
 * DECISÃO DO DONO (23/11/2026): NÃO travar CPF e nascimento no cadastro do
 * paciente. A recepção não deve perder tempo pedindo CPF na fila. A exigência
 * aparece na hora de prescrever, onde a finalidade é visível.
 */

export type CampoReceita = 'nome' | 'telefone' | 'email' | 'data_nascimento' | 'cpf'

export interface PendenciaReceita {
  campo: CampoReceita
  rotulo: string
  motivo: string
}

export interface DadosPacienteReceita {
  nome?: string
  telefone?: string
  email?: string
  data_nascimento?: string
  cpf?: string
}

/** Só os dígitos de um texto. */
export function apenasDigitos(v?: string | null): string {
  return (v || '').replace(/\D/g, '')
}

/**
 * Valida CPF pelos dois dígitos verificadores.
 * Campo preenchido não é suficiente: CPF errado faz a plataforma recusar
 * na hora de assinar, que é o pior momento possível.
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

/** A plataforma exige nome E sobrenome: "Maria" sozinho é recusado. */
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

/** E-mail com formato mínimo aceitável. */
export function emailOk(email?: string | null): boolean {
  const v = (email || '').trim()
  if (!v) return false
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)
}

/**
 * Lista TUDO o que falta para emitir a receita digital.
 * Devolve lista vazia quando o paciente está pronto.
 */
export function pendenciasParaReceita(p: DadosPacienteReceita): PendenciaReceita[] {
  const pend: PendenciaReceita[] = []

  if (!(p.nome || '').trim()) {
    pend.push({ campo: 'nome', rotulo: 'Nome', motivo: 'O nome do paciente está vazio.' })
  } else if (!nomeCompletoOk(p.nome)) {
    pend.push({
      campo: 'nome',
      rotulo: 'Nome completo',
      motivo: 'A plataforma exige nome e sobrenome. Complete o sobrenome.',
    })
  }

  const tel = apenasDigitos(p.telefone)
  if (tel.length < 10) {
    pend.push({
      campo: 'telefone',
      rotulo: 'Telefone',
      motivo: 'Informe o telefone com DDD — é por ele que o paciente recebe a receita.',
    })
  }

  if (!emailOk(p.email)) {
    pend.push({
      campo: 'email',
      rotulo: 'E-mail',
      motivo: 'A plataforma exige e-mail. Se o paciente não tiver, use o da clínica como reserva.',
    })
  }

  if (!dataNascimentoOk(p.data_nascimento)) {
    pend.push({
      campo: 'data_nascimento',
      rotulo: 'Data de nascimento',
      motivo: 'Exigida pela norma (RDC 1.000) desde fevereiro de 2026.',
    })
  }

  if (!p.cpf || apenasDigitos(p.cpf).length === 0) {
    pend.push({
      campo: 'cpf',
      rotulo: 'CPF',
      motivo: 'Exigido pela norma (RDC 1.000) para emitir receita digital.',
    })
  } else if (!cpfValido(p.cpf)) {
    pend.push({
      campo: 'cpf',
      rotulo: 'CPF',
      motivo: 'O CPF digitado não é válido. Confira os números.',
    })
  }

  return pend
}

/** Atalho: o paciente está pronto para prescrever? */
export function pacienteProntoParaReceita(p: DadosPacienteReceita): boolean {
  return pendenciasParaReceita(p).length === 0
}
