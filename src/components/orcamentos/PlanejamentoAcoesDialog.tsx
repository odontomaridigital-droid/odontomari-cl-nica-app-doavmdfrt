import React, { useEffect, useState } from 'react'
import { orcamentosService, procedimentosService, receitasService } from '@/services/clinica'
import { parcelasService } from '@/services/financeiro'
import { ItemOrcamento, Orcamento, ParcelaFinanceira, Procedimento } from '@/types'
import { formatCurrency, formatDateBr, getTodayDateString } from '@/lib/formatters'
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
import { AlertTriangle, Lock, Undo2 } from 'lucide-react'
import { ItensPlanejamentoEditor } from '@/components/orcamentos/ItensPlanejamentoEditor'
import { useAvisoProcedimentoLivre } from '@/components/orcamentos/AvisoProcedimentoLivre'

/**
 * PlanejamentoEditarDialog — corrigir um planejamento JÁ criado.
 *
 * Por que existe (11/12/2026): não havia "Editar" em lugar nenhum. Um
 * planejamento com procedimento errado, valor errado ou dente trocado não
 * tinha conserto — o jeito era criar outro e deixar o errado na lista do
 * paciente, que é o que chega na mão dele.
 *
 * REGRA DE QUANDO PODE EDITAR
 * ---------------------------
 * Só com status ABERTO. Aceito, recusado ou concluído já saiu para o paciente
 * (aceito tem assinatura dele) — mudar valor ou procedimento depois disso é
 * trocar o documento debaixo do braço dele. Para editar um aceito existe o
 * caminho certo: cancelar o aceite (PlanejamentoAcoesDialog), que devolve o
 * planejamento para "aberto" depois de resolver o recebimento.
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
  const { perguntarSobreLivres, avisoTextoLivre } = useAvisoProcedimentoLivre()

  const [procedimentos, setProcedimentos] = useState<Procedimento[]>([])
  const [itens, setItens] = useState<ItemOrcamento[]>([])
  const [data, setData] = useState<string>('')
  const [validadeDias, setValidadeDias] = useState<number>(30)
  const [observacoes, setObservacoes] = useState<string>('')
  const [salvando, setSalvando] = useState(false)

  useEffect(() => {
    if (!open || !orcamento) return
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
  }, [open, orcamento?.id])

  if (!orcamento) return null

  const podeEditar = orcamento.status === 'aberto'
  const total = itens.reduce((acc, curr) => acc + (Number(curr.valor) || 0), 0)

  const avisar = (title: string, description: string) =>
    onErro ? onErro(title, description) : undefined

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
        <DialogContent data-editar="dialogo" className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-base">
              Editar planejamento de {formatDateBr(orcamento.data)}
            </DialogTitle>
            <DialogDescription className="text-xs">
              O paciente aparece na lista com os procedimentos e o total abaixo.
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

/**
 * PlanejamentoAcoesDialog — a ESCADA de desfazer, num lugar só.
 *
 * O problema (11/12/2026): um planejamento aceito por engano, ou criado
 * errado, não saía do lugar. O que existia era escondido: reabrir parcela no
 * Financeiro, que ninguém ligava a "cancelar o aceite do planejamento".
 *
 * A escada, de baixo para cima (nunca pular degrau):
 *   1. CANCELAR O RECEBIMENTO — desfaz a baixa das parcelas no Financeiro
 *      (o botão "Reabrir" que já existe lá). Enquanto houver parcela paga,
 *      não dá: alguém recebeu dinheiro.
 *   2. CANCELAR O ACEITE — volta o planejamento para "aberto" e limpa a data,
 *      o autor e a assinatura do paciente. É o que devolve a edição.
 *   3. EDITAR — só com status aberto (PlanejamentoEditarDialog).
 *   4. EXCLUIR — só com status aberto; pede confirmação e fica no log.
 *
 * "Cancelar aceite" com TODAS as parcelas em aberto: cancela. Com ALGUMA
 * parcela paga: bloqueia e diz quantas, porque cancelar o aceite de um
 * tratamento já pago apagaria o registro de um dinheiro que entrou.
 */
type Acao = 'recebimento' | 'aceite' | 'excluir'

interface PropsAcoes {
  open: boolean
  onOpenChange: (open: boolean) => void
  orcamento: Orcamento | null
  /** Depois de qualquer ação: o registro novo (ou null quando excluiu) */
  onMudou: (orc: Orcamento | null) => void
  onAbrirEdicao: () => void
  onErro?: (title: string, description: string) => void
}

