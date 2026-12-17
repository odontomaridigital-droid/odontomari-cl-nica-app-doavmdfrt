import React, { useEffect, useState } from 'react'
import { orcamentosService, procedimentosService } from '@/services/clinica'
import { ItemOrcamento, Orcamento, Procedimento } from '@/types'
import { formatDateBr, getTodayDateString } from '@/lib/formatters'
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
import { Textarea } from '@/components/ui/textarea'
import { Lock } from 'lucide-react'
import { ItensPlanejamentoEditor } from '@/components/orcamentos/ItensPlanejamentoEditor'
import { useAvisoProcedimentoLivre } from '@/components/orcamentos/AvisoProcedimentoLivre'
import type { DescontoTipo } from '@/lib/planejamentoResumo'

/**
 * PlanejamentoEditarDialog — corrigir um planejamento JÁ criado.
 *
 * Por que existe (11/12/2026): não havia "Editar" em lugar nenhum. Um
 * planejamento com procedimento errado, valor errado ou dente trocado não
 * tinha conserto — o jeito era criar outro e deixar o errado na lista do
 * paciente, que é o que chega na mão dele.
 *
 * QUANDO PODE EDITAR
 * ------------------
 * Só com status ABERTO. Aceito, recusado ou concluído já saiu para o paciente
 * (aceito tem assinatura dele) — mudar valor ou procedimento depois disso é
 * trocar o documento debaixo do braço dele. Para editar um aceito existe o
 * caminho certo: cancelar o aceite (PlanejamentoAcoesDialog), que devolve o
 * planejamento para "aberto" depois de resolver o recebimento.
 *
 * DESCONTO E CONDIÇÃO DE RECEBIMENTO (mig 0104): edita e grava os 4 campos
 * (desconto_tipo, desconto_valor, condicao_recebimento, total_geral) junto
 * dos itens. Antigo sem os campos: abre com o total simples.
 */
interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  orcamento: Orcamento | null
  onSalvo: (orc: Orcamento) => void
  onErro?: (title: string, description: string) => void
}

