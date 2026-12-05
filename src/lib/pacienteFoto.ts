import pb from '@/lib/pocketbase/client'

/**
 * Token de acesso a arquivos protegidos do PocketBase.
 *
 * Desde a migração 0058, pacientes.foto e anexos.arquivo são arquivos
 * PROTEGIDOS: só são servidos com um token de arquivo gerado a partir da
 * sessão autenticada (validade curta, ~2 minutos no servidor). Sem login,
 * o mesmo link é recusado.
 *
 * O token é pedido sob demanda e reutilizado por 90 s; expirado, o próximo
 * pedido busca um novo. Enquanto o token vale, o PocketBase atende a URL
 * gerada com ele mesmo depois de os 2 minutos originais passarem.
 */
let tokenCache: { token: string; expiraEm: number } | null = null

export async function tokenArquivo(): Promise<string> {
  if (!pb.authStore.isValid) return ''
  const agora = Date.now()
  if (tokenCache && tokenCache.expiraEm > agora) return tokenCache.token
  try {
    const token = await pb.files.getToken()
    // Validade real é do servidor (~2 min); guardamos 90 s de folga.
    tokenCache = { token, expiraEm: agora + 90_000 }
    return token
  } catch {
    return ''
  }
}

export function invalidarTokenArquivo(): void {
  tokenCache = null
}

/**
 * Monta a URL de um arquivo protegido, assíncrona porque o token vem do
 * servidor. Retorna '' quando não há arquivo ou não há sessão.
 */
export async function urlArquivoProtegido(
  registro: { id: string; collectionId?: string; collectionName?: string },
  nomeArquivo?: string,
  thumb?: string,
): Promise<string> {
  if (!registro?.id || !nomeArquivo) return ''
  const token = await tokenArquivo()
  if (!token) return ''
  return pb.files.getURL(
    {
      id: registro.id,
      collectionId: registro.collectionId,
      collectionName: registro.collectionName,
    },
    nomeArquivo,
    thumb ? { token, thumb } : { token },
  )
}
