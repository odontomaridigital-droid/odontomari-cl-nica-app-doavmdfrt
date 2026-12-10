/**
 * Regras de validação dos dados que a receita exige.
 *
 * ESTE ARQUIVO AGORA É UMA PONTE. Toda a regra vive em `@/lib/receitaDigital`
 * (sem dependências, testável fora do navegador). Ele continua existindo porque
 * telas antigas importam daqui, e mover a regra sem mover os importadores
 * deixaria duas verdades — o tipo de coisa que faz um campo ser exigido numa
 * tela e não em outra.
 *
 * DECISÃO DO DONO (23/11/2026): NÃO travar CPF e nascimento no cadastro do
 * paciente. A recepção não deve perder tempo pedindo CPF na fila. A exigência
 * aparece na hora de prescrever, onde a finalidade é visível.
 *
 * DECISÃO DO DONO (09/12/2026), textual: "Quando for fazer a receita, verifica
 * os campos obrigatórios e solicita antes de prosseguir." Obrigatórios: nome
 * completo, CPF, data de nascimento e telefone.
 */

export {
  apenasDigitos,
  cpfValido,
  formatarCpf,
  telefoneParaPlataforma,
  ehCelular,
  nomeCompletoOk,
  dataNascimentoOk,
  emailOk,
  camposObrigatoriosDoPaciente,
  pacienteLiberadoParaReceita,
  resumoFaltando,
  type CampoObrigatorioPaciente as CampoReceita,
  type DadosPacienteCadastro as DadosPacienteReceita,
} from '@/lib/receitaDigital'

import { camposObrigatoriosDoPaciente, type CampoObrigatorioPaciente } from '@/lib/receitaDigital'

export interface PendenciaReceita {
  campo: CampoObrigatorioPaciente
  rotulo: string
  motivo: string
}

/**
 * Lista o que falta para emitir a receita do paciente.
 * Mantida para as telas que já a chamavam — é a MESMA regra da tela nova.
 */
export function pendenciasParaReceita(p: {
  nome?: string
  telefone?: string
  data_nascimento?: string
  cpf?: string
}): PendenciaReceita[] {
  return camposObrigatoriosDoPaciente(p)
}

/** Atalho: o paciente está pronto para prescrever? */
export function pacienteProntoParaReceita(p: {
  nome?: string
  telefone?: string
  data_nascimento?: string
  cpf?: string
}): boolean {
  return camposObrigatoriosDoPaciente(p).length === 0
}