export const PlanejamentoEditarDialog: React.FC<Props> = ({
  open,
  onOpenChange,
  orcamento,
  onSalvo,
  onErro,
}) => {
  const { perguntarSobreLivres, avisoTextoLivre, avisoAberto } = useAvisoProcedimentoLivre()

  const [procedimentos, setProcedimentos] = useState<Procedimento[]>([])
  const [itens, setItens] = useState<ItemOrcamento[]>([])
  const [data, setData] = useState<string>('')
  const [validadeDias, setValidadeDias] = useState<number>(30)
  const [observacoes, setObservacoes] = useState<string>('')
  const [salvando, setSalvando] = useState(false)
  const [descontoTipo, setDescontoTipo] = useState<DescontoTipo>('percentual')
  const [descontoValor, setDescontoValor] = useState<number>(0)
  const [condicaoRecebimento, setCondicaoRecebimento] = useState<string>('')
  const [totalGeral, setTotalGeral] = useState<number>(0)

  useEffect(() => {
    if (open && orcamento) {
      procedimentosService
        .getAll(true)
        .then(setProcedimentos)
        .catch(() => {})
      setItens(
        (Array.isArray(orcamento.itens) ? orcamento.itens : []).map((i) => ({
          ...i,
        })) as ItemOrcamento[],
      )
      setData(String(orcamento.data || '').slice(0, 10) || getTodayDateString())
      setValidadeDias(Number(orcamento.validade_dias) || 30)
      setObservacoes(orcamento.observacoes || '')
      setDescontoTipo(orcamento.desconto_tipo === 'valor' ? 'valor' : 'percentual')
      setDescontoValor(Number(orcamento.desconto_valor) || 0)
      setCondicaoRecebimento(orcamento.condicao_recebimento || '')
      setTotalGeral(Number(orcamento.total_geral) || 0)
    }
  }, [open, orcamento?.id])

  if (!orcamento) return null

  const podeEditar = orcamento.status === 'aberto'
  const total = itens.reduce((acc, curr) => acc + (Number(curr.valor) || 0), 0)

  const avisar = (title: string, description: string) => {
    if (onErro) onErro(title, description)
  }

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault()
    const validos = itens.filter((i) => i.procedimento.trim() !== '')
    if (validos.length === 0) {
      avisar('Itens vazios', 'O planejamento precisa de ao menos um procedimento.')
      return
    }
    if (!(await perguntarSobreLivres(validos))) return

    setSalvando(true)
    try {
      const salvo = await orcamentosService.update(orcamento.id, {
        itens: validos,
        valor_total: total,
        desconto_tipo: descontoTipo,
        desconto_valor: descontoValor || 0,
        condicao_recebimento: condicaoRecebimento.trim(),
        total_geral: totalGeral || 0,
        data: data.includes('T') ? data : `${data} 00:00:00.000Z`,
        validade_dias: validadeDias,
        observacoes: observacoes.trim(),
      } as Partial<Orcamento>)
      onSalvo(salvo)
      onOpenChange(false)
    } catch (err: any) {
      avisar('Erro ao salvar o planejamento', err?.message || 'Tente novamente.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          data-editar="dialogo"
          className="max-h-[92vh] overflow-y-auto sm:max-w-2xl"
          onInteractOutside={(e) => {
            // Aviso de texto livre aberto por cima: não fechar o planejamento
            if (avisoAberto) e.preventDefault()
          }}
        >
          <DialogHeader>
            <DialogTitle className="text-base">
              Editar planejamento de {formatDateBr(orcamento.data)}
            </DialogTitle>
            <DialogDescription className="text-xs">
              O paciente recebe este planejamento com os procedimentos e o total abaixo.
            </DialogDescription>
          </DialogHeader>

          {!podeEditar ? (
            <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
              <p className="flex items-center gap-1.5 font-semibold">
                <Lock className="h-3.5 w-3.5" />
                Este planejamento está {orcamento.status.toUpperCase()} — não pode ser editado.
              </p>
              <p className="mt-1">
                Para corrigir, primeiro cancele a situação: no aceito, use{' '}
                <strong>Cancelar aceite</strong> (resolve o recebimento e devolve para
                &quot;aberto&quot;). Aberto de novo, os campos abaixo liberam.
              </p>
            </div>
          ) : null}

          <form onSubmit={salvar} className="space-y-4 py-2">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <Label className="text-xs">Data de emissão *</Label>
                <Input
                  type="date"
                  required
                  value={data}
                  onChange={(e) => setData(e.target.value)}
                  className="mt-1 text-xs sm:text-sm"
                  disabled={!podeEditar}
                />
              </div>
              <div>
                <Label className="text-xs">Validade (dias)</Label>
                <Input
                  type="number"
                  min="1"
                  value={validadeDias}
                  onChange={(e) => setValidadeDias(Number(e.target.value) || 30)}
                  className="mt-1 text-xs sm:text-sm"
                  disabled={!podeEditar}
                />
              </div>
            </div>

            <ItensPlanejamentoEditor
              itens={itens}
              onChange={setItens}
              procedimentos={procedimentos}
              descontoTipo={descontoTipo}
              descontoValor={descontoValor}
              condicaoRecebimento={condicaoRecebimento}
              totalGeral={totalGeral}
              onDescontoTipo={setDescontoTipo}
              onDescontoValor={setDescontoValor}
              onCondicaoRecebimento={setCondicaoRecebimento}
              onTotalGeral={setTotalGeral}
              somenteLeitura={!podeEditar}
            />

            <div>
              <Label className="text-xs">Observações / condições de pagamento</Label>
              <Textarea
                rows={2}
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                className="mt-1 text-xs sm:text-sm"
                disabled={!podeEditar}
              />
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Fechar
              </Button>
              {podeEditar && (
                <Button
                  type="submit"
                  data-editar="salvar"
                  className="bg-marca-vermelho text-white hover:bg-marca-vermelho-escuro"
                  disabled={salvando}
                >
                  {salvando ? 'Salvando...' : 'Salvar alterações'}
                </Button>
              )}
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      {avisoTextoLivre}
    </>
  )
}
