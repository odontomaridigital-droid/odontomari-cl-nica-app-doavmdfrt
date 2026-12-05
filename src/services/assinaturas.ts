import pb from '@/lib/pocketbase/client'
import { registrarLog } from '@/services/logsAuditoria'

/** Dados de uma assinatura capturada em tela (mig 0056). */
export interface DadosAssinatura {
  /** PNG do traço (data URL base64, fundo branco) */
  assinatura_imagem: string
  /** Data/hora em que o paciente assinou (ISO) */
  assinatura_data: string
  /** Nome do paciente como impresso no registro da assinatura */
  assinatura_paciente: string
  /** Usuário logado que registrou a assinatura */
  assinatura_por?: string
}

/** Monta o corpo da assinatura a partir do PNG e do contexto atual. */
export function montarAssinatura(imagemDataUrl: string, pacienteNome: string, usuarioId?: string) {
  return {
    assinatura_imagem: imagemDataUrl,
    assinatura_data: new Date().toISOString(),
    assinatura_paciente: pacienteNome,
    assinatura_por: usuarioId,
  }
}

/**
 * Grava a assinatura em um registro existente (planejamento, anamnese ou
 * documento emitido) e registra o evento na auditoria. Best-effort no log.
 */
export async function salvarAssinatura(
  colecao: 'orcamentos' | 'anamneses' | 'documentos_emitidos',
  registroId: string,
  assinatura: DadosAssinatura,
  descricaoAuditoria: string,
): Promise<void> {
  await pb.collection(colecao).update(registroId, assinatura)
  await registrarLog('editou', 'prontuario', descricaoAuditoria, registroId)
}

/** Formata a data/hora gravada na assinatura (dd/mm/aaaa às HH:mm). */
export function textoDataAssinatura(dataIso?: string): string {
  if (!dataIso) return ''
  const d = new Date(dataIso)
  if (Number.isNaN(d.getTime())) return ''
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${d.toLocaleDateString('pt-BR')} às ${hh}:${mm}`
}
