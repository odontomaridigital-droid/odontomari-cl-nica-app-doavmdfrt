import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import pb, { ehErroDeRede, EVENTO_SESSAO_ENCERRADA } from '@/lib/pocketbase/client'
import { User } from '@/types'
import { toast } from '@/hooks/use-toast'

interface AuthContextType {
  user: User | null
  role: 'admin' | 'recepcao' | 'leitura' | null
  isAdmin: boolean
  isRecepcao: boolean
  /**
   * Papel `leitura`: conta de consulta (usada pelos bots para conferir telas).
   * A escrita já é bloqueada no servidor pelas regras de acesso; aqui a
   * interface esconde o que essa conta não pode fazer, para não oferecer
   * botão que só devolve erro.
   */
  isLeitura: boolean
  /**
   * Flag financeira (Fase 2, migração 0060): pode lançar/dar baixa no
   * financeiro. Admin tem SEMPRE (é regra do servidor, migração 0061);
   * recepção depende do campo `pode_lancar_financeiro` do seu registro;
   * a conta de leitura nunca pode. O servidor recusa quem não tem a flag —
   * aqui a interface apenas esconde os botões que só devolveriam erro.
   */
  podeLancarFinanceiro: boolean
  isLoading: boolean
  login: (email: string, password: string) => Promise<User>
  logout: () => void
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  // C6 — evita empilhar o mesmo aviso "Sem conexão" a cada requisição falha
  // enquanto a internet está fora (um aviso até a conexão voltar).
  const avisoSemConexaoAberto = useRef(false)

  const mapRecordToUser = (record: any): User => {
    return {
      id: record.id,
      email: record.email || '',
      name: record.name || record.email?.split('@')[0] || 'Usuário',
      role: (record.role as 'admin' | 'recepcao' | 'leitura') || 'recepcao',
      inativo: Boolean(record.inativo),
      pode_lancar_financeiro: Boolean(record.pode_lancar_financeiro),
      /**
       * Imagem do punho assinado (migração 0090) — o PDF da receita cola sobre
       * a linha de assinatura quando existe. `collectionName` é preciso para
       * montar a URL do arquivo do PB.
       */
      assinatura: record.assinatura || undefined,
      collectionName: record.collectionName || 'users',
      avatar: record.avatar,
      created: record.created,
      updated: record.updated,
    }
  }

  const loadInitialAuth = async () => {
    try {
      if (pb.authStore.isValid && pb.authStore.record) {
        // Refresh token if needed
        const authData = await pb.collection('users').authRefresh()
        setUser(mapRecordToUser(authData.record))
      } else {
        setUser(null)
      }
    } catch (err) {
      // C6 — sem internet ao abrir o app NÃO desloga: a sessão gravada fica.
      if (ehErroDeRede(err)) {
        setUser(pb.authStore.isValid ? mapRecordToUser(pb.authStore.record) : null)
        avisoSemConexao()
      } else {
        pb.authStore.clear()
        setUser(null)
      }
    } finally {
      setIsLoading(false)
    }
  }

  /** C6 — aviso de rede, uma única vez por quedas seguidas de conexão. */
  const avisoSemConexao = () => {
    if (avisoSemConexaoAberto.current) return
    avisoSemConexaoAberto.current = true
    toast({
      title: 'Sem conexão.',
      description: 'Tente novamente quando a internet voltar.',
      variant: 'destructive',
      duration: 6000,
      onOpenChange: (aberto) => {
        if (!aberto) avisoSemConexaoAberto.current = false
      },
    })
  }

  useEffect(() => {
    loadInitialAuth()
    const unsubscribe = pb.authStore.onChange(() => {
      if (pb.authStore.isValid && pb.authStore.record) {
        setUser(mapRecordToUser(pb.authStore.record))
      } else {
        setUser(null)
      }
    })

    // S6 — o servidor recusou a sessão (ex.: conta desativada com sessão
    // aberta): o interceptor do client PB limpou o token e disparou o aviso.
    // Mostra um toast claro e volta para a tela de login (usuário já é null).
    // O login com senha errada é 400, não 401 — nunca dispara este aviso.
    const aoSessaoEncerrada = () => {
      setUser(null)
      toast({
        title: 'Sua sessão foi encerrada.',
        description: 'Faça login novamente para continuar usando o sistema.',
        variant: 'destructive',
        duration: 8000,
      })
    }
    window.addEventListener(EVENTO_SESSAO_ENCERRADA, aoSessaoEncerrada)

    return () => {
      unsubscribe()
      window.removeEventListener(EVENTO_SESSAO_ENCERRADA, aoSessaoEncerrada)
    }
  }, [])

  const login = async (email: string, password: string): Promise<User> => {
    const authData = await pb.collection('users').authWithPassword(email.trim(), password)
    const mapped = mapRecordToUser(authData.record)
    setUser(mapped)
    return mapped
  }

  const logout = () => {
    pb.authStore.clear()
    setUser(null)
  }

  const refreshUser = async () => {
    if (pb.authStore.isValid && pb.authStore.record) {
      try {
        const record = await pb.collection('users').getOne(pb.authStore.record.id)
        setUser(mapRecordToUser(record))
      } catch (err) {
        // C6 — rede fora: mantém os dados que já estão em memória.
        if (!ehErroDeRede(err)) console.error('Error refreshing user:', err)
      }
    }
  }

  const role = user?.role || null
  const isAdmin = role === 'admin'
  const isRecepcao = role === 'recepcao'
  const isLeitura = role === 'leitura'
  // Admin tem sempre (regra do servidor). Recepção: depende da flag.
  // Leitura: nunca. Não-logado: false.
  const podeLancarFinanceiro = isAdmin || (isRecepcao && Boolean(user?.pode_lancar_financeiro))

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        isAdmin,
        isRecepcao,
        isLeitura,
        podeLancarFinanceiro,
        isLoading,
        login,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
