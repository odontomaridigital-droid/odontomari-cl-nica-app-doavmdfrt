import React, { useEffect, useState } from 'react'
import { orcamentosService, procedimentosService } from '@/services/clinica'
import { Orcamento, ItemOrcamento, Procedimento } from '@/types'
import { getTodayDateString } from '@/lib/formatters'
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
import { ItensPlanejamentoEditor } from '@/components/orcamentos/ItensPlanejamentoEditor'
import { OdontogramaPlanejamento } from '@/components/orcamentos/OdontogramaPlanejamento'
import { useAvisoProcedimentoLivre } from '@/components/orcamentos/AvisoProcedimentoLivre'
import { CampoComIA } from '@/components/voz/CampoComIA'
import { qtdFaces } from '@/lib/facesDente'
import { SeletorPaciente } from '@/components/pacientes/SeletorPaciente'
import { useToast } from '@/hooks/use-toast'

/**
 * PlanejamentoNovoDialog — criar um planejamento de tratamento de onde a
 * pessoa estiver (lista de Planejamentos ou ficha do paciente).
 *
 * Mudanças em relação ao diálogo antigo:
 *  • a escolha do paciente deixou de ser um <select> com 546 opções: agora é
 *    o SeletorPaciente, que busca (sem acento) e cadastra sem fechar aqui;
 *  • ele avisa quem o abriu quando o planejamento foi criado, em vez de
 *    navegar sozinho para outra tela;
 *  • os itens vivem no ItensPlanejamentoEditor (o mesmo da edição) e item
 *    digitado à mão AVISA antes de salvar — 11/12/2026.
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
  /** Item digitado à mão: avisa antes de salvar (11/12). */
  const { perguntarSobreLivres, avisoTextoLivre, avisoAberto } = useAvisoProcedimentoLivre()

  const [procedimentos, setProcedimentos] = useState<Procedimento[]>([])
  const [selectedPacienteId, setSelectedPacienteId] = useState<string>(pacienteInicialId)
  const [dataOrcamento, setDataOrcamento] = useState<string>(getTodayDateString())
  const [validadeDias, setValidadeDias] = useState<number>(30)
  const [observacoes, setObservacoes] = useState<string>('')
  const [itens, setItens] = useState<ItemOrcamento[]>([{ procedimento: '', valor: 0, dente: '' }])
  const [saving, setSaving] = useState<boolean>(false)
  // Desconto e recebimento (mig 0104): os 4 campos são gravados junto do planejamento.
  const [descontoTipo, setDescontoTipo] = useState<'percentual' | 'valor'>('percentual')
  const [descontoValor, setDescontoValor] = useState<number>(0)
  const [condicaoRecebimento, setCondicaoRecebimento] = useState<string>('')
  const [totalGeral, setTotalGeral] = useState<number>(0)

  // Catálogo de procedimentos — carregado quando o diálogo abre.
  useEffect(() => {
    if (open) {
      procedimentosService
        .getAll(true)
        .then(setProcedimentos)
        .catch(() => {
          // sem catálogo: o teclado livre e o campo de texto seguem funcionando
        })
    }
  }, [open])

  // Ao abrir: paciente de quem abriu, data de hoje e itens zerados.
  useEffect(() => {
    if (!open) return
    setSelectedPacienteId(pacienteInicialId)
    setDataOrcamento(getTodayDateString())
    setItens([{ procedimento: '', valor: 0, dente: '' }])
    setObservacoes('')
    setDescontoTipo('percentual')
    setDescontoValor(0)
    setCondicaoRecebimento('')
    setTotalGeral(0)
  }, [open, pacienteInicialId])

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

    // Item fora do catálogo: quem salva decide, sabendo o que está levando.
    if (!(await perguntarSobreLivres(validItens))) return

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
        desconto_tipo: descontoTipo,
        desconto_valor: descontoValor || 0,
        condicao_recebimento: condicaoRecebimento.trim(),
        total_geral: totalGeral || 0,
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
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          className="sm:max-w-2xl max-h-[90vh] overflow-y-auto"
          onInteractOutside={(e) => {
            // Aviso de texto livre aberto por cima: não fechar o planejamento
            if (avisoAberto) e.preventDefault()
          }}
        >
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

            <div className="pt-2">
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
                topo={
                  <OdontogramaPlanejamento
                    className="mb-3 overflow-x-auto pb-1"
                    procedimentos={procedimentos}
                    itens={itens}
                    onEscolher={(dente, proc, faces) =>
                      setItens((atual) => {
                        const semVazio = atual.filter(
                          (it, i) => !(i === 0 && it.procedimento.trim() === '' && !it.valor),
                        )
                        return [
                          ...semVazio,
                          faces
                            ? {
                                procedimento: proc.nome,
                                valor: proc.valor || 0,
                                dente,
                                procedimento_id: proc.id,
                                faces: faces.faces,
                                cervical: faces.cervical,
                                classe_black: faces.classeBlack,
                                qtd_faces: qtdFaces(faces.faces, faces.cervical),
                              }
                            : {
                                procedimento: proc.nome,
                                valor: proc.valor || 0,
                                dente,
                                procedimento_id: proc.id,
                              },
                        ]
                      })
                    }
                  />
                }
              />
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
      {avisoTextoLivre}
    </>
  )
}
