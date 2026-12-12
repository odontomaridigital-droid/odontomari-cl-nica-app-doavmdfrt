import { useEffect, useState, type FormEvent } from 'react'
import pb from '@/lib/pocketbase/client'
import type { Paciente } from '@/types'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AlertCircle, Check, Loader2 } from 'lucide-react'
import {
  camposObrigatoriosDoPaciente,
  cpfValido,
  emailOk,
  formatarCpf,
  nomeCompletoOk,
  resumoFaltando,
  telefoneParaPlataforma,
  type CampoObrigatorioPaciente,
} from '@/lib/receitaDigital'

/**
 * Completa, na hora de prescrever, o que a receita exige e o cadastro do
 * paciente não tem — a REGRA DO DONO de 09/12/2026: "verifica os campos
 * obrigatórios e solicita antes de prosseguir".
 *
 * O que aparece aqui é SÓ o que falta: quem já tem nome completo, CPF,
 * nascimento e telefone não vê esta tela. Grava no cadastro do paciente, então
 * a próxima receita não pede de novo.
 *
 * E-mail não está na lista de propósito: é exigência da plataforma de
 * prescrição (Etapa 1, Memed), não da receita simples, e pedir e-mail no balcão
 * atrapalha — decisão do dono de 23/11/2026.
 */
interface Props {
  open: boolean
  paciente: Paciente | null
  onOpenChange: (open: boolean) => void
  /** Chamado depois de gravar: segue com a prescrição */
  onPronto: (pacienteAtualizado: Paciente) => void
}

const HOJE = new Date().toISOString().split('T')[0]

