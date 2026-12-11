import React, { forwardRef, useImperativeHandle, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { FileHeart } from 'lucide-react'
import { AnamneseRespostasView } from '@/components/anamnese/AnamneseRespostasView'
import { AssinaturaView } from '@/components/assinatura/AssinaturaView'
import { AnamneseDialog } from '@/components/anamnese/AnamneseDialog'
import { Anamnese } from '@/types'
import { formatDateBr } from '@/lib/formatters'
import { MenuAcoesRegistro } from '@/components/prontuario/MenuAcoesRegistro'
import { DialogConfirmarExclusao } from '@/components/prontuario/DialogConfirmarExclusao'
import { anamnesesService } from '@/services/clinica'

interface AnamneseTabProps {
  anamneses: Anamnese[]
  isAdmin: boolean
  pacienteId: string
  pacienteNome: string
  autorId?: string
  onSaved: () => void
  onError: (title: string, message: string) => void
  onViewError: (title: string, message: string) => void
}

export interface AnamneseTabHandle {
  abrirNovo: () => void
}

/** Aba "Anamnese" da ficha do paciente: histórico de anamneses.
    A ação "nova anamnese" mora na barra fixa, ao lado do label — um único
    botão por seção (pedido da usuária); a aba expõe abrirNovo por ref. */
export const AnamneseTab = forwardRef<AnamneseTabHandle, AnamneseTabProps>(
  (
    { anamneses, isAdmin, pacienteId, pacienteNome, autorId, onSaved, onError, onViewError },
    ref,
  ) => {
    const [dialogOpen, setDialogOpen] = useState<boolean>(false)
    const [emEdicao, setEmEdicao] = useState<Anamnese | null>(null)
    const [visualizando, setVisualizando] = useState<Anamnese | null>(null)
    // Exclusão lógica (mig 0098): confirmação própria + rastro de quem/quando.
    const [paraExcluir, setParaExcluir] = useState<Anamnese | null>(null)
    const [excluindo, setExcluindo] = useState<boolean>(false)

    const abrirNova = () => {
      if (!isAdmin) {
        onError(
          'Acesso Restrito',
          'Apenas o dentista / administrador pode preencher anamneses. A recepção tem acesso somente de leitura.',
        )
        return
      }
      setEmEdicao(null)
      setDialogOpen(true)
    }

    const abrirEdicao = (anamnese: Anamnese) => {
      if (!isAdmin) {
        onError(
          'Acesso Restrito',
          'Apenas o dentista / administrador pode editar anamneses. A recepção tem acesso somente de leitura.',
        )
        return
      }
      setEmEdicao(anamnese)
      setDialogOpen(true)
    }

    const handleExcluir = async () => {
      if (!paraExcluir) return
      setExcluindo(true)
      try {
        await anamnesesService.excluir(paraExcluir.id)
        setParaExcluir(null)
        onSaved()
      } catch (err) {
        onError('Erro ao excluir anamnese', err instanceof Error ? err.message : 'Tente novamente.')
      } finally {
        setExcluindo(false)
      }
    }

    useImperativeHandle(ref, () => ({ abrirNovo: abrirNova }), [abrirNova])

    const handleSaved = () => {
      setDialogOpen(false)
      setEmEdicao(null)
      onSaved()
    }

    return (
      <div className="space-y-4">
        {anamneses.length === 0 ? (
          <Card className="border-dashed border-2 border-slate-200 shadow-none text-center p-8 bg-white">
            <FileHeart className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h3 className="font-medium text-slate-700 text-sm">Nenhuma anamnese registrada</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              {isAdmin
                ? 'Preencha a primeira anamnese deste paciente usando o modelo odontológico da clínica.'
                : 'Nenhuma anamnese registrada pelo dentista até o momento.'}
            </p>
          </Card>
        ) : (
          <>
            <p className="text-xs text-slate-500">
              {anamneses.length} anamnese{anamneses.length > 1 ? 's' : ''} no histórico deste
              paciente
            </p>

            <div className="space-y-3">
              {anamneses.map((anm) => (
                <Card key={anm.id} className="border-slate-200 shadow-sm bg-white">
                  <CardHeader className="p-4 pb-2 border-b border-slate-100 flex flex-row items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Badge className="bg-marca-vermelho-claro text-marca-vermelho-escuro hover:bg-marca-vermelho-claro text-xs">
                        {formatDateBr(anm.data)}
                      </Badge>
                      <Badge
                        variant="outline"
                        className="text-[11px] text-slate-500 border-slate-300"
                      >
                        Anamnese Odontológica
                      </Badge>
                    </div>
                    <span className="text-[11px] text-slate-400 font-medium">
                      Preenchida por {anm.expand?.autor?.name || 'Dentista'}
                    </span>
                  </CardHeader>
                  <CardContent className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        Ficha de anamnese completa
                      </p>
                      <p className="text-xs text-slate-500">
                        {anm.expand?.autor?.name
                          ? `Registrada por ${anm.expand.autor.name}`
                          : 'Autor não registrado'}
                        {' • '}
                        Última atualização: {formatDateBr(anm.updated || anm.created || anm.data)}
                      </p>
                      {/* Rastro de edição (mig 0098): quem/quando editou por último */}
                      {(anm as unknown as { editada_em?: string }).editada_em && (
                        <p className="text-[11px] text-slate-400">
                          Editada por{' '}
                          {(anm.expand as unknown as Record<string, { name?: string }> | undefined)
                            ?.editada_por?.name || 'dentista'}{' '}
                          em{' '}
                          {formatDateBr(
                            String((anm as unknown as { editada_em?: string }).editada_em),
                          )}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-xs h-8"
                        onClick={() => {
                          if (!anm.respostas || typeof anm.respostas !== 'object') {
                            onViewError(
                              'Anamnese sem respostas',
                              'Este registro de anamnese não possui respostas para exibir.',
                            )
                            return
                          }
                          setVisualizando(anm)
                        }}
                      >
                        Ver Respostas
                      </Button>
                      {/* Editar + Excluir por registro (só admin; recepção não vê o menu) */}
                      {isAdmin && (
                        <MenuAcoesRegistro
                          editar
                          excluir
                          onEditar={() => abrirEdicao(anm)}
                          onExcluir={() => setParaExcluir(anm)}
                        />
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}

        {/* Formulário de nova/edição de anamnese (Admin) */}
        <AnamneseDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          pacienteId={pacienteId}
          pacienteNome={pacienteNome}
          anamnese={emEdicao}
          autorId={autorId}
          onSaved={handleSaved}
          onError={onError}
        />

        {/* Confirmação de exclusão — sempre com texto de rastro */}
        <DialogConfirmarExclusao
          open={Boolean(paraExcluir)}
          nomeRegistro={paraExcluir ? `anamnese de ${formatDateBr(paraExcluir.data)}` : undefined}
          rotuloAcao="Excluir"
          descricaoRastro="A anamnese sai da lista, mas fica guardada com o registro de quem excluiu e quando."
          carregando={excluindo}
          onConfirmar={handleExcluir}
          onCancelar={() => setParaExcluir(null)}
        />

        {/* Visualização somente-leitura das respostas */}
        <Dialog open={Boolean(visualizando)} onOpenChange={(o) => !o && setVisualizando(null)}>
          <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col p-0 gap-0">
            <DialogHeader className="p-4 pb-3 border-b border-slate-100">
              <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
                <FileHeart className="w-5 h-5 text-marca-vermelho" />
                Anamnese de {formatDateBr(visualizando?.data)}
              </DialogTitle>
              <DialogDescription className="text-xs">
                Paciente: {pacienteNome} • Preenchida por{' '}
                {visualizando?.expand?.autor?.name || 'Dentista'}
              </DialogDescription>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto px-4 py-3 min-h-0">
              <AnamneseRespostasView respostas={visualizando?.respostas || {}} />
              {/* Assinatura gravada quando o paciente finalizou a anamnese */}
              <AssinaturaView
                imagem={visualizando?.assinatura_imagem}
                data={visualizando?.assinatura_data}
                nomePaciente={visualizando?.assinatura_paciente}
                nomeRegistradoPor={visualizando?.expand?.assinatura_por?.name}
              />
            </div>
          </DialogContent>
        </Dialog>
      </div>
    )
  },
)
