import React, { useMemo, useState } from 'react'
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
import { useToast } from '@/hooks/use-toast'
import { CampoComIA } from '@/components/voz/CampoComIA'
import {
  MEIOS_PAGAMENTO,
  areasReceitaService,
  receitasService,
  dividirEmParcelas,
  vencimentosParcelas,
} from '@/services/financeiro'
import { AreaReceita, MeioPagamento, ROTULO_MEIO_PAGAMENTO } from '@/types'
import { formatCurrency, formatValorInput, parseValorInput } from '@/lib/formatters'
import { formatDateBr } from '@/lib/formatters'
import { hojeMais } from '@/lib/datas'

export interface NovaReceitaDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  areas: AreaReceita[]
  pacientes: { id: string; nome: string }[]
  /** Planejamento de origem (nome interno mantido) — pré-preenche valor/descrição */
  orcamentoId?: string
  descricaoInicial?: string
  valorInicial?: number
  areaSugerida?: string
  onSalvo: () => void
}

/** Diálogo de lançamento de recebimento (avulso ou vindo de um planejamento aceito). */
export function NovaReceitaDialog({
  open,
  onOpenChange,
  areas,
  pacientes,
  orcamentoId,
  descricaoInicial,
  valorInicial,
  areaSugerida,
  onSalvo,
}: NovaReceitaDialogProps) {
  const { toast } = useToast()
  const [paciente, setPaciente] = useState('')
  const [area, setArea] = useState(areaSugerida || '')
  const [descricao, setDescricao] = useState(descricaoInicial || '')
  const [valorTexto, setValorTexto] = useState(valorInicial ? formatValorInput(valorInicial) : '')
  const [meio, setMeio] = useState<MeioPagamento>('pix')
  const [numParcelas, setNumParcelas] = useState(1)
  const [primeiroVencimento, setPrimeiroVencimento] = useState(hojeMais(0))
  const [observacoes, setObservacoes] = useState('')
  const [saving, setSaving] = useState(false)

  const valor = parseValorInput(valorTexto)
  const parcelas = useMemo(() => dividirEmParcelas(valor || 0, numParcelas), [valor, numParcelas])
  const vencimentos = useMemo(
    () => vencimentosParcelas(primeiroVencimento, numParcelas),
    [primeiroVencimento, numParcelas],
  )

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!valor || valor <= 0) {
      toast({ title: 'Informe o valor do recebimento', variant: 'destructive' })
      return
    }
    if (!descricao.trim()) {
      toast({ title: 'Informe a descrição', variant: 'destructive' })
      return
    }
    setSaving(true)
    try {
      await receitasService.createComParcelas({
        paciente,
        orcamento: orcamentoId || '',
        area,
        descricao,
        valor_total: valor,
        meio_pagamento: meio,
        num_parcelas: numParcelas,
        primeiro_vencimento: primeiroVencimento,
        observacoes,
      })
      toast({ title: 'Recebimento lançado com sucesso' })
      onSalvo()
      onOpenChange(false)
    } catch (err) {
      toast({
        title: 'Erro ao lançar recebimento',
        description: err instanceof Error ? err.message : 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o && saving) return
        onOpenChange(o)
      }}
    >
      <DialogContent className="sm:max-w-lg max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Lançar recebimento</DialogTitle>
          <DialogDescription>
            Recebimento avulso ou vindo de um planejamento aceito. As parcelas são geradas com
            vencimentos mensais.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          {orcamentoId && (
            <div className="text-xs bg-marca-vermelho-claro/60 border border-marca-vermelho/30 text-marca-vermelho-escuro rounded-lg p-2.5">
              Origem: planejamento de tratamento aceito — valor e descrição já preenchidos.
            </div>
          )}
          {!orcamentoId && (
            <div>
              <Label htmlFor="rec-paciente">Paciente</Label>
              <Select value={paciente} onValueChange={setPaciente}>
                <SelectTrigger id="rec-paciente" className="mt-1 bg-white">
                  <SelectValue placeholder="Selecione o paciente" />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  {pacientes.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <div>
            <Label htmlFor="rec-area">Área</Label>
            <Select value={area} onValueChange={setArea}>
              <SelectTrigger id="rec-area" className="mt-1 bg-white">
                <SelectValue placeholder="Selecione a área" />
              </SelectTrigger>
              <SelectContent className="max-h-64">
                {areas.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="rec-descricao">Descrição</Label>
            <Input
              id="rec-descricao"
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex.: Tratamento de canal — dente 36"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="rec-valor">Valor total (R$)</Label>
              <Input
                id="rec-valor"
                inputMode="decimal"
                value={valorTexto}
                onFocus={() => valor && setValorTexto(formatValorInput(valor))}
                onChange={(e) => setValorTexto(e.target.value)}
                onBlur={() => setValorTexto(valor ? formatValorInput(valor) : '')}
                placeholder="0,00"
                className="mt-1 text-right"
                required
              />
            </div>
            <div>
              <Label htmlFor="rec-parcelas">Parcelas</Label>
              <Select value={String(numParcelas)} onValueChange={(v) => setNumParcelas(Number(v))}>
                <SelectTrigger id="rec-parcelas" className="mt-1 bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="max-h-64">
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {n}x
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="rec-venc">1º vencimento</Label>
              <Input
                id="rec-venc"
                type="date"
                value={primeiroVencimento}
                onChange={(e) => setPrimeiroVencimento(e.target.value)}
                className="mt-1"
                required
              />
            </div>
            <div>
              <Label htmlFor="rec-meio">Meio de pagamento</Label>
              <Select value={meio} onValueChange={(v) => setMeio(v as MeioPagamento)}>
                <SelectTrigger id="rec-meio" className="mt-1 bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MEIOS_PAGAMENTO.map((m) => (
                    <SelectItem key={m} value={m}>
                      {ROTULO_MEIO_PAGAMENTO[m]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <CampoComIA
            label="Observações"
            contexto="observações internas de um lançamento de recebimento no financeiro da clínica odontológica"
            rows={2}
            placeholder="Anotações internas (opcional)"
            value={observacoes}
            onChange={setObservacoes}
            onErro={(titulo, mensagem) =>
              toast({ title: titulo, description: mensagem, variant: 'destructive' })
            }
          />

          {/* Prévia das parcelas */}
          {valor > 0 && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
              <p className="text-xs font-semibold text-slate-600 mb-2">
                Prévia das parcelas — {numParcelas}x de {formatCurrency(parcelas[0] || 0)}
              </p>
              <div className="max-h-32 overflow-y-auto space-y-1">
                {parcelas.map((v, i) => (
                  <div key={i} className="flex justify-between text-xs text-slate-600">
                    <span>
                      {i + 1}/{numParcelas} — vence em {formatDateBr(vencimentos[i])}
                    </span>
                    <span className="font-medium">{formatCurrency(v)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
              disabled={saving}
            >
              {saving ? 'Salvando...' : 'Lançar recebimento'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
