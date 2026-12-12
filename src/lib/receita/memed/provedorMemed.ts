/**
 * Implementação da camada genérica (provedor.ts) para a MEMED.
 *
 * Nesta rodada (Passo 2) ela só RESponde o que dá para responder sem chamar a
 * API: o nome, o ambiente configurado (migração 0097) e o vínculo de
 * integração salvo na coleção `memed_prescritor` (migração 0096). A chamada de
 * rede à Memed é o Passo 3 — quando existir, entra aqui dentro, atrás desta
 * mesma interface.
 *
 * REGRA DA USUÁRIA: nada de dado real fixo em código. Tudo o que é lido aqui
 * vem do banco (usuário, configuração, coleção de integração).
 */
import type { ProvedorReceita, AmbienteProvedor, VinculoPrescritor } from '../provedor'

// Mesmo cliente do resto do app (src/lib/pocketbase/client.ts) — recriá-lo
// quebraria a sessão compartilhada (authStore), então reutilizamos a instância.
import pb from '@/lib/pocketbase/client'

const COLECAO = 'memed_prescritor'

/** Lê a chave `memed_ambiente` gravada em `configuracoes` (migração 0097). */
async function ambiente(): Promise<AmbienteProvedor> {
  try {
    const registro = await pb
      .collection('configuracoes')
      .getFirstListItem(`chave = 'memed_ambiente'`)
    const valor = String((registro as unknown as { valor?: string })?.valor || '').trim()
    if (valor === 'producao' || valor === 'homologacao') return valor
    return ''
  } catch {
    return ''
  }
}

/**
 * Vínculo da dentista logada com a Memed. Um registro por profissional
 * (índice UNIQUE da 0096). Sem registro → null (ela ainda não tem cadastro).
 */
async function vinculoDoProfissional(profissionalId: string): Promise<VinculoPrescritor | null> {
  const id = (profissionalId || '').trim()
  if (!id) return null
  try {
    const registro = await pb.collection(COLECAO).getFirstListItem(`profissional = "${id}"`)
    const r = registro as unknown as Record<string, string>
    return {
      id: registro.id,
      profissional: r.profissional,
      instalacao_id: r.instalacao_id || '',
      id_no_provedor: r.memed_prescritor_id || '',
      external_id: r.memed_external_id || '',
      status_cadastro: r.status_cadastro || '',
      ultimo_erro: r.ultimo_erro || '',
      verificado_em: r.verificado_em || '',
    }
  } catch {
    return null
  }
}

export const provedorMemed: ProvedorReceita = {
  id: 'memed',
  nome: 'Memed',
  ambiente,
  vinculoDoProfissional,
}
