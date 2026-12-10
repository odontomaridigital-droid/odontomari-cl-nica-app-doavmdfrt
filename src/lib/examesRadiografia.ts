/**
 * Tipos e regras de validação do Pedido de Exame Radiográfico (rodada 1 —
 * só o modelo e as regras; as telas, o PDF do pedido e o link público vêm
 * nas rodadas 2 e 3).
 *
 * O "tipo" do exame mora DENTRO de cada item da lista `exames` — um pedido
 * pode ter panorâmica + periapical + tomografia juntas, por isso não existe
 * campo `categoria` no pedido (coleção pedidos_exame, migração 0090).
 */

/** Tipos de exame aceitos na lista `exames` de um pedido */
export type TipoExame =
  | 'panoramica'
  | 'periapical'
  | 'interproximal'
  | 'oclusal'
  | 'lateral_cranio'
  | 'atm'
  | 'tomografia'

export const TIPOS_EXAME: Record<TipoExame, string> = {
  panoramica: 'Panorâmica',
  periapical: 'Periapical',
  interproximal: 'Interproximal',
  oclusal: 'Oclusal',
  lateral_cranio: 'Lateral de crânio (teleradiografia)',
  atm: 'ATM',
  tomografia: 'Tomografia (TC Cone Beam)',
}

/** Um exame dentro da lista do pedido — formato do json `exames` */
export interface ExamePedido {
  exame: TipoExame
  /** Dentes por notação FDI (ex.: "26", "27") quando o tipo pede dentes */
  dentes: string[]
  /** Região anatômica quando o tipo pede região (ex.: "seio maxilar direito") */
  regiao: string
}

/**
 * O que cada tipo de exame pode levar na solicitação:
 *  - 'nenhum': nem dente nem região (imagem da boca inteira ou de todo o crânio)
 *  - 'dentes': exige dentes (periapical, interproximal)
 *  - 'regiao': exige região anatômica (oclusal, ATM)
 *  - 'dentes_ou_regiao': aceita um dos dois (tomografia)
 */
export type AlcanceExame = 'nenhum' | 'dentes' | 'regiao' | 'dentes_ou_regiao'

export const ALCANCE_POR_EXAME: Record<TipoExame, AlcanceExame> = {
  panoramica: 'nenhum',
  periapical: 'dentes',
  interproximal: 'dentes',
  oclusal: 'regiao',
  lateral_cranio: 'nenhum',
  atm: 'regiao',
  tomografia: 'dentes_ou_regiao',
}

export interface ProblemaExame {
  indice: number
  mensagem: string
}

/**
 * Valida a lista de exames de um pedido contra as regras por tipo.
 * Devolve a lista de problemas (vazia = lista válida).
 */
export function validarExames(exames: unknown): ProblemaExame[] {
  if (!Array.isArray(exames) || exames.length === 0) {
    return [{ indice: -1, mensagem: 'Adicione ao menos um exame ao pedido.' }]
  }
  const problemas: ProblemaExame[] = []
  exames.forEach((bruto, indice) => {
    const item = bruto as Partial<ExamePedido> | null
    const tipo = item?.exame
    if (!tipo || !TIPOS_EXAME[tipo as TipoExame]) {
      problemas.push({ indice, mensagem: `Exame ${indice + 1}: tipo não reconhecido.` })
      return
    }
    const alcance = ALCANCE_POR_EXAME[tipo as TipoExame]
    const dentes = Array.isArray(item?.dentes) ? item.dentes.filter(Boolean) : []
    const regiao = (item?.regiao || '').trim()

    if (alcance === 'nenhum' && (dentes.length > 0 || regiao)) {
      problemas.push({
        indice,
        mensagem: `${TIPOS_EXAME[tipo as TipoExame]} não leva dente nem região.`,
      })
    }
    if (alcance === 'dentes' && dentes.length === 0) {
      problemas.push({
        indice,
        mensagem: `${TIPOS_EXAME[tipo as TipoExame]} pede ao menos um dente.`,
      })
    }
    if (alcance === 'regiao' && !regiao) {
      problemas.push({
        indice,
        mensagem: `${TIPOS_EXAME[tipo as TipoExame]} pede a região anatômica.`,
      })
    }
    if (alcance === 'dentes_ou_regiao' && dentes.length === 0 && !regiao) {
      problemas.push({
        indice,
        mensagem: `${TIPOS_EXAME[tipo as TipoExame]} pede dentes ou a região anatômica.`,
      })
    }
  })
  return problemas
}
