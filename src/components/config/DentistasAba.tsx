import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Stethoscope, Plus, Loader2, Power, Save } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/contexts/AuthContext'
import pb from '@/lib/pocketbase/client'
import { dentistasService, type Dentista, type DadosDentistaCadastro } from '@/services/dentistas'
import { formatarCpf } from '@/lib/receitaDigital'

/**
 * Aba "Dentistas" de Configurações — Parte 1 do multi-dentista.
 *
 * Cadastro COMPLETO e preenchível (nome, CRO, CPF, nascimento, especialidade,
 * e-mail): nada é fixo no código, os dados moram no banco por dentista.
 * Cada card tem o interruptor ATIVO/DESATIVADO. A inteligência do app inteiro
 * conta só os ATIVOS (services/dentistas.ts): com 1 ativo, nenhuma tela mostra
 * dentista; com 2+, os pontos de seleção aparecem.
 *
 * LGPD: CPF e nascimento são hidden no servidor — só o DONO do registro recebe
 * os valores. Na lista de outros dentistas eles aparecem como "—". O admin que
 * for arrumar o CPF de uma colega digita o valor no cadastro (a gravação é
 * aceita; a LEITURA do alheio é que continua restrita).
 */

type Formulario = DadosDentistaCadastro & { password: string; passwordConfirm: string }

const FORM_VAZIO: Formulario = {
  name: '',
  email: '',
  dentista_cpf: '',
  dentista_data_nascimento: '',
  dentista_cro_numero: '',
  dentista_cro_uf: '',
  dentista_cro_cidade: '',
  dentista_especialidade: '',
  dentista_ativo: true,
  password: '',
  passwordConfirm: '',
}

/** Data AAAA-MM-DD para o input a partir do que veio do banco. */
function dataParaInput(valor?: string | null): string {
  if (!valor) return ''
  return valor.split(' ')[0].split('T')[0]
}

