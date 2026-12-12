import { useEffect, useMemo, useState } from 'react'
import { dentistasService, type Dentista } from '@/services/dentistas'

export type ModoDentistas = 'unico' | 'multiplo'

export interface EstadoDentistas {
  /** Quantos dentistas com o interruptor ATIVO existem agora. */
  ativos: number
  /**
   * 'unico' = 0 ou 1 dentista ativo: o app inteiro se comporta como SEMPRE —
   * nenhuma tela mostra ou pede dentista. 'multiplo' = 2+: pontos de seleção
   * aparecem onde fizer sentido.
   */
  modo: ModoDentistas
  /** Lista dos dentistas ativos (para os seletores quando modo = 'multiplo'). */
  lista: Dentista[]
  carregando: boolean
}

/**
 * INTELIGÊNCIA DO DENTISTA ÚNICO (Parte 1 do multi-dentista).
 *
 * A régua do app inteiro: conta só dentistas com o interruptor ATIVO
 * (services/dentistas.ts). Uso em qualquer ponto onde um dentista seria
 * solicitado:
 *
 *   const { modo, lista } = useDentistas()
 *   {modo === 'multiplo' && <SeletorDentista dentistas={lista} … />}
 *
 * Com 1 ativo (o estado da clínica hoje, tudo atribuído à dentista Mari) o
 * resultado é `modo = 'unico'` e o componente acima NEM É RENDERIZADO — o
 * comportamento fica idêntico ao de hoje, sem migração nova ao desativar
 * alguém. A contagem cai para o hook do servidor se a listagem falhar.
 *
 * Recarrega quando a aba de Configurações ganha foco (janela volta a ficar
 * visível), para refletir um dentista recém-ativado/desativado.
 */
export function useDentistas(): EstadoDentistas {
  const [ativos, setAtivos] = useState(0)
  const [lista, setLista] = useState<Dentista[]>([])
  const [carregando, setCarregando] = useState(true)

  const carregar = async () => {
    try {
      const todos = await dentistasService.getAll()
      const ativosLista = (todos || []).filter((d) => d.dentista_ativo !== false)
      setLista(ativosLista)
      setAtivos(ativosLista.length)
    } catch {
      // Listagem falhou (regra da API): tenta a contagem do servidor; sem ela,
      // mantém dentista único (o comportamento de hoje) em vez de travar.
      const n = await dentistasService.contarAtivos()
      setAtivos(n)
      setLista([])
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    carregar()
    const aoVoltarFoco = () => {
      if (document.visibilityState === 'visible') carregar()
    }
    document.addEventListener('visibilitychange', aoVoltarFoco)
    return () => document.removeEventListener('visibilitychange', aoVoltarFoco)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const modo: ModoDentistas = ativos >= 2 ? 'multiplo' : 'unico'

  return useMemo(() => ({ ativos, modo, lista, carregando }), [ativos, modo, lista, carregando])
}

/**
 * O dentista ativo único (quando modo = 'unico' e há exatamente 1) — é nele
 * que tudo que já existe no app é atribuído por baixo dos panos. `null` quando
 * 0 ativos ou modo = 'multiplo' (aí a escolha é da tela/usuária).
 */
export function useDentistaUnico(): Dentista | null {
  const { modo, lista, carregando } = useDentistas()
  if (carregando) return null
  return modo === 'unico' && lista.length === 1 ? lista[0] : null
}
