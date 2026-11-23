import React, { useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { usuariosService } from '@/services/usuarios'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { CampoSenha } from '@/components/CampoSenha'
import { useToast } from '@/hooks/use-toast'
import {
  KeyRound,
  ShieldCheck,
  Shield,
  UserCheck,
  User,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react'

const ROTULO_PERFIL: Record<string, string> = {
  admin: 'Dentista / Administrador',
  recepcao: 'Recepção',
  leitura: 'Somente leitura',
}

/**
 * Minha conta.
 *
 * Existe para cumprir uma regra do dono (23/11/2026): "o usuário admin pode
 * mudar qualquer senha; os outros usuários podem mudar somente a própria".
 * Antes desta tela, quem não era admin e queria trocar a senha dependia do
 * "esqueceu a senha" por e-mail — que exige caixa de e-mail configurada e
 * acesso a ela. Aqui a pessoa troca com a senha atual, na hora.
 *
 * A tela é acessível a todo mundo que entra (menos a conta só-leitura dos bots,
 * que não tem senha própria para trocar e não vê este menu). O servidor não
 * aceita id no corpo: ele grava sempre no registro de quem está logado.
 */
export const MinhaContaPage: React.FC = () => {
  const { user, role, refreshUser } = useAuth()
  const { toast } = useToast()

  const [senhaAtual, setSenhaAtual] = useState('')
  const [novaSenha, setNovaSenha] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [sucesso, setSucesso] = useState(false)

  const limpar = () => {
    setSenhaAtual('')
    setNovaSenha('')
    setConfirmacao('')
  }

  const trocar = async (e: React.FormEvent) => {
    e.preventDefault()
    setErro(null)
    setSucesso(false)

    if (!senhaAtual) {
      setErro('Informe a sua senha atual.')
      return
    }
    if (novaSenha.length < 8) {
      setErro('A senha nova precisa ter pelo menos 8 caracteres.')
      return
    }
    if (novaSenha !== confirmacao) {
      setErro('As duas senhas novas não são iguais.')
      return
    }
    if (novaSenha === senhaAtual) {
      setErro('A senha nova precisa ser diferente da atual.')
      return
    }

    setSalvando(true)
    try {
      await usuariosService.trocarMinhaSenha(senhaAtual, novaSenha, confirmacao)
      setSucesso(true)
      limpar()
      toast({
        title: 'Senha alterada',
        description: 'Use a senha nova na próxima vez que entrar.',
      })
      await refreshUser()
    } catch (err: any) {
      const msg = String(err?.message || '')
      setErro(
        msg.toLowerCase().includes('atual')
          ? 'A senha atual está incorreta.'
          : msg || 'Não foi possível trocar a senha.',
      )
    } finally {
      setSalvando(false)
    }
  }

  const Icone = role === 'admin' ? ShieldCheck : role === 'recepcao' ? UserCheck : Shield

  return (
    <div className="space-y-6 pb-16 md:pb-8">
      <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
          <User className="w-6 h-6 text-marca-vermelho" />
          Minha conta
        </h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Seus dados de acesso e a troca da sua senha
        </p>
      </div>

      <Card className="border-slate-200 bg-white shadow-sm">
        <CardContent className="p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-full bg-marca-vermelho-claro text-marca-vermelho flex items-center justify-center shrink-0">
              <Icone className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-semibold text-slate-900">
                  {user?.name || 'Sem nome'}
                </h2>
                <Badge variant="outline" className="text-[10px] border-slate-300 text-slate-600">
                  {ROTULO_PERFIL[role || 'recepcao']}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 break-all">{user?.email}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-marca-vermelho" />
            Trocar a minha senha
          </CardTitle>
          <CardDescription className="text-xs">
            Você precisa saber a senha atual. Ninguém — nem o administrador — consegue ver a sua
            senha.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={trocar} className="space-y-3 max-w-md">
            {erro && (
              <Alert variant="destructive" className="py-2.5">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-xs">{erro}</AlertDescription>
              </Alert>
            )}

            {sucesso && (
              <Alert className="bg-emerald-50 text-emerald-800 border-emerald-200 py-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <AlertDescription className="text-xs">
                  Senha alterada. Da próxima vez, entre com a senha nova.
                </AlertDescription>
              </Alert>
            )}

            <div>
              <Label className="text-xs">Senha atual *</Label>
              <CampoSenha
                value={senhaAtual}
                onChange={(e) => setSenhaAtual(e.target.value)}
                placeholder="A senha que você usa hoje"
                autoComplete="current-password"
                className="mt-1"
              />
            </div>

            <div>
              <Label className="text-xs">Senha nova *</Label>
              <CampoSenha
                value={novaSenha}
                onChange={(e) => setNovaSenha(e.target.value)}
                placeholder="Mínimo de 8 caracteres"
                autoComplete="new-password"
                className="mt-1"
              />
            </div>

            <div>
              <Label className="text-xs">Repita a senha nova *</Label>
              <CampoSenha
                value={confirmacao}
                onChange={(e) => setConfirmacao(e.target.value)}
                placeholder="Digite de novo"
                autoComplete="new-password"
                className="mt-1"
              />
            </div>

            <Button
              type="submit"
              className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
              disabled={salvando}
            >
              {salvando ? 'Salvando...' : 'Salvar nova senha'}
            </Button>
          </form>

          <p className="text-[11px] text-slate-500 mt-4">
            Esqueceu a senha atual? Saia e use <strong>Esqueceu a senha?</strong> na tela de
            entrada, ou peça ao administrador da clínica para redefinir.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
