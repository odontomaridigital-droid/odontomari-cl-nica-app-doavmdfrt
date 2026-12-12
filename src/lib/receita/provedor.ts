/**
 * Camada GENÉRICA de provedor de receita digital.
 *
 * POR QUE EXISTE: o app Odontomari pode vir a emitir receita digital por mais
 * de uma plataforma (Memed hoje; outras amanhã). Se cada tela chamar a
 * plataforma direto, trocar de provedor vira obra espalhada por todo o
 * código. Aqui fica o CONTRATO que o app conhece — e nada mais:
 *
 *  - o resto do app importa SÓ deste arquivo (e dos tipos abaixo);
 *  - nenhum arquivo fora de src/lib/receita/memed/ importa a Memed direto;
 *  - o provedor ativo é decidido aqui, em UM ponto;
 *  - chamar a API do provedor NÃO é papel desta camada (nem desta rodada):
 *    quem falar com a plataforma é o módulo do provedor, no Passo 3, por
 *    trás destas mesmas interfaces.
 *
 * Esta rodada entrega a estrutura/contratos. Nenhum fluxo novo de emissão é
 * ligado: a receita digital continua exatamente como estava.
 */

/** Identificação do provedor de receita digital. */
export type ProvedorReceitaId = 'memed' | 'nenhum'

/** Vínculo de integração do prescritor (coleção `memed_prescritor`, mig 0096). */
export interface VinculoPrescritor {
  id: string
  profissional: string
  instalacao_id?: string
  /** Identificador do prescritor NO PROVEDOR (nunca token — token não se guarda). */
  id_no_provedor?: string
  external_id?: string
  /** Estado do cadastro junto ao provedor, em texto livre interpretado pelo módulo. */
  status_cadastro?: string
  ultimo_erro?: string
  verificado_em?: string
}

/** Ambiente de integração (migração 0097 guarda a escolha em `configuracoes`). */
export type AmbienteProvedor = 'homologacao' | 'producao' | ''

/** Como o app PERGUNTA ao provedor ativo, sem saber quem ele é. */
export interface ProvedorReceita {
  id: ProvedorReceitaId
  /** Nome para mostrar na tela (nunca marca registrada decorativa). */
  nome: string
  /** Ambiente atual, lido da configuração da clínica (0097). */
  ambiente: () => Promise<AmbienteProvedor>
  /**
   * Vínculo de integração da dentista logada, se existir registro.
   * Retorna null quando ela ainda não tem cadastro de integração.
   */
  vinculoDoProfissional: (profissionalId: string) => Promise<VinculoPrescritor | null>
}

// ÚNICO import do módulo da Memed em todo o app: está aqui dentro da camada
// genérica, que decide quem é o provedor. Nenhuma tela ou serviço importa a
// Memed diretamente.
import { provedorMemed } from './memed'

/** O provedor ativo. UM ponto de decisão — trocar de plataforma muda só aqui. */
export function provedorAtivo(): ProvedorReceita {
  return provedorMemed
}
