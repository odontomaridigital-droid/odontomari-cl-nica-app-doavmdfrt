import React, { useState } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  CardFooter,
} from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Calendar, AlertCircle, Sparkles } from 'lucide-react'
import { CampoSenha } from '@/components/CampoSenha'
import pb from '@/lib/pocketbase/client'
import { OdontomariLogoCompleta, OdontomariSlogan } from '@/components/OdontomariLogo'
import { RODAPE_VERSAO } from '@/lib/versao'
import { BotaoInstalarApp } from '@/components/BotaoInstalarApp'

export const LoginPage: React.FC = () => {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [showForgot, setShowForgot] = useState(false)
  const [forgotSuccess, setForgotSuccess] = useState(false)
  const [forgotLoading, setForgotLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      await login(email, password)
    } catch (err: any) {
      console.error(err)
      setError(err.message || 'Falha ao autenticar. Verifique o e-mail e a senha informados.')
    } finally {
      setLoading(false)
    }
  }

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) {
      setError('Por favor, informe seu e-mail para recuperar a senha.')
      return
    }
    setForgotLoading(true)
    setError(null)
    try {
      await pb.collection('users').requestPasswordReset(email.trim())
      setForgotSuccess(true)
    } catch (err: any) {
      setError('Erro ao solicitar recuperação de senha. Verifique o e-mail digitado.')
    } finally {
      setForgotLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4 sm:p-6">
      <div className="w-full max-w-md space-y-6">
        <div className="flex flex-col items-center gap-3">
          <OdontomariLogoCompleta altura={110} titulo="Odontomari — Clínica Odontológica" />
          <OdontomariSlogan className="text-sm -mt-1" />
          <h1 className="sr-only">Odontomari Clínica</h1>
          <p className="text-sm text-slate-500 text-center">
            Gestão integrada de consultas, pacientes e planejamentos de tratamento
          </p>
        </div>

        <Card className="shadow-md border-slate-200">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="text-xl">
              {showForgot ? 'Recuperar Senha' : 'Acesso ao Sistema'}
            </CardTitle>
            <CardDescription>
              {showForgot
                ? 'Digite seu e-mail cadastrado para receber instruções de redefinição.'
                : 'Entre com seu e-mail e senha para acessar seu perfil.'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && (
              <Alert variant="destructive" className="py-2.5">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription className="text-xs sm:text-sm">{error}</AlertDescription>
              </Alert>
            )}

            {forgotSuccess && (
              <Alert className="bg-emerald-50 text-emerald-800 border-emerald-200 py-2.5">
                <Sparkles className="h-4 w-4 text-emerald-600" />
                <AlertDescription className="text-xs sm:text-sm">
                  E-mail de recuperação enviado! Verifique sua caixa de entrada.
                </AlertDescription>
              </Alert>
            )}

            {!showForgot ? (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="email">E-mail</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="exemplo@odontomari.com.br"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="username"
                  />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="password">Senha</Label>
                    <button
                      type="button"
                      onClick={() => {
                        setShowForgot(true)
                        setError(null)
                        setForgotSuccess(false)
                      }}
                      className="text-xs text-marca-vermelho hover:text-marca-vermelho-escuro font-medium"
                    >
                      Esqueceu a senha?
                    </button>
                  </div>
                  <CampoSenha
                    id="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
                  disabled={loading}
                >
                  {loading ? 'Entrando...' : 'Entrar no Sistema'}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="forgot-email">E-mail cadastrado</Label>
                  <Input
                    id="forgot-email"
                    type="email"
                    placeholder="seu.email@odontomari.com.br"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <Button
                  type="submit"
                  className="w-full bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
                  disabled={forgotLoading}
                >
                  {forgotLoading ? 'Enviando link...' : 'Enviar Link de Recuperação'}
                </Button>
                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgot(false)
                      setError(null)
                    }}
                    className="text-xs text-slate-500 hover:text-slate-800"
                  >
                    Voltar para o Login
                  </button>
                </div>
              </form>
            )}
          </CardContent>

          {!showForgot && (
            <CardFooter className="flex flex-col border-t border-slate-100 pt-4 bg-slate-50/70 rounded-b-lg">
              <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                Acesso restrito à equipe da clínica.
                <br />
                Esqueceu seus dados de acesso? Fale com a administração da Odontomari.
              </p>
              <p className="text-[10px] text-slate-400 text-center mt-2 select-none">
                Versão {RODAPE_VERSAO}
              </p>
            </CardFooter>
          )}
          <CardFooter className="border-t border-slate-100 pt-3 bg-slate-50/70 rounded-b-lg">
            {/* PWA: aparece só quando o navegador diz que dá para instalar
                (Android/desktop ou iOS, que mostra o mini-guia). */}
            <BotaoInstalarApp className="w-full bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white" />
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
