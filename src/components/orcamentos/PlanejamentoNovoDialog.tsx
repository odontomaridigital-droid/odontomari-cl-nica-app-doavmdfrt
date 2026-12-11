import React, { useEffect, useState } from 'react'
import { orcamentosService, procedimentosService } from '@/services/clinica'
import { Orcamento, ItemOrcamento, Procedimento } from '@/types'
import {
  formatCurrency,
  getTodayDateString,
  formatValorInput,
  parseValorInput,
} from '@/lib/formatters'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Plus, Trash2 } from 'lucide-react'
import { SeletorProcedimento } from '@/components/orcamentos/SeletorProcedimento'
import { CampoComIA } from '@/components/voz/CampoComIA'
import { SeletorPaciente } from '@/components/pacientes/SeletorPaciente'
import { useToast } from '@/hooks/use-toast'

/**
 * PlanejamentoNovoDialog — criar um planejamento de tratamento de onde a
 * pessoa estiver (lista de Planejamentos ou ficha do paciente).
 *
 * Duas mudanças em relação ao diálogo antigo:
 *  • a escolha do paciente deixou de ser um <select> com 546 opções: agora é
 *    o SeletorPaciente, que busca (sem acento) e cadastra sem fechar aqui;
 *  • ele avisa quem o abriu quando o planejamento foi criado, em vez de
 *    navegar sozinho para outra tela.
 */
interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Paciente já definido por quem abre (veio do prontuário) */
  pacienteInicialId?: string
  /** Trava a escolha do paciente (aberto pela ficha dele) */
  pacienteFixo?: boolean
  /** Planejamento criado */
  onCriado: (orc: Orcamento) => void
  onErro?: (title: string, description: string) => void
}

