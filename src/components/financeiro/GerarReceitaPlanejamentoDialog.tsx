import React, { useEffect, useMemo, useState } from 'react'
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
import {
  MEIOS_PAGAMENTO,
  areasReceitaService,
  receitasService,
  dividirEmParcelas,
  vencimentosParcelas,
} from '@/services/financeiro'
import { AreaReceita, MeioPagamento, Orcamento, ROTULO_MEIO_PAGAMENTO } from '@/types'
import { procedimentosService } from '@/services/clinica'
import { mensagemAmigavelFinanceiro } from '@/lib/financeiroErros'
import { formatCurrency, formatDateBr, formatValorInput, parseValorInput } from '@/lib/formatters'
import { hojeMais } from '@/lib/datas'

// Mesmo mapa do NovaReceitaDialog: o item do planejamento pode apontar para um
// procedimento do catálogo com categoria, e é dela que sai a área sugerida.
const AREA_POR_CATEGORIA: Record<string, string> = {
  diagnostico: 'Consulta',
  preventivo: 'Prevenção/Limpeza',
  restaurador: 'Dentística',
  endodontia: 'Endodontia',
  periodontia: 'Prevenção/Limpeza',
  cirurgia: 'Cirurgia',
  implante: 'Cirurgia',
  protese: 'Prótese',
  estetica: 'Estética/Clareamento',
  harmonizacao: 'Estética/Clareamento',
}

export interface GerarReceitaPlanejamentoDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Planejamento aceito de origem (nome interno mantido) */
  orcamento: Orcamento
  /** Chamado quando o recebimento e as parcelas foram gravados */
  onSalvo: () => void
}

/**
 * Gera o recebimento do Contas a Receber a partir de um Planejamento de Tratamento
 * aceito: cria o registro em financeiro_receitas e as parcelas em
 * financeiro_parcelas (valor rateado, última parcela absorve centavos,
 * vencimentos mensais), com a data base do 1º vencimento escolhida aqui.
 */
