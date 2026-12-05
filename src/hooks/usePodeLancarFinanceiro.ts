import { useAuth } from '@/contexts/AuthContext'

/**
 * Hook da Fase 2 (migração 0060): "Pode lançar no financeiro".
 *
 * - Admin: SEMPRE pode (é regra do servidor, migração 0061).
 * - Recepção: depende da flag `pode_lancar_financeiro` do seu registro.
 * - Conta de leitura e quem não está logado: nunca.
 *
 * O servidor recusa quem não tem a flag (regras campo a campo da 0061); aqui a
 * interface só esconde os botões que só devolveriam erro. Quem não pode continua
 * VENDO tudo, em modo somente consulta.
 */
export function usePodeLancarFinanceiro(): boolean {
  const { podeLancarFinanceiro } = useAuth()
  return podeLancarFinanceiro
}

export default usePodeLancarFinanceiro
