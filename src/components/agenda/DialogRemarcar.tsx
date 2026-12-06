import React, { useEffect, useMemo, useState } from 'react'
import { Consulta, ClinicaConfig } from '@/types'
import { consultasService, bloqueiosService } from '@/services/clinica'
import { generateTimeSlots, addMinutesToTime, formatDateBr, isWeekend } from '@/lib/formatters'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { FaixaOcupada, sobrepostasNaFaixa, textoDaSobreposicao } from '@/lib/agendaSobreposicao'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { ptBR } from 'date-fns/locale'
import { Calendar as CalendarIcon, AlertTriangle } from 'lucide-react'

/**
 * C3 — Remarcar consulta: escolhe nova data e hora (grade vinda das
 * configurações da clínica) e grava pela MESMA consulta (mesmo id), sem
 * tocar no status — histórico de faltas em Oportunidades fica intacto.
 *
 * Nenhum bloqueio de agenda impede remarcar (regra do dono, 06/12/2026):
 * dia bloqueado, faixa bloqueada, fim de semana e sobreposição aparecem como
 * aviso, a recepção confirma e grava, e o servidor (hook c3_c4_agenda)
 * registra o motivo no log de auditoria.
 */
interface PropsDialogRemarcar {
  open: boolean
  consulta: Consulta | null
  config: ClinicaConfig | null
  onOpenChange: (open: boolean) => void
  onSucesso: (consultaAtualizada: Consulta) => void
}

/** "08:30" -> 510. Null quando não é hora válida. */
function minutos(h?: string | null): number | null {
  if (!h) return null
  const partes = String(h).split(':')
  if (partes.length < 2) return null
  const hh = Number(partes[0])
  const mm = Number(partes[1])
  if (isNaN(hh) || isNaN(mm)) return null
  return hh * 60 + mm
}

