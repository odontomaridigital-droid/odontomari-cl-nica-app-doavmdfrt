import pb from '@/lib/pocketbase/client'

/**
 * Serviço frontend do Passo 3 da integração Memed.
 *
 * O navegador NUNCA fala com a Memed nem vê as chaves: ele chama as rotas do
 * servidor (pocketbase/hooks/memed_prescritor.js), que é quem lê
 * MEMED_API_KEY/MEMED_SECRET_KEY das variáveis do painel e conversa com a API.
 *
 * Estados da integração (coleção memed_prescritor, migração 0096):
 *  - sem registro      → nao_cadastrado
 *  - chaves ausentes   → aguardando_chaves
 *  - erro na API       → erro (com ultimo_erro)
 *  - cadastro aceito   → cadastrado
 */

export interface MemedEstado {
  ok: boolean
  /** homologacao | producao — de configuracoes.memed_ambiente (migração 0097). */
  ambiente: 'homologacao' | 'producao'
  /** O par de chaves MEMED_API_KEY/MEMED_SECRET_KEY está no servidor? */
  chavesConfiguradas: boolean
  /** Identidade da dentista logada na plataforma (users.memed_external_id). */
  external_id: string
  cadastro: {
    status_cadastro: string
    memed_prescritor_id: string
    ultimo_erro: string
    verificado_em: string
    external_id: string
  } | null
  /** O que falta no perfil para a Memed aceitar o cadastro (calculado no servidor). */
  faltando: Array<{ campo: string; rotulo: string; motivo: string }>
}

export interface FaltaPrescritorItem {
  campo: string
  rotulo: string
  motivo: string
}

export const memedPrescritorService = {
  /** Estado da integração para a dentista logada (GET estado). */
  async estado(): Promise<MemedEstado> {
    return await pb.send<MemedEstado>('/backend/v1/memed/prescritor/estado', { method: 'GET' })
  },

  /**
   * Cadastra (ou confirma) a dentista logada como prescritor na Memed.
   * Em homologação SEM chaves o servidor recusa com mensagem clara — a tela
   * mostra o que falta, não uma exceção crua.
   */
  async cadastrar(): Promise<{ ok: boolean; status: string; jaExistia: boolean }> {
    const resposta: any = await pb.send('/backend/v1/memed/prescritor/cadastrar', {
      method: 'POST',
    })
    if (!resposta?.ok) {
      throw new Error(resposta?.message || 'Não foi possível cadastrar na plataforma.')
    }
    return resposta
  },

  /**
   * Token de acesso do prescritor, buscado NO MOMENTO do uso (a doc diz que o
   * token não é estático). Não é gravado em banco — o Passo 4 usa para o
   * data-token do script de prescrição.
   */
  async token(): Promise<string> {
    const resposta: any = await pb.send('/backend/v1/memed/prescritor/token', { method: 'POST' })
    if (!resposta?.ok || !resposta?.token) {
      throw new Error(resposta?.message || 'Não foi possível obter o token.')
    }
    return String(resposta.token)
  },
}
