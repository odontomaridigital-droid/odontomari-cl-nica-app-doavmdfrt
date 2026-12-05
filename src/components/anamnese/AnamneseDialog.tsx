import React, { useState, useEffect } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { FileHeart } from 'lucide-react'
import { AnamneseFormFields } from '@/components/anamnese/AnamneseFormFields'
import { anamnesesService, anamneseModelosService } from '@/services/clinica'
import { Anamnese, AnamneseModelo } from '@/types'
import {
  ANAMNESE_SECOES,
  AnamneseSecao,
  MODELO_ANAMNESE,
  RespostasAnamnese,
  respostasVazias,
  respostasVaziasPara,
  normalizarRespostas,
} from '@/lib/anamneseModelo'
import { formatDateBr } from '@/lib/formatters'
import { DialogAssinatura } from '@/components/assinatura/DialogAssinatura'
import { AssinaturaView } from '@/components/assinatura/AssinaturaView'
import { montarAssinatura, salvarAssinatura } from '@/services/assinaturas'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { PenLine } from 'lucide-react'

interface AnamneseDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  pacienteId: string
  pacienteNome: string
  /** Anamnese a editar; ausente = nova anamnese */
  anamnese?: Anamnese | null
  autorId?: string
  onSaved: () => void
  onError: (title: string, message: string) => void
}

