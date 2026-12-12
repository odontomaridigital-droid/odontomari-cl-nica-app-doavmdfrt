/**
 * Persistência do "já vi o passo a passo desta tela" POR USUÁRIO.
 *
 * Antes o TourGuiado guardava a marca só no localStorage do navegador:
 * em máquina compartilhada o estado era do DISPOSITIVO e não da pessoa, e em
 * navegador sem localStorage o tour voltava a toda abertura da tela.
 *
 * Agora a marca vive num registro PocketBase por usuário + tela (coleção
 * `preferencias_tour`, migração 0100), com o localStorage como CACHE de
 * primeira leitura:
 *
 *  - leitura no mount: cache local dizendo "visto" = não abre (resposta
 *    instantânea, sem esperar rede e sem reabrir em quem já viu aqui);
 *  - marcar como visto: grava no SERVIDOR (fonte da verdade, sobrevive a
 *    troca de navegador/máquina) e também no cache local.
 *
 * Perfil `leitura` também lê/escreve: as regras da coleção (migração 0100)
 * limitam cada usuário aos próprios registros, sem exceção de papel.
 *
 * Todas as funções são tolerantes a falha: se o servidor estiver fora, o
 * comportamento cai para o que era antes (cache local / tour reabre) sem
 * quebrar a tela.
 *
 * AINDA AQUI: o interruptor "Tours de ajuda" (Configurações, por usuário,
 * padrão LIGADO). Vive na MESMA coleção, sem migração: o registro de tela
 * `__tours_desligadas` significa que aquele usuário DESLIGOU os tours —
 * ausência do registro = ligado (o padrão). Reaproveita as regras de acesso
 * (cada usuário só toca nos próprios registros) e o índice único
 * (usuario + tela) sem campo novo. `visto_em` é obrigatório na coleção, então
 * o registro da preferência também o preenche — é só a data do toque.
 */
import pb from '@/lib/pocketbase/client'

/** Cache local por usuário + tela: `odontomari_tour_<usuario>_<tela>_v1`. */
function chaveCache(usuarioId: string, tela: string): string {
  return `odontomari_tour_${usuarioId}_${tela}_v1`
}

function lerCache(usuarioId: string, tela: string): boolean {
  try {
    return localStorage.getItem(chaveCache(usuarioId, tela)) === '1'
  } catch {
    return false
  }
}

function gravarCache(usuarioId: string, tela: string): void {
  try {
    localStorage.setItem(chaveCache(usuarioId, tela), '1')
  } catch {
    /* sem persistência local: o servidor cobre a marca */
  }
}

/** Cache do interruptor: `odontomari_tours_cfg_<usuario>_v1` = '1' | '0'. */
function chaveCacheConfig(usuarioId: string): string {
  return `odontomari_tours_cfg_${usuarioId}_v1`
}

function lerCacheConfig(usuarioId: string): boolean | null {
  try {
    const bruto = localStorage.getItem(chaveCacheConfig(usuarioId))
    if (bruto === null) return null
    return bruto === '1'
  } catch {
    return null
  }
}

function gravarCacheConfig(usuarioId: string, habilitado: boolean): void {
  try {
    localStorage.setItem(chaveCacheConfig(usuarioId), habilitado ? '1' : '0')
  } catch {
    /* sem persistência local: o servidor cobre a preferência */
  }
}

/** Tela "especial" na coleção que marca o usuário com tours DESLIGADOS. */
const TELA_TOURS_DESLIGADAS = '__tours_desligadas'

/**
 * A tela cuja tour é `tela` já foi vista por este usuário?
 * Consulta o servidor (coleção preferencias_tour); o cache local responde
 * antes quando diz "visto", para não reabrir o tour em quem já o fechou aqui
 * nem esperar a rede nessa verificação.
 */
export async function tourJaVista(usuarioId: string, tela: string): Promise<boolean> {
  if (lerCache(usuarioId, tela)) return true
  try {
    const encontrados = await pb.collection('preferencias_tour').getList(1, 1, {
      filter: `usuario = "${usuarioId}" && tela = "${tela}"`,
    })
    return encontrados.totalItems > 0
  } catch {
    // Servidor fora / coleção indisponível: cai para o que o cache sabe.
    return false
  }
}

/**
 * Marca a tour de `tela` como vista por este usuário: cria (ou atualiza) o
 * registro no servidor e espelha no cache local.
 */
export async function marcarTourVista(usuarioId: string, tela: string): Promise<void> {
  gravarCache(usuarioId, tela)
  try {
    const encontrados = await pb.collection('preferencias_tour').getList(1, 1, {
      filter: `usuario = "${usuarioId}" && tela = "${tela}"`,
    })
    if (encontrados.items.length > 0) {
      await pb.collection('preferencias_tour').update(encontrados.items[0].id, {
        visto_em: new Date().toISOString(),
      })
      return
    }
    await pb.collection('preferencias_tour').create({
      usuario: usuarioId,
      tela,
      visto_em: new Date().toISOString(),
    })
  } catch (erro) {
    // Sem rede: o cache local segurou a marca nesta sessão; na próxima
    // conexão a tela reabrirá o tour uma última vez e grava no servidor.
    console.warn('Não foi possível gravar a marca de tour vista:', erro)
  }
}

/**
 * O interruptor "Tours de ajuda" está LIGADO para este usuário?
 * Padrão LIGADO: sem registro `__tours_desligadas` (e sem cache), abre.
 * O cache local responde antes do servidor quando já sabe a resposta.
 */
export async function toursHabilitadas(usuarioId: string): Promise<boolean> {
  const cache = lerCacheConfig(usuarioId)
  if (cache !== null) return cache
  try {
    const encontrados = await pb.collection('preferencias_tour').getList(1, 1, {
      filter: `usuario = "${usuarioId}" && tela = "${TELA_TOURS_DESLIGADAS}"`,
    })
    const habilitado = encontrados.totalItems === 0
    gravarCacheConfig(usuarioId, habilitado)
    return habilitado
  } catch {
    // Servidor fora: fica no comportamento de sempre (ligado).
    return true
  }
}

/**
 * Grava o interruptor "Tours de ajuda" POR USUÁRIO: desligado cria/renova o
 * registro `__tours_desligadas`; ligado apaga o(s) registro(s) desse tipo.
 * Rejeita (throw) quando o servidor recusa — quem chama avisa na tela.
 */
export async function definirToursHabilitadas(
  usuarioId: string,
  habilitado: boolean,
): Promise<void> {
  // O cache local só é gravado DEPOIS de o servidor aceitar: se a gravação
  // falhar (rede fora, regra recusando), o cache não fica com um valor que o
  // servidor nunca confirmou — quem chama reverte o estado na tela e o
  // TourGuiado continua lendo a verdade do servidor.
  const filtro = `usuario = "${usuarioId}" && tela = "${TELA_TOURS_DESLIGADAS}"`
  if (habilitado) {
    const encontrados = await pb.collection('preferencias_tour').getFullList({
      filter: filtro,
    })
    for (const registro of encontrados) {
      await pb.collection('preferencias_tour').delete(registro.id)
    }
  } else {
    const encontrados = await pb.collection('preferencias_tour').getList(1, 1, { filter: filtro })
    if (encontrados.items.length > 0) {
      await pb.collection('preferencias_tour').update(encontrados.items[0].id, {
        visto_em: new Date().toISOString(),
      })
    } else {
      await pb.collection('preferencias_tour').create({
        usuario: usuarioId,
        tela: TELA_TOURS_DESLIGADAS,
        visto_em: new Date().toISOString(),
      })
    }
  }
  gravarCacheConfig(usuarioId, habilitado)
}