export const PlanejamentoAcoesDialog: React.FC<PropsAcoes> = ({
  open,
  onOpenChange,
  orcamento,
  onMudou,
  onAbrirEdicao,
  onErro,
}) => {
  const [parcelas, setParcelas] = useState<ParcelaFinanceira[]>([])
  const [carregando, setCarregando] = useState(false)
  const [acao, setAcao] = useState<Acao | null>(null)
  const [executando, setExecutando] = useState(false)
  const [confirmacao, setConfirmacao] = useState('')

  const carregarParcelas = async (orcamentoId: string) => {
    setCarregando(true)
    try {
      const receitas = await receitasService.getByOrcamento(orcamentoId)
      const listas = await Promise.all(receitas.map((r) => parcelasService.getByReceita(r.id)))
      setParcelas(listas.flat())
    } catch {
      setParcelas([])
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    if (!open || !orcamento) return
    setAcao(null)
    setConfirmacao('')
    carregarParcelas(orcamento.id)
  }, [open, orcamento?.id])

  if (!orcamento) return null

  const pagas = parcelas.filter((p) => p.status === 'paga')
  const todasPagas = parcelas.length > 0 && pagas.length === parcelas.length
  const podeCancelarAceite = pagas.length === 0
  const avisar = (title: string, description: string) =>
    onErro ? onErro(title, description) : undefined

  const cancelarRecebimento = async () => {
    setExecutando(true)
    try {
      // "Cancelar o recebimento" = desfazer as baixas. O recebimento em si
      // continua no Financeiro (o planejamento aceito o gerou de propósito).
      for (const p of pagas) await parcelasService.desmarcarPago(p.id)
      await carregarParcelas(orcamento.id)
      setAcao(null)
    } catch (err: any) {
      avisar('Erro ao cancelar o recebimento', err?.message || 'Tente novamente.')
    } finally {
      setExecutando(false)
    }
  }

  const cancelarAceite = async () => {
    if (!podeCancelarAceite) return
    setExecutando(true)
    try {
      // A assinatura do paciente foi colhida no aceite: cancelar o aceite
      // tira a assinatura junto, senão fica assinatura num planejamento aberto.
      const atualizado = await orcamentosService.cancelarAceite(orcamento.id)
      onMudou(atualizado)
      onOpenChange(false)
    } catch (err: any) {
      avisar('Erro ao cancelar o aceite', err?.message || 'Tente novamente.')
    } finally {
      setExecutando(false)
    }
  }

  const excluir = async () => {
    if (confirmacao.trim().toUpperCase() !== 'EXCLUIR') return
    setExecutando(true)
    try {
      const nome = orcamento.expand?.paciente?.nome || 'paciente'
      await orcamentosService.delete(
        orcamento.id,
        `${formatDateBr(orcamento.data)} — ${nome} — ${formatCurrency(orcamento.valor_total)} — ${orcamento.status}`,
      )
      onMudou(null)
      onOpenChange(false)
    } catch (err: any) {
      avisar('Erro ao excluir o planejamento', err?.message || 'Tente novamente.')
    } finally {
      setExecutando(false)
    }
  }

  const podeExcluir = orcamento.status === 'aberto'

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-acoes="dialogo" className="max-h-[92vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-base">Corrigir este planejamento</DialogTitle>
          <DialogDescription className="text-xs">
            {formatDateBr(orcamento.data)} — {orcamento.expand?.paciente?.nome || 'paciente'} —{' '}
            {formatCurrency(orcamento.valor_total)} — situação {orcamento.status.toUpperCase()}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 py-1">
          {/* ---------------- 1. recebimento ---------------- */}
          <div className="rounded-lg border border-slate-200 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-800">1. Cancelar o recebimento</p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {carregando
                    ? 'Conferindo as parcelas no Financeiro...'
                    : parcelas.length === 0
                      ? 'Este planejamento não tem recebimento lançado.'
                      : `${parcelas.length} parcela(s) no Financeiro — ${pagas.length} paga(s).`}
                </p>
                {todasPagas && (
                  <p className="mt-1 text-[11px] font-medium text-red-700">
                    Todas as parcelas estão pagas: o dinheiro já entrou, isso não se desfaz por
                    aqui.
                  </p>
                )}
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-acao="recebimento"
                className="shrink-0 text-xs"
                disabled={pagas.length === 0 || carregando || executando}
                onClick={() => setAcao('recebimento')}
              >
                <Undo2 className="mr-1 h-3.5 w-3.5" />
                Desfazer baixas
              </Button>
            </div>
          </div>

          {/* ---------------- 2. aceite ---------------- */}
          <div className="rounded-lg border border-slate-200 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-800">2. Cancelar o aceite</p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {orcamento.status === 'aceito'
                    ? 'Volta o planejamento para ABERTO e apaga a data, o autor e a assinatura do aceite.'
                    : 'Só um planejamento ACEITO tem aceite para cancelar.'}
                </p>
                {!podeCancelarAceite && (
                  <p className="mt-1 flex items-start gap-1 text-[11px] font-medium text-red-700">
                    <AlertTriangle className="mt-px h-3 w-3 shrink-0" />
                    {pagas.length} parcela(s) já paga(s): cancele o recebimento primeiro.
                  </p>
                )}
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-acao="aceite"
                className="shrink-0 text-xs"
                disabled={
                  orcamento.status !== 'aceito' || !podeCancelarAceite || carregando || executando
                }
                onClick={() => setAcao('aceite')}
              >
                Cancelar aceite
              </Button>
            </div>
          </div>

          {/* ---------------- 3. editar ---------------- */}
          <div className="rounded-lg border border-slate-200 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-800">
                  3. Editar procedimentos e valores
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {orcamento.status === 'aberto'
                    ? 'Disponível: o planejamento ainda não foi aceito.'
                    : 'Só com situação ABERTO — cancele o aceite acima primeiro.'}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-acao="editar"
                className="shrink-0 text-xs"
                disabled={orcamento.status !== 'aberto'}
                onClick={() => {
                  onOpenChange(false)
                  onAbrirEdicao()
                }}
              >
                Editar
              </Button>
            </div>
          </div>

          {/* ---------------- 4. excluir ---------------- */}
          <div className="rounded-lg border border-red-200 bg-red-50/50 p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-red-800">4. Excluir o planejamento</p>
                <p className="mt-0.5 text-[11px] text-red-700">
                  {podeExcluir
                    ? 'Apaga de vez, com registro no log de auditoria. Só com situação ABERTO.'
                    : 'Só com situação ABERTO. Este já saiu para o paciente.'}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                data-acao="excluir"
                className="shrink-0 border-red-300 text-xs text-red-700 hover:bg-red-50"
                disabled={!podeExcluir || executando}
                onClick={() => setAcao('excluir')}
              >
                Excluir
              </Button>
            </div>
          </div>
        </div>

        {/* ---------------- confirmação de cada ação ---------------- */}
        {acao === 'recebimento' && (
          <div
            data-confirmar="recebimento"
            className="rounded-lg border border-slate-200 bg-slate-50 p-3"
          >
            <p className="text-xs font-semibold text-slate-800">Desfazer as baixas?</p>
            <p className="mt-1 text-[11px] text-slate-600">
              {pagas.length} parcela(s) voltam para ABERTA no Financeiro. O histórico fica no log.
            </p>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="ghost" className="text-xs" onClick={() => setAcao(null)}>
                Voltar
              </Button>
              <Button
                size="sm"
                data-confirmar="recebimento-sim"
                className="text-xs"
                disabled={executando}
                onClick={cancelarRecebimento}
              >
                {executando ? 'Desfazendo...' : 'Desfazer as baixas'}
              </Button>
            </div>
          </div>
        )}

        {acao === 'aceite' && (
          <div
            data-confirmar="aceite"
            className="rounded-lg border border-amber-300 bg-amber-50 p-3"
          >
            <p className="text-xs font-semibold text-amber-900">Cancelar o aceite?</p>
            <p className="mt-1 text-[11px] text-amber-900">
              O planejamento volta para ABERTO e a data, o autor e a assinatura do paciente são
              apagados. {parcelas.length > 0 ? 'O recebimento lançado continua no Financeiro.' : ''}
            </p>
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="ghost" className="text-xs" onClick={() => setAcao(null)}>
                Voltar
              </Button>
              <Button
                size="sm"
                data-confirmar="aceite-sim"
                className="bg-amber-600 text-xs text-white hover:bg-amber-700"
                disabled={executando}
                onClick={cancelarAceite}
              >
                {executando ? 'Cancelando...' : 'Cancelar o aceite'}
              </Button>
            </div>
          </div>
        )}

        {acao === 'excluir' && (
          <div data-confirmar="excluir" className="rounded-lg border border-red-300 bg-red-50 p-3">
            <p className="text-xs font-semibold text-red-800">Excluir de vez?</p>
            <p className="mt-1 text-[11px] text-red-700">
              Não tem como desfazer. Para confirmar, digite <strong>EXCLUIR</strong>.
            </p>
            <Input
              value={confirmacao}
              onChange={(e) => setConfirmacao(e.target.value)}
              placeholder="EXCLUIR"
              className="mt-2 h-8 bg-white text-xs"
              data-confirmar="excluir-texto"
            />
            <div className="mt-2 flex gap-2">
              <Button size="sm" variant="ghost" className="text-xs" onClick={() => setAcao(null)}>
                Voltar
              </Button>
              <Button
                size="sm"
                data-confirmar="excluir-sim"
                className="bg-red-600 text-xs text-white hover:bg-red-700"
                disabled={confirmacao.trim().toUpperCase() !== 'EXCLUIR' || executando}
                onClick={excluir}
              >
                {executando ? 'Excluindo...' : 'Excluir planejamento'}
              </Button>
            </div>
          </div>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