/** Diálogo de criação/edição de anamnese com o modelo padrão embutido no app */
export const AnamneseDialog: React.FC<AnamneseDialogProps> = ({
  open,
  onOpenChange,
  pacienteId,
  pacienteNome,
  anamnese,
  autorId,
  onSaved,
  onError,
}) => {
  const { user } = useAuth()
  const { toast } = useToast()
  const isEdicao = Boolean(anamnese)
  // Assinatura capturada, pronta para ir junto no create/update
  const [assinatura, setAssinatura] = useState<string | null>(null)
  // Diálogo de assinatura aberto (a assinatura vai junto no salvar)
  const [assinando, setAssinando] = useState<boolean>(false)
  const [dataPreenchimento, setDataPreenchimento] = useState<string>(
    new Date().toISOString().split('T')[0],
  )
  const [respostas, setRespostas] = useState<RespostasAnamnese>(respostasVazias())
  const [saving, setSaving] = useState<boolean>(false)
  /** Seções do modelo ativo (do banco); cai no modelo embutido se não houver */
  const [secoes, setSecoes] = useState<AnamneseSecao[]>(ANAMNESE_SECOES)
  const [modeloAtivo, setModeloAtivo] = useState<AnamneseModelo | null>(null)

  useEffect(() => {
    if (!open) return
    if (anamnese) {
      setRespostas(normalizarRespostas(anamnese.respostas))
      setDataPreenchimento((anamnese.data || '').split('T')[0].split(' ')[0])
    } else {
      setRespostas(respostasVazias())
      setDataPreenchimento(new Date().toISOString().split('T')[0])
    }
  }, [open, anamnese])

  // Carrega o modelo de anamnese padrão da clínica (editável em Configurações)
  useEffect(() => {
    if (!open) return
    let vivo = true
    anamneseModelosService
      .getPadrao()
      .then((modelo) => {
        if (!vivo) return
        setModeloAtivo(modelo)
        const doBanco = modelo?.secoes
        if (Array.isArray(doBanco) && doBanco.length > 0) {
          setSecoes(doBanco as AnamneseSecao[])
          if (!anamnese) setRespostas(respostasVaziasPara(doBanco as AnamneseSecao[]))
        } else {
          setSecoes(ANAMNESE_SECOES)
        }
      })
      .catch(() => {
        if (vivo) setSecoes(ANAMNESE_SECOES)
      })
    return () => {
      vivo = false
    }
  }, [open, anamnese])

  const setResposta = (questaoId: string, valor: RespostasAnamnese[string]) => {
    setRespostas((prev) => ({ ...prev, [questaoId]: valor }))
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      // Assinatura do paciente (Item 1): vai no mesmo registro da anamnese
      const dadosAssinatura = assinatura
        ? montarAssinatura(assinatura, pacienteNome, user?.id)
        : null

      // 1. Grava a anamnese primeiro: sem o id do registro não há onde
      // anexar a assinatura (nem log de auditoria com registro_id).
      let idSalvo = anamnese?.id || ''
      if (isEdicao && anamnese) {
        await anamnesesService.update(anamnese.id, {
          respostas,
          data: dataPreenchimento,
        } as never)
      } else {
        const criada = await anamnesesService.create({
          paciente: pacienteId,
          autor: autorId,
          modelo: modeloAtivo?.id || MODELO_ANAMNESE.id,
          respostas,
          data: dataPreenchimento,
        } as never)
        idSalvo = criada?.id || ''
      }
      // 2. Depois anexa a assinatura ao registro salvo (Item 1).
      if (dadosAssinatura && idSalvo) {
        try {
          await salvarAssinatura(
            'anamneses',
            idSalvo,
            dadosAssinatura,
            `Assinatura do paciente capturada ao finalizar a anamnese (${pacienteNome})`,
          )
        } catch {
          // A anamnese já está salva; a assinatura pode ser reaplicada ao editar.
        }
      }
      onSaved()
      onOpenChange(false)
      setAssinatura(null)
    } catch (err: any) {
      onError(isEdicao ? 'Erro ao salvar anamnese' : 'Erro ao criar anamnese', err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col p-0 gap-0">
        <DialogHeader className="p-4 pb-3 border-b border-slate-100">
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
            <FileHeart className="w-5 h-5 text-marca-vermelho" />
            {isEdicao ? 'Editar Anamnese' : 'Nova Anamnese'}
          </DialogTitle>
          <DialogDescription className="text-xs">
            Paciente: {pacienteNome} • Modelo: {modeloAtivo?.nome || MODELO_ANAMNESE.nome}
            {isEdicao && anamnese?.data ? ` • Original: ${formatDateBr(anamnese.data)}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4 min-h-0">
          <div>
            <Label htmlFor="anamnese_data" className="text-xs">
              Data de Preenchimento *
            </Label>
            <Input
              id="anamnese_data"
              type="date"
              value={dataPreenchimento}
              onChange={(e) => setDataPreenchimento(e.target.value)}
              className="mt-1 w-40 text-xs sm:text-sm"
            />
          </div>

          <AnamneseFormFields respostas={respostas} onChange={setResposta} secoes={secoes} />
        </div>

        {/* Assinatura já capturada (ex.: reabrindo após assinar) */}
        {assinatura && <AssinaturaView imagem={assinatura} nomePaciente={pacienteNome} />}

        <DialogFooter className="p-4 pt-3 border-t border-slate-100 gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancelar
          </Button>
          <Button
            variant="outline"
            onClick={() => setAssinando(true)}
            className="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
            disabled={saving}
          >
            <PenLine className="w-4 h-4 mr-1.5" />
            {assinatura ? 'Assinar de novo' : 'Assinatura do paciente'}
          </Button>
          <Button
            onClick={handleSave}
            className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
            disabled={saving}
          >
            {saving ? 'Salvando...' : isEdicao ? 'Salvar Alterações' : 'Salvar Anamnese'}
          </Button>
        </DialogFooter>
      </DialogContent>

      {/* Assinatura em tela antes de salvar a anamnese */}
      <DialogAssinatura
        open={assinando}
        onOpenChange={setAssinando}
        tituloDocumento="Anamnese"
        pacienteNome={pacienteNome}
        salvando={false}
        onConfirmar={(imagem) => {
          setAssinatura(imagem)
          setAssinando(false)
          toast({
            title: 'Assinatura capturada',
            description: 'Será anexada ao salvar a anamnese.',
          })
        }}
      />
    </Dialog>
  )
}