export function GerarReceitaPlanejamentoDialog({
  open,
  onOpenChange,
  orcamento,
  onSalvo,
}: GerarReceitaPlanejamentoDialogProps) {
  const { toast } = useToast()
  const [areas, setAreas] = useState<AreaReceita[]>([])
  const [area, setArea] = useState('')
  const [meio, setMeio] = useState<MeioPagamento>('pix')
  const [numParcelas, setNumParcelas] = useState(1)
  const [primeiroVencimento, setPrimeiroVencimento] = useState(hojeMais(0))
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const valorTotal = useMemo(() => Number(orcamento.valor_total) || 0, [orcamento.valor_total])
  const descricao = useMemo(() => {
    const itens = Array.isArray(orcamento.itens) ? orcamento.itens : []
    const nomes = itens.map((i) => i.procedimento).filter(Boolean)
    if (nomes.length === 0) return 'Recebimento de planejamento de tratamento'
    if (nomes.length === 1) return nomes[0]
    return `${nomes[0]} + ${nomes.length - 1} outro(s) procedimento(s)`
  }, [orcamento.itens])
  const valorTexto = useMemo(
    () => (valorTotal > 0 ? formatValorInput(valorTotal) : '0,00'),
    [valorTotal],
  )

  const parcelas = useMemo(
    () => dividirEmParcelas(valorTotal, numParcelas),
    [valorTotal, numParcelas],
  )
  const vencimentos = useMemo(
    () => vencimentosParcelas(primeiroVencimento, numParcelas),
    [primeiroVencimento, numParcelas],
  )

  // Carrega as áreas e pré-seleciona: primeiro pela categoria do primeiro item
  // com procedimento do catálogo, senão pela área da primeira área cadastrada.
  useEffect(() => {
    if (!open) return
    let ativo = true
    setLoading(true)
    ;(async () => {
      try {
        const lista = await areasReceitaService.getAll(true)
        if (!ativo) return
        setAreas(lista)

        const itens = Array.isArray(orcamento.itens) ? orcamento.itens : []
        const primeiroComCatalogo = itens.find((i) => i.procedimento_id)
        if (primeiroComCatalogo?.procedimento_id) {
          // Busca a categoria no catálogo carregado (o item só guarda o id e o
          // nome do texto livre) e sugere a área correspondente.
          try {
            const proc = await procedimentosService.getById(primeiroComCatalogo.procedimento_id)
            const nomeArea = AREA_POR_CATEGORIA[proc.categoria] || ''
            const encontrada = lista.find((a) => a.nome === nomeArea)
            if (encontrada) setArea(encontrada.id)
          } catch {
            // sem catálogo acessível: fica na primeira área
          }
        }
        if (!area && lista[0]) setArea(lista[0].id)
      } catch (err) {
        if (ativo) {
          toast({
            title: 'Erro ao carregar áreas de recebimento',
            description: err instanceof Error ? err.message : 'Tente novamente.',
            variant: 'destructive',
          })
        }
      } finally {
        if (ativo) setLoading(false)
      }
    })()
    return () => {
      ativo = false
    }
  }, [open, orcamento, toast])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const valor = parseValorInput(valorTexto)
    if (!valor || valor <= 0) {
      toast({
        title: 'Valor do planejamento zerado',
        description: 'Verifique o valor total do planejamento antes de lançar o recebimento.',
        variant: 'destructive',
      })
      return
    }
    setSaving(true)
    try {
      await receitasService.createComParcelas({
        paciente: orcamento.paciente,
        orcamento: orcamento.id,
        area,
        descricao,
        valor_total: valor,
        meio_pagamento: meio,
        num_parcelas: numParcelas,
        primeiro_vencimento: primeiroVencimento,
        observacoes: 'Gerado a partir do Planejamento de Tratamento aceito.',
      })
      toast({
        title: 'Recebimento lançado',
        description: `${numParcelas} parcela(s) gerada(s) no Contas a Receber.`,
      })
      onSalvo()
      onOpenChange(false)
    } catch (err) {
      toast({
        title: 'Erro ao gerar recebimento',
        description: mensagemAmigavelFinanceiro(err),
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
          <DialogTitle>Gerar recebimento do planejamento</DialogTitle>
          <DialogDescription>
            Lança no Contas a Receber o recebimento deste planejamento aceito, em parcelas mensais.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="text-xs bg-slate-50 border border-slate-200 text-slate-600 rounded-lg p-2.5">
            Paciente: <strong>{orcamento.expand?.paciente?.nome || '—'}</strong> · Valor do
            planejamento: <strong>{formatCurrency(valorTotal)}</strong>
          </div>
          <div>
            <Label htmlFor="gerar-rec-area">Área</Label>
            <Select value={area} onValueChange={setArea}>
              <SelectTrigger id="gerar-rec-area" className="mt-1 bg-white">
                <SelectValue placeholder={loading ? 'Carregando áreas...' : 'Selecione a área'} />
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
            <Label htmlFor="gerar-rec-descricao">Descrição</Label>
            <Input
              id="gerar-rec-descricao"
              value={descricao}
              onChange={() => {
                /* descrição derivada do planejamento — readonly, mas mantida como texto */
              }}
              readOnly
              className="mt-1 bg-slate-50 text-slate-600"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="gerar-rec-valor">Valor total (R$)</Label>
              <Input
                id="gerar-rec-valor"
                inputMode="decimal"
                value={valorTexto}
                readOnly
                disabled
                className="mt-1 text-right bg-slate-50"
              />
            </div>
            <div>
              <Label htmlFor="gerar-rec-parcelas">Parcelas</Label>
              <Select value={String(numParcelas)} onValueChange={(v) => setNumParcelas(Number(v))}>
                <SelectTrigger id="gerar-rec-parcelas" className="mt-1 bg-white">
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
              <Label htmlFor="gerar-rec-venc">1º vencimento</Label>
              <Input
                id="gerar-rec-venc"
                type="date"
                value={primeiroVencimento}
                onChange={(e) => setPrimeiroVencimento(e.target.value)}
                className="mt-1"
                required
              />
            </div>
            <div>
              <Label htmlFor="gerar-rec-meio">Meio de pagamento</Label>
              <Select value={meio} onValueChange={(v) => setMeio(v as MeioPagamento)}>
                <SelectTrigger id="gerar-rec-meio" className="mt-1 bg-white">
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

          {/* Prévia das parcelas */}
          {valorTotal > 0 && parcelas.length > 0 && (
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
              {saving ? 'Gerando...' : 'Gerar recebimento'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
