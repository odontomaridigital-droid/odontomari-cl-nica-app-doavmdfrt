import React, { useEffect, useState } from 'react'
import { Loader2, FileText, Clock, MapPin, StickyNote } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Consulta, Prontuario } from '@/types'
import { prontuariosService } from '@/services/clinica'
import { formatDateBr } from '@/lib/formatters'
import { ROTULO_STATUS_CONSULTA } from '@/lib/rotulosConsulta'
import { nomesTiposAtendimento } from '@/lib/tiposConsulta'

interface DialogConsultaRealizadaProps {
  consulta: Consulta | null
  onFechar: () => void
}

const rotuloStatus = (status: string) =>
  (ROTULO_STATUS_CONSULTA as Record<string, string>)[status] || status

/**
 * DialogConsultaRealizada — "a consulta como foi".
 * Aberta ao tocar na data do último atendimento na lista de pacientes.
 * Mostra o prontuário vinculado à consulta (procedimentos, anotações, dente
 * trabalhado); sem prontuário, mostra os dados da própria consulta.
 */
export const DialogConsultaRealizada: React.FC<DialogConsultaRealizadaProps> = ({
  consulta,
  onFechar,
}) => {
  const [prontuario, setProntuario] = useState<Prontuario | null>(null)
  const [carregando, setCarregando] = useState(false)

  useEffect(() => {
    setProntuario(null)
    if (!consulta) return
    let vivo = true
    setCarregando(true)
    prontuariosService
      .getByConsulta(consulta.id)
      .then((lista) => {
        if (vivo) setProntuario(lista[0] || null)
      })
      .catch(() => {
        /* sem prontuário vinculado: mostra só a consulta */
      })
      .finally(() => {
        if (vivo) setCarregando(false)
      })
    return () => {
      vivo = false
    }
  }, [consulta])

  return (
    <Dialog open={!!consulta} onOpenChange={(open) => !open && onFechar()}>
      <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <FileText className="w-5 h-5 text-marca-vermelho" />
            Consulta realizada — {consulta ? formatDateBr(consulta.data) : ''}
          </DialogTitle>
          <DialogDescription className="text-xs">
            {consulta?.expand?.paciente?.nome
              ? `Paciente: ${consulta.expand.paciente.nome}.`
              : 'Atendimento registrado.'}{' '}
            {prontuario
              ? 'Registro do prontuário deste atendimento.'
              : carregando
                ? 'Buscando o registro no prontuário...'
                : 'Sem prontuário vinculado — dados da consulta.'}
          </DialogDescription>
        </DialogHeader>

        {carregando && (
          <div className="space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-16 w-full" />
          </div>
        )}

        {!carregando && prontuario && (
          <div className="space-y-3 text-sm">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Procedimentos realizados
              </p>
              <p className="text-sm text-slate-800 whitespace-pre-wrap break-words">
                {prontuario.procedimentos || '—'}
              </p>
            </div>
            {prontuario.dente_regiao && (
              <div className="flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-marca-vermelho mt-0.5 shrink-0" />
                <p className="text-xs text-slate-700">
                  <span className="font-medium">Dente / região:</span> {prontuario.dente_regiao}
                </p>
              </div>
            )}
            {prontuario.anotacoes && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
                  <StickyNote className="w-3.5 h-3.5 text-marca-vermelho" />
                  Anotações do atendimento
                </p>
                <p className="text-xs text-slate-700 whitespace-pre-wrap break-words mt-0.5">
                  {prontuario.anotacoes}
                </p>
              </div>
            )}
            {prontuario.retorno_data && !prontuario.retorno_cumprido && (
              <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-1.5">
                Retorno agendado para {formatDateBr(prontuario.retorno_data)} (ainda pendente).
              </p>
            )}
          </div>
        )}

        {!carregando && !prontuario && consulta && (
          <div className="space-y-2.5 text-sm">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="outline" className="text-[11px]">
                {rotuloStatus(consulta.status)}
              </Badge>
              {nomesTiposAtendimento(consulta) && (
                <span className="text-xs text-slate-700 font-medium">
                  {nomesTiposAtendimento(consulta)}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-slate-700">
              <Clock className="w-3.5 h-3.5 text-marca-vermelho" />
              {consulta.hora_inicio}
              {consulta.hora_fim ? ` às ${consulta.hora_fim}` : ''}
              {consulta.duracao_minutos ? ` (${consulta.duracao_minutos} min)` : ''}
            </div>
            {consulta.observacoes && (
              <p className="text-xs text-slate-700 whitespace-pre-wrap break-words border border-slate-100 bg-slate-50 rounded-md p-2">
                {consulta.observacoes}
              </p>
            )}
            <p className="text-[11px] text-slate-400">
              Nenhum registro de prontuário foi criado para esta consulta.
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
