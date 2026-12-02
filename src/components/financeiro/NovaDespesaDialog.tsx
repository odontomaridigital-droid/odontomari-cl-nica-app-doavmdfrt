import React, { useEffect, useMemo, useState } from 'react'
import { useToast } from '@/hooks/use-toast'
import { formatCurrency, formatValorInput, parseValorInput } from '@/lib/formatters'
import { hojeMais } from '@/lib/datas'
import { ROTULOS_MEIO_PAGAMENTO } from '@/lib/financeiroRotulos'
import { MEIOS_PAGAMENTO, categoriasDespesaService, despesasService } from '@/services/financeiro'
import { CategoriaDespesa, MeioPagamento } from '@/types'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { Loader2 } from 'lucide-react'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSalvo: () => void
}

export const NovaDespesaDialog: React.FC<Props> = ({ open, onOpenChange, onSalvo }) => {
  const { toast } = useToast()
  const [categorias, setCategorias] = useState<CategoriaDespesa[]>([])
  const [salvando, setSalvando] = useState(false)

  const [descricao, setDescricao] = useState('')
  const [categoria, setCategoria] = useState('')
  const [fornecedor, setFornecedor] = useState('')
  const [valor, setValor] = useState('')
  const [vencimento, setVencimento] = useState(hojeMais(0))
  const [meio, setMeio] = useState<string>('pix')
  const [numParcelas, setNumParcelas] = useState(1)
  const [recorrente, setRecorrente] = useState(false)

  const carregarCategorias = () => {
    categoriasDespesaService
      .getAll()
      .then(setCategorias)
      .catch(() => setCategorias([]))
  }

  useEffect(() => {
    if (open) {
      carregarCategorias()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const valorNumero = parseValorInput(valor)
  const parcelasValidas = numParcelas >= 1 && numParcelas <= 12

  const podeSalvar = useMemo(
    () =>
      descricao.trim().length > 0 &&
      valorNumero > 0 &&
      vencimento.length >= 10 &&
      parcelasValidas &&
      !salvando,
    [descricao, valorNumero, vencimento, parcelasValidas, salvando],
  )

  const valorParcela = numParcelas > 1 && valorNumero > 0 ? valorNumero / numParcelas : valorNumero

  const limpar = () => {
    setDescricao('')
    setCategoria('')
    setFornecedor('')
    setValor('')
    setVencimento(hojeMais(0))
    setMeio('pix')
    setNumParcelas(1)
    setRecorrente(false)
  }

  const salvar = async () => {
    if (!podeSalvar) return
    setSalvando(true)
    try {
      await despesasService.create({
        descricao: descricao.trim(),
        categoria,
        fornecedor: fornecedor.trim(),
        valor: valorNumero,
        vencimento,
        meio_pagamento: meio as MeioPagamento,
        num_parcelas: numParcelas,
        recorrente_mensal: recorrente,
      })
      toast({
        title:
          numParcelas > 1
            ? `Despesa lançada em ${numParcelas}x de ${formatCurrency(valorParcela)}`
            : 'Despesa lançada',
        description: recorrente
          ? 'Ela voltará a aparecer todo mês como lembrete de pagamento.'
          : undefined,
      })
      limpar()
      onOpenChange(false)
      onSalvo()
    } catch (e: any) {
      toast({
        title: 'Erro ao lançar despesa',
        description: e?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Lançar despesa</DialogTitle>
          <DialogDescription>
            Registre uma conta da clínica: aluguel, material, laboratório, salários etc.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="desp-desc">Descrição *</Label>
            <Input
              id="desp-desc"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex.: Material de restauração — Dental Cura"
              autoComplete="off"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="desp-categoria">Categoria</Label>
              <Select value={categoria} onValueChange={setCategoria}>
                <SelectTrigger id="desp-categoria">
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {categorias.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="desp-fornecedor">Fornecedor</Label>
              <Input
                id="desp-fornecedor"
                value={fornecedor}
                onChange={(e) => setFornecedor(e.target.value)}
                placeholder="Ex.: Dental Cura"
                autoComplete="off"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="desp-valor">Valor total (R$) *</Label>
              <Input
                id="desp-valor"
                value={valor}
                onFocus={() => valorNumero > 0 && setValor(formatValorInput(valorNumero))}
                onChange={(e) => setValor(e.target.value)}
                onBlur={() => setValor(valorNumero > 0 ? formatValorInput(valorNumero) : '')}
                inputMode="decimal"
                placeholder="0,00"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="desp-venc">Vencimento *</Label>
              <Input
                id="desp-venc"
                type="date"
                value={vencimento}
                onChange={(e) => setVencimento(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 col-span-2 sm:col-span-1">
              <Label htmlFor="desp-parcelas">Parcelas</Label>
              <Select value={String(numParcelas)} onValueChange={(v) => setNumParcelas(Number(v))}>
                <SelectTrigger id="desp-parcelas">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n}x
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="desp-meio">Meio de pagamento</Label>
            <Select value={meio} onValueChange={setMeio}>
              <SelectTrigger id="desp-meio">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MEIOS_PAGAMENTO.map((m) => (
                  <SelectItem key={m} value={m}>
                    {ROTULOS_MEIO_PAGAMENTO[m]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {numParcelas > 1 && valorNumero > 0 && (
            <p className="text-xs text-slate-500">
              {numParcelas} parcelas de <strong>{formatCurrency(valorParcela)}</strong>, com
              vencimentos mensais a partir de {vencimento}.
            </p>
          )}

          <label className="flex items-start gap-2.5 rounded-lg border p-3 cursor-pointer hover:bg-slate-50">
            <Checkbox
              checked={recorrente}
              onCheckedChange={(v) => setRecorrente(v === true)}
              className="mt-0.5"
            />
            <span className="text-sm">
              <span className="font-medium">Despesa recorrente mensal</span>
              <span className="block text-xs text-slate-500">
                Ao dar baixa, a próxima parcela do mês seguinte é lançada automaticamente.
              </span>
            </span>
          </label>
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={salvando}>
            Cancelar
          </Button>
          <Button onClick={salvar} disabled={!podeSalvar}>
            {salvando && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}
            Lançar despesa
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
