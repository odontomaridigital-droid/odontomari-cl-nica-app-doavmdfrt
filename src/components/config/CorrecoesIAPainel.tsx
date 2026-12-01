import React, { useEffect, useState } from 'react'
import { Plus, Sparkles, Pencil, Trash2, Loader2, MessageSquareQuote } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import {
  CorrecaoIA,
  LIMITE_CORRECOES_PROMPT,
  listarCorrecoes,
  criarCorrecao,
  atualizarCorrecao,
  alternarCorrecao,
  excluirCorrecao,
} from '@/services/correcoesIA'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'

/**
 * CorrecoesIA — Configurações (só admin).
 * Cadastro dos pares "o que a dentista disse → o que a IA deve entender".
 * As correções ativas são injetadas no prompt da IA a cada ditado
 * (pocketbase/hooks/correcoes_ia_prompt.js).
 */
export const CorrecoesIAPainel: React.FC = () => {
  const { user, isAdmin } = useAuth()
  const { toast } = useToast()

  const [lista, setLista] = useState<CorrecaoIA[]>([])
  const [carregando, setCarregando] = useState(true)
  const [dialogAberto, setDialogAberto] = useState(false)
  const [editando, setEditando] = useState<CorrecaoIA | null>(null)
  const [textoDito, setTextoDito] = useState('')
  const [entendimento, setEntendimento] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [excluindoId, setExcluindoId] = useState<string | null>(null)

  const carregar = async () => {
    setCarregando(true)
    try {
      setLista(await listarCorrecoes())
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar correções',
        description: err.message,
        variant: 'destructive',
      })
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const abrirNovo = () => {
    setEditando(null)
    setTextoDito('')
    setEntendimento('')
    setDialogAberto(true)
  }

  const abrirEdicao = (c: CorrecaoIA) => {
    setEditando(c)
    setTextoDito(c.texto_dito)
    setEntendimento(c.entendimento_correto)
    setDialogAberto(true)
  }

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!textoDito.trim() || !entendimento.trim()) {
      toast({
        title: 'Preencha os dois campos',
        description: 'Diga o que você falou e como a IA deve entender.',
        variant: 'destructive',
      })
      return
    }
    setSalvando(true)
    try {
      if (editando) {
        await atualizarCorrecao(editando.id, {
          texto_dito: textoDito,
          entendimento_correto: entendimento,
          ativo: editando.ativo,
        })
        toast({ title: 'Correção atualizada.' })
      } else {
        await criarCorrecao(textoDito, entendimento, user?.id)
        toast({ title: 'Correção cadastrada — vale a partir do próximo ditado.' })
      }
      setDialogAberto(false)
      await carregar()
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar correção',
        description: err.message,
        variant: 'destructive',
      })
    } finally {
      setSalvando(false)
    }
  }

  const alternar = async (c: CorrecaoIA) => {
    try {
      await alternarCorrecao(c.id, !c.ativo)
      await carregar()
    } catch (err: any) {
      toast({
        title: 'Erro ao alterar',
        description: err.message,
        variant: 'destructive',
      })
    }
  }

  const excluir = async (c: CorrecaoIA) => {
    setExcluindoId(c.id)
    try {
      await excluirCorrecao(c.id, c.texto_dito)
      toast({ title: 'Correção excluída.' })
      await carregar()
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir',
        description: err.message,
        variant: 'destructive',
      })
    } finally {
      setExcluindoId(null)
    }
  }

  const ativas = lista.filter((c) => c.ativo).length

  return (
    <Card className="border-slate-200 bg-white shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-marca-vermelho" />
          Correções da IA de Ditado
        </CardTitle>
        <CardDescription className="text-xs">
          Quando a IA entender errado o que você falou, cadastre aqui o par "o que eu disse → o que
          deveria ser entendido". A partir do próximo ditado, a IA passa a seguir essas regras.
          {ativas > 0 && (
            <>
              {' '}
              <span className="font-medium text-slate-700">
                {ativas} ativa{ativas > 1 ? 's' : ''} (limite de {LIMITE_CORRECOES_PROMPT} no
                prompt).
              </span>
            </>
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div>
          <Button
            size="sm"
            className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white text-xs h-8"
            onClick={abrirNovo}
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            Nova Correção
          </Button>
        </div>

        {carregando ? (
          <div className="space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : lista.length === 0 ? (
          <div className="border border-dashed border-slate-200 rounded-lg p-6 text-center">
            <MessageSquareQuote className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs text-slate-500">
              Nenhuma correção cadastrada. Ex.: quando eu falo "cano", entenda "canal".
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {lista.map((c) => (
              <div
                key={c.id}
                className="border border-slate-200 rounded-lg p-3 bg-white flex flex-col sm:flex-row sm:items-center gap-2"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-800 break-words">
                    <span className="font-semibold">“{c.texto_dito}”</span>
                    <span className="mx-1.5 text-slate-400">→</span>
                    <span className={c.ativo ? '' : 'text-slate-400 line-through'}>
                      “{c.entendimento_correto}”
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge
                    variant={c.ativo ? 'default' : 'outline'}
                    className="text-[10px] bg-marca-vermelho hover:bg-marca-vermelho text-white"
                  >
                    {c.ativo ? 'Ativa' : 'Inativa'}
                  </Badge>
                  <Switch
                    checked={c.ativo}
                    onCheckedChange={() => alternar(c)}
                    aria-label={c.ativo ? 'Desativar correção' : 'Ativar correção'}
                  />
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-slate-400 hover:text-slate-700"
                    onClick={() => abrirEdicao(c)}
                    aria-label="Editar correção"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-slate-400 hover:text-red-600"
                    onClick={() => excluir(c)}
                    aria-label="Excluir correção"
                  >
                    {excluindoId === c.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" />
                    )}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      {/* Dialog criar/editar */}
      <Dialog open={dialogAberto} onOpenChange={setDialogAberto}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base">
              {editando ? 'Editar Correção da IA' : 'Nova Correção da IA'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Ensina a IA a entender o seu jeito de falar. Vale a partir do próximo ditado.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={salvar} className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label htmlFor="correcao-dito" className="text-xs">
                O que eu disse (do jeito que saiu na transcrição) *
              </Label>
              <Input
                id="correcao-dito"
                value={textoDito}
                onChange={(e) => setTextoDito(e.target.value)}
                placeholder='Ex.: "cano", "laser no dente 24"'
                className="text-xs sm:text-sm"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="correcao-entendimento" className="text-xs">
                O que deveria ser entendido *
              </Label>
              <Textarea
                id="correcao-entendimento"
                value={entendimento}
                onChange={(e) => setEntendimento(e.target.value)}
                placeholder='Ex.: "canal" (tratamento endodôntico), "lasering no dente 24"'
                className="text-xs sm:text-sm min-h-[70px]"
                required
              />
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setDialogAberto(false)}
                className="text-xs"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={salvando}
                className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white text-xs"
              >
                {salvando && <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />}
                {editando ? 'Salvar' : 'Cadastrar'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
