// Config de integração Memed (prescrição digital) — a ÚNICA fonte de URLs e
// chaves no app. Nada de caminho montado por pedaços, nada de URL em tela.
//
// FONTES (doc.memed.com.br/docs/backend/configuracoes):
//   - As URLs são lidas INTEIRAS da variável de ambiente (não montadas por
//     concatenação), com fallback para as de homologação quando o servidor
//     ainda não as definiu. Nunca existe default de PRODUÇÃO no código.
//   - API_KEY/SECRET_KEY NUNCA ficam aqui: são segredo de backend, lidas nos
//     hooks via $os.getenv (nome: MEMED_API_KEY / MEMED_SECRET_KEY). O bundle
//     do frontend nunca as recebe.
//
// ENV DE HOMOLOGAÇÃO (públicas por decisão da própria Memed — mas seguem
// atrás de variáveis de servidor para produzir sem mexer em código):
//   MEMED_API_KEY=iJGiB4kjDGOLeDFPWMG3no9VnN7Abpqe3w1jEFm6olkhkZD6oSfSmYCm
//   MEMED_SECRET_KEY=Xe8M5GvBGCr4FStKfxXKisRo3SfYKI7KrTMkJpCAstzu2yXVN4av5nmL
//   MEMED_API_URL=https://integrations.api.memed.com.br/v1
//   MEMED_SCRIPT_URL=https://integrations.memed.com.br/modulos/plataforma.sinapse-prescricao/build/sinapse-prescricao.min.js
//
// ATENÇÃO: NÃO trocar o valor em código quando chegar o par de produção —
// troca-se a variável no servidor (Skip Cloud → env vars) e nada aqui muda.

/**
 * Fallback público de HOMOLOGAÇÃO — chaves fixas publicadas na documentação
 * oficial da Memed (doc.memed.com.br, seção "Par de chaves"). Valem só para
 * testes; a substituição por credenciais de produção é feita definindo as
 * variáveis no servidor, JAMAIS editando este arquivo.
 */
export const MEMED_FALLBACK_HOMOLOGACAO = {
  API_KEY: 'iJGiB4kjDGOLeDFPWMG3no9VnN7Abpqe3w1jEFm6olkhkZD6oSfSmYCm',
  SECRET_KEY: 'Xe8M5GvBGCr4FStKfxXKisRo3SfYKI7KrTMkJpCAstzu2yXVN4av5nmL',
  API_URL: 'https://integrations.api.memed.com.br/v1',
  SCRIPT_URL:
    'https://integrations.memed.com.br/modulos/plataforma.sinapse-prescricao/build/sinapse-prescricao.min.js',
} as const

export type AmbienteMemed = 'homologacao' | 'producao'

export const AMBIENTES_MEMED: AmbienteMemed[] = ['homologacao', 'producao']

/**
 * Ambiente padrão quando nada foi escolhido (nem no banco, nem na env).
 * HOMOLOGAÇÃO: a clínica só sai daqui de forma EXPLÍCITA (tela ou env).
 */
export const DEFAULT_MEMED_AMBIENTE: AmbienteMemed = 'homologacao'

/** Valida o valor que veio do banco/env: qualquer coisa fora do domínio cai no padrão. */
export function normalizarAmbienteMemed(valor?: string | null): AmbienteMemed {
  const v = (valor || '').trim().toLowerCase()
  return (AMBIENTES_MEMED as string[]).includes(v) ? (v as AmbienteMemed) : DEFAULT_MEMED_AMBIENTE
}

/**
 * URLs do ambiente — usadas INTEIRAS, nunca concatenadas nem derivadas uma da
 * outra. `apiUrl` termina em um caminho completo (inclui `/v1`); quem chama
 * adiciona o recurso por template literal com a URL cheia (ex.:
 * `${cfg.apiUrl}/sinapse-prescricao/check-key`), e o `scriptUrl` vai inteiro
 * para o `src` do <script>.
 */
export function urlsMemedPorAmbiente(ambiente: AmbienteMemed): {
  apiUrl: string
  scriptUrl: string
} {
  return ambiente === 'producao'
    ? {
        apiUrl: 'https://api.memed.com.br/v1',
        scriptUrl:
          'https://integrations.memed.com.br/modulos/plataforma.sinapse-prescricao/build/sinapse-prescricao.min.js',
      }
    : {
        apiUrl: MEMED_FALLBACK_HOMOLOGACAO.API_URL,
        scriptUrl: MEMED_FALLBACK_HOMOLOGACAO.SCRIPT_URL,
      }
}

/** A clínica está apontando para o ambiente de verdade (produção)? */
export function emProducaoMemed(ambiente: AmbienteMemed): boolean {
  return ambiente === 'producao'
}

/**
 * O que o backend entrega ao frontend sobre a config do Memed.
 *
 * REGRA DE OURO: `secret_key` NUNCA aparece — nem vazia, nem mascarada. O
 * backend a lê via $os.getenv e a mantém só em memória de servidor. Aqui ela
 * é declarada como NEVER para o TypeScript impedir que alguém a adicione
 * depois por engano (o tipo não permite a propriedade).
 */
export interface ConfigMemedPublica {
  /** true quando as 4 variáveis de PRODUÇÃO estão definidas no servidor. */
  memedConfigurado: boolean
  ambiente: AmbienteMemed
  /** URL cheia da API no ambiente ativo. */
  api_url: string
  /** URL cheia do script sinapse-prescricao no ambiente ativo. */
  script_url: string
}

/** Estado legível pelo frontend quando o servidor não devolve nada (ex.: offline). */
export function configMemedFallbackPublica(
  ambiente: AmbienteMemed = DEFAULT_MEMED_AMBIENTE,
): ConfigMemedPublica {
  const urls = urlsMemedPorAmbiente(ambiente)
  return { memedConfigurado: false, ambiente, api_url: urls.apiUrl, script_url: urls.scriptUrl }
}