export function DentistasAba() {
  const { toast } = useToast()
  const { user } = useAuth()
  const [carregando, setCarregando] = useState(true)
  const [dentistas, setDentistas] = useState<Dentista[]>([])
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editando, setEditando] = useState<Dentista | null>(null)
  const [form, setForm] = useState<Formulario>(FORM_VAZIO)
  const [salvando, setSalvando] = useState(false)
  /** id do dentista cujo interruptor está em voo (otimista, com retorno) */
  const [alternando, setAlternando] = useState<string | null>(null)

  const recarregar = useCallback(async () => {
    try {
      const lista = await dentistasService.getAll()
      setDentistas(lista || [])
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar dentistas',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setCarregando(false)
    }
  }, [toast])

  useEffect(() => {
    recarregar()
  }, [recarregar])

  const ativos = useMemo(() => dentistas.filter((d) => d.dentista_ativo !== false), [dentistas])

  function abrirNovo() {
    setEditando(null)
    setForm(FORM_VAZIO)
    setDialogOpen(true)
  }

  function abrirEdicao(d: Dentista) {
    setEditando(d)
    setForm({
      name: d.name || '',
      email: d.email || '',
      // `undefined` = o servidor escondeu (LGPD, não é dono): mostra "—" e NÃO
      // envia a chave ao salvar, para não apagar o dado real.
      dentista_cpf: d.dentista_cpf !== undefined ? formatarCpf(d.dentista_cpf || '') : '',
      dentista_data_nascimento:
        d.dentista_data_nascimento !== undefined ? dataParaInput(d.dentista_data_nascimento) : '',
      dentista_cro_numero: d.dentista_cro_numero || '',
      dentista_cro_uf: (d.dentista_cro_uf || '').toUpperCase(),
      dentista_cro_cidade: d.dentista_cro_cidade || '',
      dentista_especialidade: d.dentista_especialidade || '',
      dentista_ativo: d.dentista_ativo !== false,
      password: '',
      passwordConfirm: '',
    })
    setDialogOpen(true)
  }

  const set = (campo: keyof Formulario) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [campo]: e.target.value }))

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    if (salvando) return
    setSalvando(true)
    try {
      if (editando) {
        const dados: DadosDentistaCadastro = {
          name: form.name,
          dentista_cpf: form.dentista_cpf,
          dentista_data_nascimento: form.dentista_data_nascimento,
          dentista_cro_numero: form.dentista_cro_numero,
          dentista_cro_uf: form.dentista_cro_uf,
          dentista_cro_cidade: form.dentista_cro_cidade,
          dentista_especialidade: form.dentista_especialidade,
          dentista_ativo: form.dentista_ativo,
        }
        // CPF/nascimento: só envia quando o servidor os mostrou (dono) — se
        // estavam ocultos ("—"), enviar string vazia APAGARIA o dado real.
        if ((editando.dentista_cpf ?? undefined) === undefined) delete dados.dentista_cpf
        if ((editando.dentista_data_nascimento ?? undefined) === undefined)
          delete dados.dentista_data_nascimento
        await dentistasService.salvar(editando.id, dados)
        toast({ title: 'Cadastro do dentista salvo.' })
      } else {
        if (!form.email || !form.password || form.password !== form.passwordConfirm) {
          toast({
            title: 'Confira o cadastro',
            description: 'Informe o e-mail e a senha (e a confirmação igual) da nova dentista.',
            variant: 'destructive',
          })
          setSalvando(false)
          return
        }
        await dentistasService.criar({
          ...form,
          email: form.email,
          password: form.password,
          passwordConfirm: form.passwordConfirm,
        })
        toast({ title: 'Dentista cadastrada com sucesso.' })
      }
      setDialogOpen(false)
      await recarregar()
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSalvando(false)
    }
  }

  /** Interruptor ativo/desativado: otimista, volta ao anterior se o servidor recusar. */
  async function alternarAtivo(d: Dentista, ativo: boolean) {
    if (alternando) return
    setAlternando(d.id)
    const anterior = dentistas
    setDentistas((lista) => lista.map((x) => (x.id === d.id ? { ...x, dentista_ativo: ativo } : x)))
    try {
      await dentistasService.alternarAtivo(d.id, ativo)
    } catch (err: any) {
      setDentistas(anterior)
      toast({
        title: 'Não foi possível mudar o interruptor',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setAlternando(null)
    }
  }

  /** O CPF/nascimento aparecem quando o servidor os mandou (dono do registro). */
  const verCpf = (d: Dentista) =>
    d.dentista_cpf !== undefined && d.dentista_cpf ? formatarCpf(d.dentista_cpf) : '—'

  return (
    <div className="space-y-4">
      {/* ===== Cabeçalho da seção: 1 botão de ação, vermelho, ao lado do label ===== */}
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          {carregando
            ? 'Carregando dentistas…'
            : `${dentistas.length} ${dentistas.length === 1 ? 'dentista cadastrada' : 'dentistas cadastradas'} • ${ativos.length} ${ativos.length === 1 ? 'ativa' : 'ativas'}`}
        </p>
        <Button
          size="sm"
          className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white text-xs h-8"
          onClick={abrirNovo}
        >
          <Plus className="w-3.5 h-3.5 mr-1" />
          Nova Dentista
        </Button>
      </div>

      {carregando ? (
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardContent className="flex items-center gap-2 p-6 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando dentistas…
          </CardContent>
        </Card>
      ) : dentistas.length === 0 ? (
        <Card className="border-dashed border-2 border-slate-200 p-8 text-center bg-white">
          <Stethoscope className="w-8 h-8 text-slate-300 mx-auto mb-2" />
          <p className="text-xs text-slate-500">
            Nenhuma dentista cadastrada ainda. Use "Nova Dentista" para cadastrar a primeira.
          </p>
        </Card>
      ) : (
        <div className="space-y-2">
          {dentistas.map((d) => {
            const ativo = d.dentista_ativo !== false
            const ehEu = !!user && user.id === d.id
            return (
              <Card key={d.id} className="border-slate-200 bg-white shadow-sm">
                <CardContent className="p-3.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-xs font-semibold text-slate-800 break-words">
                        {d.name || d.email || '(sem nome)'}
                      </p>
                      {ativo ? (
                        <Badge
                          variant="outline"
                          className="border-emerald-300 text-emerald-700 text-[10px]"
                        >
                          Ativa
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-slate-500 text-[10px]">
                          Desativada
                        </Badge>
                      )}
                      {ehEu && (
                        <Badge variant="outline" className="text-[10px] text-slate-500">
                          você
                        </Badge>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 break-words">{d.email}</p>
                    <p className="text-[11px] text-slate-600 mt-1">
                      CRO: {(d.dentista_cro_uf || '').toUpperCase()} {d.dentista_cro_numero || '—'}{' '}
                      • CPF: {verCpf(d)} • Nascimento:{' '}
                      {d.dentista_data_nascimento !== undefined
                        ? dataParaInput(d.dentista_data_nascimento) || '—'
                        : '—'}{' '}
                      • Especialidade: {d.dentista_especialidade || '—'}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="flex items-center gap-1.5">
                      {alternando === d.id && (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />
                      )}
                      <Switch
                        checked={ativo}
                        onCheckedChange={(v) => alternarAtivo(d, v)}
                        disabled={alternando === d.id}
                        aria-label={
                          ativo ? `Desativar ${d.name || d.email}` : `Ativar ${d.name || d.email}`
                        }
                      />
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs text-slate-600 hover:bg-slate-100 h-7"
                      onClick={() => abrirEdicao(d)}
                    >
                      Editar
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {/* ===== Diálogo: cadastro completo, tudo preenchível ===== */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-marca-vermelho" />
              {editando ? 'Editar Dentista' : 'Nova Dentista'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={salvar} className="space-y-3 py-2">
            <div className="space-y-1">
              <Label htmlFor="dent-nome" className="text-xs">
                Nome completo
              </Label>
              <Input
                id="dent-nome"
                value={form.name}
                onChange={set('name')}
                className="text-xs sm:text-sm"
                autoComplete="name"
                required
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="dent-email" className="text-xs">
                E-mail
              </Label>
              <Input
                id="dent-email"
                type="email"
                value={form.email}
                onChange={set('email')}
                disabled={!!editando}
                className="text-xs sm:text-sm"
                autoComplete="email"
                required
              />
              {editando && (
                <p className="text-[11px] text-slate-400">
                  O e-mail de login não muda aqui — troque na aba Usuários.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="dent-cro-num" className="text-xs">
                  CRO — número
                </Label>
                <Input
                  id="dent-cro-num"
                  value={form.dentista_cro_numero}
                  onChange={set('dentista_cro_numero')}
                  className="text-xs sm:text-sm"
                  inputMode="numeric"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="dent-cro-uf" className="text-xs">
                  CRO — UF
                </Label>
                <Input
                  id="dent-cro-uf"
                  value={form.dentista_cro_uf}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, dentista_cro_uf: e.target.value.toUpperCase() }))
                  }
                  maxLength={2}
                  className="text-xs sm:text-sm uppercase"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="dent-cpf" className="text-xs">
                  CPF
                </Label>
                <Input
                  id="dent-cpf"
                  value={form.dentista_cpf}
                  onChange={set('dentista_cpf')}
                  className="text-xs sm:text-sm"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder={
                    editando && editando.dentista_cpf === undefined
                      ? 'Não visível (LGPD) — digite para substituir'
                      : ''
                  }
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="dent-nasc" className="text-xs">
                  Nascimento
                </Label>
                <Input
                  id="dent-nasc"
                  type="date"
                  value={form.dentista_data_nascimento}
                  onChange={set('dentista_data_nascimento')}
                  className="text-xs sm:text-sm"
                  autoComplete="off"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="dent-esp" className="text-xs">
                Especialidade
              </Label>
              <Input
                id="dent-esp"
                value={form.dentista_especialidade}
                onChange={set('dentista_especialidade')}
                className="text-xs sm:text-sm"
              />
            </div>

            {!editando && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="dent-senha" className="text-xs">
                    Senha
                  </Label>
                  <Input
                    id="dent-senha"
                    type="password"
                    value={form.password}
                    onChange={set('password')}
                    className="text-xs sm:text-sm"
                    autoComplete="new-password"
                    required
                    minLength={8}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="dent-senha2" className="text-xs">
                    Confirmar senha
                  </Label>
                  <Input
                    id="dent-senha2"
                    type="password"
                    value={form.passwordConfirm}
                    onChange={set('passwordConfirm')}
                    className="text-xs sm:text-sm"
                    autoComplete="new-password"
                    required
                    minLength={8}
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5">
              <div>
                <Label htmlFor="dent-ativo" className="text-xs font-medium">
                  Dentista ativa
                </Label>
                <p className="text-[11px] text-slate-500">
                  Só dentistas ativas contam na régua do app: com 1 ativa, nenhuma tela pede
                  dentista; com 2+, os pontos de seleção aparecem.
                </p>
              </div>
              <Switch
                id="dent-ativo"
                checked={form.dentista_ativo}
                onCheckedChange={(v) => setForm((f) => ({ ...f, dentista_ativo: v }))}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setDialogOpen(false)}
                disabled={salvando}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={salvando}
                className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
              >
                {salvando ? (
                  <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5 mr-1" />
                )}
                Salvar
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