export const PlanejamentoNovoDialog: React.FC<Props> = ({
  open,
  onOpenChange,
  pacienteInicialId = '',
  pacienteFixo = false,
  onCriado,
  onErro,
}) => {
  const { toast } = useToast()

  const [procedimentos, setProcedimentos] = useState<Procedimento[]>([])
  const [selectedPacienteId, setSelectedPacienteId] = useState<string>(pacienteInicialId)
  const [dataOrcamento, setDataOrcamento] = useState<string>(getTodayDateString())
  const [validadeDias, setValidadeDias] = useState<number>(30)
  const [observacoes, setObservacoes] = useState<string>('')
  const [itens, setItens] = useState<ItemOrcamento[]>([{ procedimento: '', valor: 0, dente: '' }])
  const [saving, setSaving] = useState<boolean>(false)
  // Texto cru do campo de valor enquanto a pessoa digita: formatação automática
  // a cada tecla embaralha o cursor, então o campo só é reformatado ao sair dele.
  const [valorTexto, setValorTexto] = useState<Record<number, string>>({})

  // Catálogo de procedimentos — carregado quando o diálogo abre.
  useEffect(() => {
    if (!open) return
    procedimentosService
      .getAll(true)
      .then(setProcedimentos)
      .catch(() => {})
  }, [open])

  // Ao abrir: paciente de quem abriu, data de hoje e itens zerados.
  useEffect(() => {
    if (!open) return
    setSelectedPacienteId(pacienteInicialId)
    setDataOrcamento(getTodayDateString())
    setItens([{ procedimento: '', valor: 0, dente: '' }])
    setObservacoes('')
    setValorTexto({})
  }, [open, pacienteInicialId])

  const handleAddItem = () => {
    setItens((prev) => [...prev, { procedimento: '', valor: 0, dente: '' }])
    setValorTexto({})
  }

  const handleRemoveItem = (index: number) => {
    if (itens.length === 1) {
      toast({ title: 'O planejamento precisa ter pelo menos um procedimento.' })
      return
    }
    setItens((prev) => prev.filter((_, i) => i !== index))
    setValorTexto({})
  }

  const handleItemChange = (index: number, field: keyof ItemOrcamento, value: any) => {
    setItens((prev) => {
      const updated = [...prev]
      updated[index] = { ...updated[index], [field]: value }
      return updated
    })
  }

  // O atalho do catálogo guarda o id do procedimento junto com o texto, para o
  // planejamento não virar texto solto e perder o vínculo com o catálogo.
  const handleSelectProcedimentoPredefinido = (index: number, procedimentoId: string) => {
    const chosen = procedimentos.find((p) => p.id === procedimentoId)
    if (!chosen) return
    setItens((prev) => {
      const updated = [...prev]
      updated[index] = {
        ...updated[index],
        procedimento: chosen.nome,
        valor: chosen.valor || 0,
        procedimento_id: chosen.id,
      }
      return updated
    })
    setValorTexto((prev) => {
      const next = { ...prev }
      delete next[index]
      return next
    })
  }

  const totalCalculado = itens.reduce((acc, curr) => acc + (Number(curr.valor) || 0), 0)

  const avisar = (title: string, description: string) => {
    if (onErro) onErro(title, description)
    else toast({ title, description, variant: 'destructive' })
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedPacienteId) {
      avisar('Selecione o paciente', 'É necessário vincular o planejamento a um paciente.')
      return
    }

    const validItens = itens.filter((i) => i.procedimento.trim() !== '')
    if (validItens.length === 0) {
      avisar('Itens vazios', 'Preencha ao menos um procedimento.')
      return
    }

    setSaving(true)
    try {
      const criado = await orcamentosService.create({
        paciente: selectedPacienteId,
        data: dataOrcamento,
        status: 'aberto',
        itens: validItens,
        valor_total: totalCalculado,
        validade_dias: validadeDias,
        observacoes: observacoes.trim(),
      })
      toast({ title: 'Planejamento gerado com sucesso!' })
      onOpenChange(false)
      onCriado(criado)
    } catch (err: any) {
      avisar('Erro ao gerar planejamento', err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Novo Planejamento de Tratamento</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSave} className="space-y-4 py-2">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <Label className="text-xs">Paciente *</Label>
              <div className="mt-1">
                {pacienteFixo && selectedPacienteId ? (
                  <SeletorPaciente
                    value={selectedPacienteId}
                    onChange={() => {}}
                    permitirCadastro={false}
                  />
                ) : (
                  <SeletorPaciente
                    value={selectedPacienteId}
                    onChange={setSelectedPacienteId}
                    onErro={onErro}
                  />
                )}
              </div>
            </div>

            <div>
              <Label className="text-xs">Data de Emissão *</Label>
              <Input
                type="date"
                required
                value={dataOrcamento}
                onChange={(e) => setDataOrcamento(e.target.value)}
                className="mt-1 text-xs sm:text-sm"
              />
            </div>
          </div>

          {/* Items section */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <Label className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                Procedimentos & Itens do Planejamento
              </Label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs h-7 text-marca-vermelho-escuro border-marca-vermelho/40"
                onClick={handleAddItem}
              >
                <Plus className="w-3 h-3 mr-1" /> Adicionar Procedimento
              </Button>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {itens.map((item, index) => (
                <div
                  key={index}
                  className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2"
                >
                  <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                    <span>Item #{index + 1}</span>
                    <div className="flex items-center gap-2">
                      {/* Escolher do catálogo — com busca, no padrão do sistema */}
                      <SeletorProcedimento
                        procedimentos={procedimentos}
                        formatarValor={(v) => formatCurrency(v)}
                        onEscolher={(id) => handleSelectProcedimentoPredefinido(index, id)}
                      />

                      <button
                        type="button"
                        onClick={() => handleRemoveItem(index)}
                        className="text-slate-400 hover:text-red-500"
                        title="Remover item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <div className="sm:col-span-6">
                      <Input
                        placeholder="Descrição do procedimento"
                        value={item.procedimento}
                        onChange={(e) => handleItemChange(index, 'procedimento', e.target.value)}
                        className="bg-white text-xs h-8"
                        required
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Input
                        placeholder="Dente / Região (ex 16)"
                        value={item.dente || ''}
                        onChange={(e) => handleItemChange(index, 'dente', e.target.value)}
                        className="bg-white text-xs h-8"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Input
                        inputMode="decimal"
                        placeholder="0,00"
                        value={
                          valorTexto[index] !== undefined
                            ? valorTexto[index]
                            : item.valor
                              ? formatValorInput(item.valor)
                              : ''
                        }
                        onFocus={() =>
                          setValorTexto((prev) => ({
                            ...prev,
                            [index]: item.valor ? formatValorInput(item.valor) : '',
                          }))
                        }
                        onChange={(e) => {
                          const texto = e.target.value
                          setValorTexto((prev) => ({ ...prev, [index]: texto }))
                          handleItemChange(index, 'valor', parseValorInput(texto))
                        }}
                        onBlur={() =>
                          setValorTexto((prev) => {
                            const next = { ...prev }
                            delete next[index]
                            return next
                          })
                        }
                        className="bg-white text-xs h-8 text-right"
                        required
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Total Summary */}
            <div className="p-3 bg-marca-vermelho-claro/70 border border-marca-vermelho/30 rounded-lg flex items-center justify-between">
              <span className="text-xs font-semibold text-marca-vermelho-escuro">
                Valor Total do Planejamento:
              </span>
              <span className="text-base font-bold text-marca-vermelho">
                {formatCurrency(totalCalculado)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Validade (dias)</Label>
              <Input
                type="number"
                min="1"
                value={validadeDias}
                onChange={(e) => setValidadeDias(Number(e.target.value))}
                className="mt-1 text-xs sm:text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <CampoComIA
                label="Observações / Condições de Pagamento"
                contexto="observações e condições de pagamento de um planejamento de tratamento odontológico"
                rows={2}
                value={observacoes}
                onChange={setObservacoes}
                placeholder="Ex.: Parcelamento em até 6x no cartão de crédito sem juros..."
                onErro={(title, description) =>
                  toast({ title, description, variant: 'destructive' })
                }
              />
            </div>
          </div>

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
              {saving ? 'Criando...' : 'Salvar Planejamento'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
