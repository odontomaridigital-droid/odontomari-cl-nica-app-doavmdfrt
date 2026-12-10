import React, { useMemo, useState, useEffect } from 'react'
import { Consulta, ClinicaConfig, BloqueioAgenda } from '@/types'
import { consultasService } from '@/services/clinica'
import { generateTimeSlots, addMinutesToTime, formatDateBr } from '@/lib/formatters'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { avisosDaData, sobreposicoesDaConsulta, textoDaSobreposicao } from '@/lib/agendaAvisos'
import { nomesTiposAtendimento } from '@/lib/tiposConsulta'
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
 *
 * VÁRIOS PROCEDIMENTOS (migração 0093): a remarcação não troca o tipo, mas
 * mostra TODOS os procedimentos da consulta — a duração mantida é a total
 * (soma, ou o tempo ajustado na criação) e é ela que define a faixa ocupada.
 *
 * RÁPIDO: nada de rede aqui. A página (AgendaPage) já carrega as consultas e
 * os bloqueios da semana inteira — o diálogo recebe tudo pronto via props e
 * calcula os avisos em memória.
 */
interface PropsDialogRemarcar {
  open: boolean
  consulta: Consulta | null
  config: ClinicaConfig | null
  /** Consultas da semana exibida — a página já tem em memória. */
  consultasSemana: Consulta[]
  /** Bloqueios da semana exibida — a página já tem em memória. */
  bloqueiosSemana: BloqueioAgenda[]
  onOpenChange: (open: boolean) => void
  /** comAviso = caiu em sobreposição / bloqueio / fim de semana (regra 06/12). */
  onSucesso: (consultaAtualizada: Consulta, comAviso: boolean) => void
}

export const DialogRemarcar: React.FC<PropsDialogRemarcar> = ({
  open,
  consulta,
  config,
  consultasSemana,
  bloqueiosSemana,
  onOpenChange,
  onSucesso,
}) => {
  const { toast } = useToast()
  const [novaData, setNovaData] = useState<string>('')
  const [novaHora, setNovaHora] = useState<string>('')
  const [salvando, setSalvando] = useState<boolean>(false)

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

  // A remarcação mantém a duração TOTAL da consulta: com vários tipos ela já é
  // a soma (ou o tempo ajustado à mão), então a faixa ocupada continua sendo
  // medida pela duração total.
  const duracao = consulta?.duracao_minutos || 30
  const horaFim = novaHora ? addMinutesToTime(novaHora, duracao) : ''
  const mudou = consulta
    ? novaData !== (consulta.data || '').slice(0, 10) || novaHora !== consulta.hora_inicio
    : false

  const procedimentos = nomesTiposAtendimento(consulta)

  // Avisos em memória — a MESMA lib usada pelo arrastar (agendaAvisos):
  // sobreposição, dia bloqueado, faixa bloqueada e fim de semana.
  const sobrepostas = useMemo(
    () =>
      novaData && novaHora
        ? sobreposicoesDaConsulta(consultasSemana, novaData, novaHora, horaFim, consulta?.id)
        : [],
    [consultasSemana, novaData, novaHora, horaFim, consulta?.id],
  )

  const avisosDia = useMemo(
    () =>
      novaData && novaHora
        ? avisosDaData(bloqueiosSemana, config, novaData, novaHora, horaFim)
        : [],
    [bloqueiosSemana, config, novaData, novaHora, horaFim],
  )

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
      // Um toast só: quem avisa (com aviso ou sucesso) é a página, no onSucesso.
      onSucesso(atualizada, sobrepostas.length > 0 || avisosDia.length > 0)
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
          {/* Procedimento(s): com mais de um tipo, todos aparecem — é o que diz
              se a duração mantida faz sentido no novo horário. */}
          {consulta && procedimentos && (
            <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                Procedimento(s)
              </p>
              <p className="text-xs text-slate-800 break-words">{procedimentos}</p>
            </div>
          )}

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