export const DialogRemarcar: React.FC<PropsDialogRemarcar> = ({
  open,
  consulta,
  config,
  onOpenChange,
  onSucesso,
}) => {
  const { toast } = useToast()
  const [novaData, setNovaData] = useState<string>('')
  const [novaHora, setNovaHora] = useState<string>('')
  const [salvando, setSalvando] = useState<boolean>(false)
  const [consultasDoDia, setConsultasDoDia] = useState<FaixaOcupada[]>([])
  /** Avisos de agenda da nova data (dia bloqueado, faixa bloqueada, fim de semana). */
  const [avisosDia, setAvisosDia] = useState<string[]>([])

  useEffect(() => {
    if (open && consulta) {
      setNovaData((consulta.data || '').slice(0, 10))
      setNovaHora(consulta.hora_inicio || '')
    }
  }, [open, consulta])

  const horarios = useMemo(
    () =>
      generateTimeSlots(
        config?.horario_inicio || '08:00',
        config?.horario_fim || '18:00',
        config?.intervalo_minutos || 30,
      ),
    [config],
  )

  const duracao = consulta?.duracao_minutos || 30
  const horaFim = novaHora ? addMinutesToTime(novaHora, duracao) : ''
  const mudou = consulta
    ? novaData !== (consulta.data || '').slice(0, 10) || novaHora !== consulta.hora_inicio
    : false

  // Quem já está marcado na data escolhida — alimenta o aviso de sobreposição.
  useEffect(() => {
    let cancelado = false
    if (!open || !novaData) {
      setConsultasDoDia([])
      return
    }
    consultasService
      .getByDate(novaData)
      .then((lista) => {
        if (cancelado) return
        setConsultasDoDia(
          lista.map((c) => ({
            id: c.id,
            hora_inicio: c.hora_inicio,
            hora_fim: c.hora_fim,
            status: c.status,
            pacienteNome: c.expand?.paciente?.nome,
          })),
        )
      })
      .catch(() => {
        if (!cancelado) setConsultasDoDia([])
      })
    return () => {
      cancelado = true
    }
  }, [open, novaData])

  const sobrepostas = useMemo(
    () => sobrepostasNaFaixa(consultasDoDia, novaHora, horaFim, consulta?.id),
    [consultasDoDia, novaHora, horaFim, consulta?.id],
  )

  // Avisos da nova data: dia bloqueado, faixa bloqueada e fim de semana.
  // Nada impede a remarcação — só avisa (regra do dono, 06/12/2026).
  useEffect(() => {
    let cancelado = false
    if (!open || !novaData) {
      setAvisosDia([])
      return
    }
    bloqueiosService
      .getByDate(novaData)
      .then((lista) => {
        if (cancelado) return
        const avisos: string[] = []
        const ini = minutos(novaHora)
        const fim = minutos(horaFim)
        for (const b of lista) {
          if (b.tipo === 'desbloqueio_fds') continue
          if (b.dia_inteiro) {
            avisos.push(
              `Dia ${formatDateBr(novaData)} está bloqueado${b.motivo ? ` (${b.motivo})` : ''}.`,
            )
            break
          }
          const bIni = minutos(b.hora_inicio)
          const bFim = minutos(b.hora_fim)
          if (ini !== null && fim !== null && bIni !== null && bFim !== null) {
            if (ini < bFim && bIni < fim) {
              avisos.push(
                `Horário dentro do bloqueio das ${b.hora_inicio} às ${b.hora_fim}${b.motivo ? ` (${b.motivo})` : ''}.`,
              )
            }
          }
        }
        if (isWeekend(novaData) && (config?.bloquear_fins_de_semana ?? true)) {
          avisos.push('É fim de semana — a clínica atende em fim de semana só por exceção.')
        }
        setAvisosDia(avisos)
      })
      .catch(() => {
        if (!cancelado) setAvisosDia([])
      })
    return () => {
      cancelado = true
    }
  }, [open, novaData, novaHora, horaFim, config])

  const remarcar = async () => {
    if (!consulta || !novaData || !novaHora) return
    setSalvando(true)
    try {
      // Mantém id e status — o update só leva data/hora: a remarcação NUNCA
      // vira "faltou"/"desmarcou", preservando o histórico do paciente.
      const atualizada = await consultasService.update(consulta.id, {
        data: `${novaData} 00:00:00.000Z`,
        hora_inicio: novaHora,
        hora_fim: horaFim,
      })
      if (sobrepostas.length > 0 || avisosDia.length > 0) {
        toast({
          title: 'Consulta remarcada (com aviso de agenda)',
          description: `Ficou em ${novaHora} às ${horaFim}. O aviso ficou registrado no log de auditoria.`,
        })
      }
      onSucesso(atualizada)
    } catch (err: any) {
      toast({
        title: 'Não foi possível remarcar',
        description: getErrorMessage(err),
        variant: 'destructive',
      })
    } finally {
      setSalvando(false)
    }
  }

  const temAviso = avisosDia.length > 0 || sobrepostas.length > 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Remarcar consulta</DialogTitle>
          <DialogDescription>
            {consulta && (
              <span>
                Escolha a nova data e horário. O id e o status da consulta são mantidos — o
                histórico do paciente não é alterado.
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="space-y-1.5">
            <Label htmlFor="remarcar-data">Nova data</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  id="remarcar-data"
                  variant="outline"
                  className="w-full justify-start font-normal"
                >
                  <CalendarIcon className="w-4 h-4 mr-2 text-marca-vermelho" />
                  {novaData ? formatDateBr(novaData) : 'Escolher data'}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  locale={ptBR}
                  selected={novaData ? new Date(`${novaData}T12:00:00`) : undefined}
                  defaultMonth={novaData ? new Date(`${novaData}T12:00:00`) : undefined}
                  onSelect={(d) => {
                    if (d) {
                      const chave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
                      setNovaData(chave)
                    }
                  }}
                  autoFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="remarcar-hora">Novo horário</Label>
            <Select value={novaHora} onValueChange={setNovaHora}>
              <SelectTrigger id="remarcar-hora" className="w-full">
                <SelectValue placeholder="Escolher horário" />
              </SelectTrigger>
              <SelectContent className="max-h-60">
                {horarios.map((h) => (
                  <SelectItem key={h} value={h}>
                    {h}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {novaData && novaHora && (
            <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
              Nova marcação: <strong>{formatDateBr(novaData)}</strong> das {novaHora} às {horaFim} (
              {duracao} min)
            </p>
          )}

          {avisosDia.length > 0 && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 space-y-1">
              <p className="text-[11px] text-amber-900 font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                Aviso de agenda
              </p>
              {avisosDia.map((a) => (
                <p key={a} className="text-[11px] text-amber-900 pl-5">
                  {a}
                </p>
              ))}
              <p className="text-[11px] text-amber-900 pl-5">
                É só um aviso: a remarcação pode ser confirmada e fica registrada no log.
              </p>
            </div>
          )}

          {sobrepostas.length > 0 && (
            <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2">
              <p className="text-[11px] text-amber-900 flex items-start gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>
                  <strong className="font-semibold">Sobreposição de horário:</strong> já existe
                  atendimento de <strong>{textoDaSobreposicao(sobrepostas)}</strong>. É só um aviso:
                  pode remarcar para o mesmo horário se for encaixe ou outra cadeira.
                </span>
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={salvando}>
            Cancelar
          </Button>
          <Button
            className={
              temAviso
                ? 'bg-amber-600 hover:bg-amber-700 text-white'
                : 'bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white'
            }
            onClick={remarcar}
            disabled={salvando || !novaData || !novaHora || !mudou}
          >
            {salvando
              ? 'Remarcando...'
              : temAviso
                ? 'Remarcar assim mesmo'
                : 'Confirmar remarcação'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