export function DadosReceitaDialog({ open, paciente, onOpenChange, onPronto }: Props) {
  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [nascimento, setNascimento] = useState('')
  const [cpf, setCpf] = useState('')
  const [email, setEmail] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!open || !paciente) return
    setNome(paciente.nome || '')
    setTelefone(paciente.telefone || '')
    setNascimento(
      paciente.data_nascimento ? paciente.data_nascimento.split(' ')[0].split('T')[0] : '',
    )
    setCpf(paciente.cpf ? formatarCpf(paciente.cpf) : '')
    setEmail(paciente.email || '')
    setErro('')
  }, [open, paciente])

  if (!paciente) return null

  // Só os campos que faltam são pedidos (e só eles viram obrigatórios aqui).
  const pendentes = camposObrigatoriosDoPaciente({
    nome: paciente.nome,
    telefone: paciente.telefone,
    data_nascimento: paciente.data_nascimento,
    cpf: paciente.cpf,
    email: paciente.email,
  })
  const camposFaltando = new Set<CampoObrigatorioPaciente>(pendentes.map((p) => p.campo))
  const precisa = (c: CampoObrigatorioPaciente) => camposFaltando.has(c)

  /** Motivo vindo da regra (nome vazio x sem sobrenome, CPF vazio x inválido). */
  const motivoDe = (c: CampoObrigatorioPaciente): string =>
    pendentes.find((p) => p.campo === c)?.motivo || ''

  const erroDoCampo = (c: CampoObrigatorioPaciente): string => {
    if (!precisa(c)) return ''
    if (c === 'nome' && !nomeCompletoOk(nome)) return 'Informe nome e sobrenome'
    if (c === 'telefone' && !telefoneParaPlataforma(telefone)) return 'Informe DDD + número'
    if (c === 'data_nascimento' && !nascimento) return 'Informe a data'
    if (c === 'cpf' && !cpfValido(cpf)) return 'CPF inválido — confira os números'
    if (c === 'email' && !emailOk(email)) return 'Informe um e-mail válido'
    return ''
  }

  const podeSalvar = pendentes.every((p) => !erroDoCampo(p.campo))

  async function salvar(e: FormEvent) {
    e.preventDefault()
    if (!paciente || !podeSalvar || salvando) return
    setSalvando(true)
    setErro('')

    try {
      const payload: Record<string, unknown> = {}
      if (precisa('nome')) payload.nome = nome.trim()
      if (precisa('telefone')) payload.telefone = telefone.trim()
      if (precisa('data_nascimento')) {
        payload.data_nascimento = `${nascimento} 00:00:00.000Z`
      }
      if (precisa('cpf')) payload.cpf = formatarCpf(cpf)
      if (precisa('email')) payload.email = email.trim()

      if (Object.keys(payload).length === 0) {
        onPronto(paciente)
        onOpenChange(false)
        return
      }

      const atualizado = await pb.collection<Paciente>('pacientes').update(paciente.id, payload)

      onPronto(atualizado)
      onOpenChange(false)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Não foi possível salvar'
      setErro(msg)
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* 393 px: margem lateral, altura limitada e rolagem no corpo do formulário.
          O rodapé com os botões fica fixo, para "Salvar e prescrever" nunca
          sair da tela em celular pequeno. */}
      <DialogContent className="w-[calc(100vw-1rem)] max-w-md p-4 sm:p-6 max-h-[92dvh] overflow-hidden flex flex-col">
        <DialogHeader className="text-left">
          <DialogTitle className="text-base sm:text-lg pr-6">
            Completar dados para a receita
          </DialogTitle>
          <DialogDescription className="text-xs">
            <span className="break-words">{paciente.nome}</span> ·{' '}
            {resumoFaltando(pendentes.length)} para emitir a receita. Completa aqui e já vale para
            as próximas.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={salvar} className="flex flex-col min-h-0 flex-1">
          <div className="space-y-3 overflow-y-auto pr-1 min-h-0">
            <div className="rounded-md border border-amber-200 bg-amber-50/70 p-2.5 text-xs text-amber-900">
              <div className="flex gap-1.5">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>
                  A receita precisa identificar o paciente. Não pedimos no cadastro para não atrasar
                  a recepção — pegamos agora, só o que falta.
                </span>
              </div>
            </div>

            {precisa('nome') && (
              <div className="space-y-1">
                <Label htmlFor="dr-nome" className="text-xs">
                  Nome completo *
                </Label>
                <Input
                  id="dr-nome"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Nome e sobrenome"
                  autoFocus
                  className="text-sm"
                />
                <p className="text-[11px] text-muted-foreground">{motivoDe('nome')}</p>
              </div>
            )}

            {precisa('cpf') && (
              <div className="space-y-1">
                <Label htmlFor="dr-cpf" className="text-xs">
                  CPF *
                </Label>
                <Input
                  id="dr-cpf"
                  required
                  value={cpf}
                  onChange={(e) => setCpf(formatarCpf(e.target.value))}
                  placeholder="000.000.000-00"
                  inputMode="numeric"
                  maxLength={14}
                  className="text-sm"
                />
                {cpf.replace(/\D/g, '').length === 11 && !cpfValido(cpf) && (
                  <p className="text-[11px] text-rose-600">CPF inválido — confira os números.</p>
                )}
                {cpfValido(cpf) && (
                  <p className="flex items-center gap-1 text-[11px] text-emerald-700">
                    <Check className="h-3 w-3" /> CPF válido
                  </p>
                )}
                {cpf.replace(/\D/g, '').length < 11 && (
                  <p className="text-[11px] text-muted-foreground">{motivoDe('cpf')}</p>
                )}
              </div>
            )}

            {precisa('data_nascimento') && (
              <div className="space-y-1">
                <Label htmlFor="dr-nasc" className="text-xs">
                  Data de nascimento *
                </Label>
                <Input
                  id="dr-nasc"
                  type="date"
                  required
                  max={HOJE}
                  value={nascimento}
                  onChange={(e) => setNascimento(e.target.value)}
                  className="text-sm"
                />
              </div>
            )}

            {precisa('email') && (
              <div className="space-y-1">
                <Label htmlFor="dr-email" className="text-xs">
                  E-mail *
                </Label>
                <Input
                  id="dr-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="paciente@email.com"
                  className="text-sm"
                />
                <p className="text-[11px] text-muted-foreground">{motivoDe('email')}</p>
              </div>
            )}

            {precisa('telefone') && (
              <div className="space-y-1">
                <Label htmlFor="dr-tel" className="text-xs">
                  Telefone com DDD *
                </Label>
                <Input
                  id="dr-tel"
                  required
                  value={telefone}
                  onChange={(e) => setTelefone(e.target.value)}
                  placeholder="(19) 99999-8888"
                  inputMode="tel"
                  className="text-sm"
                />
                <p className="text-[11px] text-muted-foreground">{motivoDe('telefone')}</p>
              </div>
            )}

            {erro && (
              <p className="rounded-md bg-rose-50 p-2 text-xs text-rose-800 break-words">{erro}</p>
            )}
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 mt-3 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={salvando}
              className="w-full sm:w-auto"
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={!podeSalvar || salvando}
              className="w-full sm:w-auto bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
            >
              {salvando && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Salvar e prescrever
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default DadosReceitaDialog
