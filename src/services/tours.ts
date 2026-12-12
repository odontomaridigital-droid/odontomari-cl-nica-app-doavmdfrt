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
