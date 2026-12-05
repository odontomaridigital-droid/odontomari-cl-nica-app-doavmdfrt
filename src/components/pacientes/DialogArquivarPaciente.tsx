import React, { useEffect, useRef, useState } from 'react'
import { Archive, AlertTriangle, Loader2, ArchiveRestore } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog'
import { Consulta, Paciente } from '@/types'
import { formatDateBr } from '@/lib/formatters'

export const SUGESTOES_MOTIVO = [
  'Transferiu de clínica',
  'Desistiu do tratamento',
  'Falecimento',
  'Duplicidade / cadastro errado',
  'Outro',
]

interface Props {
  paciente: Paciente | null
  /** Consultas agendadas/confirmadas do paciente (aviso de consulta futura). */
  consultasFuturas: Consulta[]
  onConfirmar: (motivo: string) => Promise<void>
  onFechar: () => void
}

/**
 * S2 — Arquivamento de paciente (somente administrador): substitui a exclusão.
 * Motivo OBRIGATÓRIO, com sugestões; confirmação digitando o nome do paciente;
 * aviso de que os dados ficam guardados para consulta futura e de consulta
 * futura agendada, se houver.
 */
export const DialogArquivarPaciente: React.FC<Props> = ({
  paciente,
  consultasFuturas,
  onConfirmar,
  onFechar,
}) => {
  const [motivo, setMotivo] = useState('')
  const [outroMotivo, setOutroMotivo] = useState('')
  const [confirmacao, setConfirmacao] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const nomeRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (paciente) {
      setMotivo('')
      setOutroMotivo('')
      setConfirmacao('')
      setErro('')
      setTimeout(() => nomeRef.current?.focus(), 0)
    }
  }, [paciente])

  if (!paciente) return null

  const motivoFinal =
    motivo === 'Outro' ? outroMotivo.trim() : SUGESTOES_MOTIVO.includes(motivo) ? motivo : ''

  const podeConfirmar = motivoFinal.length > 0 && confirmacao.trim() === paciente.nome.trim()

  const confirmar = async () => {
    if (!podeConfirmar || salvando) return
    setSalvando(true)
    setErro('')
    try {
      await onConfirmar(motivoFinal)
      onFechar()
    } catch (err: any) {
      setErro(err?.message || 'Não foi possível arquivar o paciente.')
      setSalvando(false)
    }
  }

  return (
    <Dialog open={!!paciente} onOpenChange={(aberto) => !aberto && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Archive className="w-5 h-5 text-slate-500" />
            Arquivar paciente
          </DialogTitle>
          <DialogDescription className="text-xs">
            Arquivar <span className="font-semibold text-slate-700">{paciente.nome}</span> não apaga
            nada: os dados ficam guardados para consulta futura e o paciente sai das listas comuns
            (busca, agenda, oportunidades). A exclusão de cadastros não existe mais.
          </DialogDescription>
        </DialogHeader>

        {consultasFuturas.length > 0 && (
          <div
            className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900 flex items-start gap-2"
            role="alert"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" aria-hidden="true" />
            <span>
              <span className="font-semibold">Este paciente tem consulta agendada:</span>{' '}
              {consultasFuturas
                .slice(0, 3)
                .map((c) => `${formatDateBr(c.data)} às ${c.hora_inicio.slice(0, 5)}`)
                .join(', ')}
              {consultasFuturas.length > 3 && ` e mais ${consultasFuturas.length - 3}`}. Arquivar
              não cancela a consulta — cancele-a antes, se for o caso.
            </span>
          </div>
        )}

        <div className="space-y-3 py-1">
          <div>
            <Label htmlFor="motivo-arquivamento" className="text-xs">
              Motivo do arquivamento *
            </Label>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {SUGESTOES_MOTIVO.map((sugestao) => (
                <button
                  key={sugestao}
                  type="button"
                  aria-pressed={motivo === sugestao}
                  onClick={() => setMotivo(motivo === sugestao ? '' : sugestao)}
                  className={`text-[11px] px-2.5 py-1 rounded-full border transition-colors ${
                    motivo === sugestao
                      ? 'bg-slate-700 text-white border-slate-700'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
                  }`}
                >
                  {sugestao}
                </button>
              ))}
            </div>
            {motivo === 'Outro' && (
              <Input
                id="motivo-outro"
                value={outroMotivo}
                onChange={(e) => setOutroMotivo(e.target.value)}
                placeholder="Descreva o motivo"
                maxLength={200}
                className="mt-2 text-xs sm:text-sm"
              />
            )}
            {!motivo && (
              <p className="mt-1.5 text-[11px] text-red-600">
                Escolha um motivo — ele fica registrado no log de auditoria.
              </p>
            )}
          </div>

          <div>
            <Label htmlFor="confirmar-nome" className="text-xs">
              Digite <span className="font-semibold">{paciente.nome}</span> para confirmar *
            </Label>
            <Input
              id="confirmar-nome"
              ref={nomeRef}
              value={confirmacao}
              onChange={(e) => setConfirmacao(e.target.value)}
              autoComplete="off"
              placeholder={paciente.nome}
              className="mt-1 text-xs sm:text-sm"
            />
          </div>

          <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-2">
            <ArchiveRestore className="w-3.5 h-3.5 inline mr-1 -mt-0.5 text-slate-400" />
            Depois é possível <span className="font-semibold">desarquivar</span> na aba Arquivados —
            o paciente volta às listas comuns.
          </p>

          {erro && <p className="text-xs text-red-600">{erro}</p>}
        </div>

        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={onFechar} disabled={salvando}>
            Cancelar
          </Button>
          <Button
            type="button"
            onClick={confirmar}
            disabled={!podeConfirmar || salvando}
            className="bg-slate-700 hover:bg-slate-800 text-white"
          >
            {salvando ? (
              <>
                <Loader2 className="w-4 h-4 mr-1 animate-spin" /> Arquivando...
              </>
            ) : (
              <>
                <Archive className="w-4 h-4 mr-1.5" /> Arquivar
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
