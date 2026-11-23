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
  cpfValido,
  emailOk,
  formatarCpf,
  nomeCompletoOk,
  pendenciasParaReceita,
  type CampoReceita,
} from '@/lib/dadosReceita'

/**
 * Completa, na hora de prescrever, o que a plataforma de prescrição exige
 * e o cadastro do paciente não tem.
 *
 * DECISÃO DO DONO (23/11/2026): a recepção não pede CPF no balcão. O dado é
 * pedido aqui, quando tem finalidade visível — emitir a receita. Só aparecem
 * os campos que FALTAM: quem já tem tudo não vê esta tela.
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
  const [email, setEmail] = useState('')
  const [nascimento, setNascimento] = useState('')
  const [cpf, setCpf] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    if (!open || !paciente) return
    setNome(paciente.nome || '')
    setTelefone(paciente.telefone || '')
    setEmail(paciente.email || '')
    setNascimento(
      paciente.data_nascimento ? paciente.data_nascimento.split(' ')[0].split('T')[0] : '',
    )
    setCpf(paciente.cpf ? formatarCpf(paciente.cpf) : '')
    setErro('')
  }, [open, paciente])

  if (!paciente) return null

  // só os campos que faltam viram obrigatórios aqui
  const pendentes = pendenciasParaReceita({
    nome: paciente.nome,
    telefone: paciente.telefone,
    email: paciente.email,
    data_nascimento: paciente.data_nascimento,
    cpf: paciente.cpf,
  })
  const camposFaltando = new Set<CampoReceita>(pendentes.map((p) => p.campo))

  const precisa = (c: CampoReceita) => camposFaltando.has(c)

  const erroDoCampo = (c: CampoReceita): string => {
    if (!precisa(c)) return ''
    if (c === 'nome' && !nomeCompletoOk(nome)) return 'Informe nome e sobrenome'
    if (c === 'telefone' && telefone.replace(/\D/g, '').length < 10) return 'Informe DDD + número'
    if (c === 'email' && !emailOk(email)) return 'E-mail inválido'
    if (c === 'data_nascimento' && !nascimento) return 'Informe a data'
    if (c === 'cpf' && !cpfValido(cpf)) return 'CPF inválido'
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
      if (precisa('email')) payload.email = email.trim()
      if (precisa('data_nascimento')) {
        payload.data_nascimento = `${nascimento} 00:00:00.000Z`
      }
      if (precisa('cpf')) payload.cpf = cpf.trim()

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
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Completar dados para a receita</DialogTitle>
          <DialogDescription>
            {paciente.nome} · faltam {pendentes.length} {pendentes.length === 1 ? 'dado' : 'dados'}{' '}
            para emitir a receita digital. Completa aqui e já vale para as próximas.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={salvar} className="space-y-3">
          <div className="rounded-md border border-amber-200 bg-amber-50/70 p-2.5 text-xs text-amber-900">
            <div className="flex gap-1.5">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>
                A norma (RDC 1.000) exige CPF e data de nascimento na receita digital. Não pedimos
                no cadastro para não atrasar a recepção — pegamos agora.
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
              />
              <p className="text-xs text-muted-foreground">A plataforma exige nome e sobrenome.</p>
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
                placeholder="(14) 99999-8888"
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
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="paciente@exemplo.com"
              />
              <p className="text-xs text-muted-foreground">
                O paciente recebe por WhatsApp; o e-mail é exigência da plataforma.
              </p>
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
              />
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
              />
              {cpf.length === 14 && !cpfValido(cpf) && (
                <p className="text-xs text-rose-600">CPF inválido — confira os números.</p>
              )}
              {cpfValido(cpf) && (
                <p className="flex items-center gap-1 text-xs text-emerald-700">
                  <Check className="h-3 w-3" /> CPF válido
                </p>
              )}
            </div>
          )}

          {erro && <p className="rounded-md bg-rose-50 p-2 text-xs text-rose-800">{erro}</p>}

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={salvando}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={!podeSalvar || salvando}>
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
