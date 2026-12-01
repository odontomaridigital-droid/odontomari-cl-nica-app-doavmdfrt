import { pb } from '@/lib/pocketbase/client'
import { registrarLog } from '@/services/logsAuditoria'

/**
 * correcoesIA — cadastro de correções da clínica para a IA de ditado.
 * Cada par diz: quando eu falo / a IA escreve X, entenda Y de agora em diante.
 * As correções ativas são injetadas nas instruções que a IA recebe a cada
 * ditado (ver pocketbase/hooks/prontuario_estruturar.js).
 */

export interface CorrecaoIA {
  id: string
  texto_dito: string
  entendimento_correto: string
  ativo: boolean
  created?: string
  updated?: string
  expand?: { autor?: { name?: string; email?: string } }
}

const colecao = 'correcoes_ia'
const LIMITE_ATIVAS = 50

/** Lista todas as correções (mais recentes primeiro), com o autor expandido. */
export async function listarCorrecoes(): Promise<CorrecaoIA[]> {
  const r = await pb.collection(colecao).getList(1, 200, {
    sort: '-created',
    expand: 'autor',
  })
  return r.items as unknown as CorrecaoIA[]
}

/** Correções ativas para injetar no prompt da IA (as 50 mais recentes). */
export async function correcoesAtivas(): Promise<CorrecaoIA[]> {
  const r = await pb.collection(colecao).getList(1, LIMITE_ATIVAS, {
    filter: 'ativo = true',
    sort: '-created',
  })
  return r.items as unknown as CorrecaoIA[]
}

export async function criarCorrecao(
  texto_dito: string,
  entendimento_correto: string,
  autorId?: string,
): Promise<CorrecaoIA> {
  const rec = await pb.collection(colecao).create({
    texto_dito: texto_dito.trim(),
    entendimento_correto: entendimento_correto.trim(),
    ativo: true,
    autor: autorId || undefined,
  })
  await registrarLog(
    'criou',
    'configuracao',
    `Correção da IA: quando ouvir "${texto_dito.trim()}", entender "${entendimento_correto.trim()}"`,
    rec.id,
  )
  return rec as unknown as CorrecaoIA
}

export async function atualizarCorrecao(
  id: string,
  dados: { texto_dido: string; entendimento_correto: string; ativo: boolean },
): Promise<CorrecaoIA> {
  const rec = await pb.collection(colecao).update(id, {
    texto_dido: dados.texto_dido.trim(),
    entendimento_correto: dados.entendimento_correto.trim(),
    ativo: dados.ativo,
  })
  await registrarLog(
    'editou',
    'configuracao',
    `Correção da IA atualizada: "${dados.texto_dido.trim()}" → "${dados.entendimento_correto.trim()}"${
      dados.ativo ? '' : ' (desativada)'
    }`,
    id,
  )
  return rec as unknown as CorrecaoIA
}

/** Liga/desliga a correção sem apagá-la (histórico preservado). */
export async function alternarCorrecao(id: string, ativo: boolean): Promise<void> {
  const rec = await pb.collection(colecao).update(id, { ativo })
  await registrarLog(
    ativo ? 'editou' : 'desativou',
    'configuracao',
    `Correção da IA ${ativo ? 'reativada' : 'desativada'} (${rec?.texto_dido || id})`,
    id,
  )
}

export async function excluirCorrecao(id: string, resumo: string): Promise<void> {
  await pb.collection(colecao).delete(id)
  await registrarLog('excluiu', 'configuracao', `Correção da IA excluída (${resumo})`, id)
}

export const LIMITE_CORRECOES_PROMPT = LIMITE_ATIVAS
