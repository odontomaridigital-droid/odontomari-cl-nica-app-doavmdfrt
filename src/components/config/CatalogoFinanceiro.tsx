// Cadastros do Financeiro em Configurações (só admin): Áreas de Recebimento
// (nome + cor das barras do dashboard) e Categorias de Despesa.
// A exclusão é bloqueada quando o item já está em uso por lançamentos.
// Regra da clínica: NUNCA "receita" na UI — sempre "Recebimento".

import React, { useEffect, useState } from 'react'
import { useToast } from '@/hooks/use-toast'
import {
  areasReceitaService,
  categoriasDespesaService,
  receitasService,
  despesasService,
} from '@/services/financeiro'
import { AreaReceita, CategoriaDespesa } from '@/types'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Plus, Trash2, Edit2, Palette, FolderOpen, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

// Paleta de cores disponível para as áreas (mesmos nomes usados no dashboard —
// ver corAreaClasse em src/lib/financeiroRotulos.tsx).
const CORES_DISPONIVEIS: { valor: string; classe: string }[] = [
  { valor: 'vermelho', classe: 'bg-red-500' },
  { valor: 'roxo', classe: 'bg-violet-500' },
  { valor: 'azul', classe: 'bg-blue-500' },
  { valor: 'rosa', classe: 'bg-pink-500' },
  { valor: 'verde', classe: 'bg-green-500' },
  { valor: 'ciano', classe: 'bg-cyan-500' },
  { valor: 'amarelo', classe: 'bg-amber-400' },
  { valor: 'laranja', classe: 'bg-orange-500' },
  { valor: 'cinza', classe: 'bg-slate-400' },
]

const classeDaCor = (cor?: string): string =>
  CORES_DISPONIVEIS.find((c) => c.valor === cor)?.classe || 'bg-slate-400'

export const CatalogoFinanceiro: React.FC = () => {
  const { toast } = useToast()

  const [areas, setAreas] = useState<AreaReceita[]>([])
  const [categorias, setCategorias] = useState<CategoriaDespesa[]>([])
  const [carregando, setCarregando] = useState(true)

  // Áreas em uso por recebimentos / categorias em uso por despesas (ids)
  const [areaIdsEmUso, setAreaIdsEmUso] = useState<Set<string>>(new Set())
  const [categoriaIdsEmUso, setCategoriaIdsEmUso] = useState<Set<string>>(new Set())

  const [areaDialogOpen, setAreaDialogOpen] = useState(false)
  const [editingArea, setEditingArea] = useState<AreaReceita | null>(null)
  const [areaNome, setAreaNome] = useState('')
  const [areaCor, setAreaCor] = useState('vermelho')
  const [salvandoArea, setSalvandoArea] = useState(false)

  const [categoriaDialogOpen, setCategoriaDialogOpen] = useState(false)
  const [editingCategoria, setEditingCategoria] = useState<CategoriaDespesa | null>(null)
  const [categoriaNome, setCategoriaNome] = useState('')
  const [salvandoCategoria, setSalvandoCategoria] = useState(false)

  const [excluindo, setExcluindo] = useState<string | null>(null)

  const loadAll = async () => {
    setCarregando(true)
    try {
      const [areasResp, catsResp, recebimentos, despesas] = await Promise.all([
        areasReceitaService.getAll(),
        categoriasDespesaService.getAll(),
        receitasService.getAll(),
        despesasService.getAll(),
      ])
      setAreas(areasResp)
      setCategorias(catsResp)
      setAreaIdsEmUso(new Set(recebimentos.map((r) => r.area).filter(Boolean)))
      setCategoriaIdsEmUso(new Set(despesas.map((d) => d.categoria).filter(Boolean)))
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar cadastros do financeiro',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    loadAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // ---------- Áreas de Recebimento ----------
  const abrirAreaNova = () => {
    setEditingArea(null)
    setAreaNome('')
    setAreaCor('vermelho')
    setAreaDialogOpen(true)
  }

  const abrirAreaEdicao = (a: AreaReceita) => {
    setEditingArea(a)
    setAreaNome(a.nome)
    setAreaCor(a.cor || 'cinza')
    setAreaDialogOpen(true)
  }

  const salvarArea = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!areaNome.trim()) return
    setSalvandoArea(true)
    try {
      if (editingArea) {
        await areasReceitaService.update(editingArea.id, {
          nome: areaNome.trim(),
          cor: areaCor,
        })
        toast({ title: 'Área atualizada!' })
      } else {
        await areasReceitaService.create({ nome: areaNome.trim(), cor: areaCor })
        toast({ title: 'Nova área de recebimento cadastrada!' })
      }
      setAreaDialogOpen(false)
      loadAll()
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar área',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSalvandoArea(false)
    }
  }

  const excluirArea = async (a: AreaReceita) => {
    if (areaIdsEmUso.has(a.id)) {
      toast({
        title: 'Área em uso',
        description: `"${a.nome}" já tem recebimentos lançados e não pode ser excluída.`,
        variant: 'destructive',
      })
      return
    }
    if (!confirm(`Deseja realmente excluir a área de recebimento "${a.nome}"?`)) return
    setExcluindo(a.id)
    try {
      await areasReceitaService.delete(a.id, a.nome)
      toast({ title: 'Área excluída.' })
      loadAll()
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir área',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setExcluindo(null)
    }
  }

  // ---------- Categorias de Despesa ----------
  const abrirCategoriaNova = () => {
    setEditingCategoria(null)
    setCategoriaNome('')
    setCategoriaDialogOpen(true)
  }

  const abrirCategoriaEdicao = (c: CategoriaDespesa) => {
    setEditingCategoria(c)
    setCategoriaNome(c.nome)
    setCategoriaDialogOpen(true)
  }

  const salvarCategoria = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!categoriaNome.trim()) return
    setSalvandoCategoria(true)
    try {
      if (editingCategoria) {
        await categoriasDespesaService.update(editingCategoria.id, {
          nome: categoriaNome.trim(),
        })
        toast({ title: 'Categoria atualizada!' })
      } else {
        await categoriasDespesaService.create({ nome: categoriaNome.trim() })
        toast({ title: 'Nova categoria de despesa cadastrada!' })
      }
      setCategoriaDialogOpen(false)
      loadAll()
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar categoria',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSalvandoCategoria(false)
    }
  }

  const excluirCategoria = async (c: CategoriaDespesa) => {
    if (categoriaIdsEmUso.has(c.id)) {
      toast({
        title: 'Categoria em uso',
        description: `"${c.nome}" já tem despesas lançadas e não pode ser excluída.`,
        variant: 'destructive',
      })
      return
    }
    if (!confirm(`Deseja realmente excluir a categoria de despesa "${c.nome}"?`)) return
    setExcluindo(c.id)
    try {
      await categoriasDespesaService.delete(c.id, c.nome)
      toast({ title: 'Categoria excluída.' })
      loadAll()
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir categoria',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setExcluindo(null)
    }
  }

  if (carregando) {
    return (
      <div className="flex items-center justify-center py-12 text-slate-400">
        <Loader2 className="w-5 h-5 mr-2 animate-spin" />
        <span className="text-sm">Carregando cadastros do financeiro...</span>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      {/* Áreas de Recebimento */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Palette className="w-4 h-4 text-marca-vermelho" />
            Áreas de Recebimento ({areas.length})
          </CardTitle>
          <CardDescription className="text-xs">
            As áreas aparecem como barras coloridas no Dashboard financeiro (ex.: Cirurgia, Prótese,
            Endodontia)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Button
            size="sm"
            className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white text-xs h-8"
            onClick={abrirAreaNova}
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            Nova Área
          </Button>

          {areas.length === 0 && (
            <p className="text-xs text-slate-500 py-4 text-center">
              Nenhuma área cadastrada ainda.
            </p>
          )}

          {areas.map((a) => (
            <div
              key={a.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={cn('w-3.5 h-3.5 rounded-full shrink-0', classeDaCor(a.cor))}
                  aria-hidden
                />
                <span className="text-sm font-medium text-slate-800 truncate">{a.nome}</span>
                {areaIdsEmUso.has(a.id) && (
                  <span className="text-[10px] text-slate-400 shrink-0">em uso</span>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-slate-400 hover:text-slate-700"
                  aria-label={`Editar área ${a.nome}`}
                  onClick={() => abrirAreaEdicao(a)}
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-slate-400 hover:text-red-600 disabled:opacity-40"
                  aria-label={`Excluir área ${a.nome}`}
                  disabled={excluindo === a.id}
                  onClick={() => excluirArea(a)}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Categorias de Despesa */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FolderOpen className="w-4 h-4 text-marca-vermelho" />
            Categorias de Despesa ({categorias.length})
          </CardTitle>
          <CardDescription className="text-xs">
            Organizam o Contas a Pagar (ex.: Materiais, Laboratório, Aluguel)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Button
            size="sm"
            className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white text-xs h-8"
            onClick={abrirCategoriaNova}
          >
            <Plus className="w-3.5 h-3.5 mr-1" />
            Nova Categoria
          </Button>

          {categorias.length === 0 && (
            <p className="text-xs text-slate-500 py-4 text-center">
              Nenhuma categoria cadastrada ainda.
            </p>
          )}

          {categorias.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="text-sm font-medium text-slate-800 truncate">{c.nome}</span>
                {categoriaIdsEmUso.has(c.id) && (
                  <span className="text-[10px] text-slate-400 shrink-0">em uso</span>
                )}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-slate-400 hover:text-slate-700"
                  aria-label={`Editar categoria ${c.nome}`}
                  onClick={() => abrirCategoriaEdicao(c)}
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7 text-slate-400 hover:text-red-600 disabled:opacity-40"
                  aria-label={`Excluir categoria ${c.nome}`}
                  disabled={excluindo === c.id}
                  onClick={() => excluirCategoria(c)}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Diálogo de área (nome + cor) */}
      <Dialog open={areaDialogOpen} onOpenChange={setAreaDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {editingArea ? 'Editar Área de Recebimento' : 'Nova Área de Recebimento'}
            </DialogTitle>
            <DialogDescription className="text-xs">
              A cor aparece nas barras do Dashboard financeiro.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={salvarArea} className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label htmlFor="area-nome">Nome da área *</Label>
              <Input
                id="area-nome"
                value={areaNome}
                onChange={(e) => setAreaNome(e.target.value)}
                placeholder="Ex.: Cirurgia"
                autoComplete="off"
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label>Cor</Label>
              <Select value={areaCor} onValueChange={setAreaCor}>
                <SelectTrigger aria-label="Cor da área">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CORES_DISPONIVEIS.map((c) => (
                    <SelectItem key={c.valor} value={c.valor}>
                      <span className="flex items-center gap-2 capitalize">
                        <span className={cn('w-3 h-3 rounded-full', c.classe)} aria-hidden />
                        {c.valor}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter className="gap-2 pt-1">
              <Button type="button" variant="outline" onClick={() => setAreaDialogOpen(false)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
                disabled={salvandoArea}
              >
                {salvandoArea ? 'Salvando...' : 'Salvar Área'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Diálogo de categoria */}
      <Dialog open={categoriaDialogOpen} onOpenChange={setCategoriaDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {editingCategoria ? 'Editar Categoria de Despesa' : 'Nova Categoria de Despesa'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={salvarCategoria} className="space-y-3 py-1">
            <div className="space-y-1.5">
              <Label htmlFor="cat-nome">Nome da categoria *</Label>
              <Input
                id="cat-nome"
                value={categoriaNome}
                onChange={(e) => setCategoriaNome(e.target.value)}
                placeholder="Ex.: Materiais"
                autoComplete="off"
                required
              />
            </div>
            <DialogFooter className="gap-2 pt-1">
              <Button type="button" variant="outline" onClick={() => setCategoriaDialogOpen(false)}>
                Cancelar
              </Button>
              <Button
                type="submit"
                className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
                disabled={salvandoCategoria}
              >
                {salvandoCategoria ? 'Salvando...' : 'Salvar Categoria'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
