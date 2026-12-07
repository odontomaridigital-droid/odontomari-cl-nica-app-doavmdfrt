import React, { useMemo, useState, useEffect } from 'react'
import { Consulta, ClinicaConfig, BloqueioAgenda, TipoAtendimento } from '@/types'
import { consultasService } from '@/services/clinica'
import { generateTimeSlots, addMinutesToTime, formatDateBr } from '@/lib/formatters'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { avisosDaData, sobreposicoesDaConsulta, textoDaSobreposicao } from '@/lib/agendaAvisos'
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
import { Input } from '@/components/ui/input'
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
 * Editar consulta — a tela única de "mudar o agendamento": procedimento (tipo
 * de atendimento), duração em minutos, data e horário. Completa a remarcação
 * (C3), que só muda dia/hora: aqui dá para transformar uma consulta de 30 min
 * em uma de 120 min, ou trocar o procedimento inteiro.
 *
 * Regras herdadas da remarcação, SEM mudança:
 *  - Nada de bloqueio recusa (regra do dono, 06/12/2026): dia bloqueado, faixa
 *    bloqueada, fim de semana e sobreposição aparecem como aviso, a recepção
 *    confirma e grava, e o servidor (hook c3_c4_agenda) registra o motivo no
 *    log de auditoria. Só data/hora inválida é recusada.
 *  - Update na MESMA consulta (mesmo id, mesmo status) — o histórico de faltas
 *    em Oportunidades fica intacto.
 *  - RÁPIDO: nada de rede na abertura — a página já tem consultas e bloqueios
 *    da semana em memória, e a lista de tipos de atendimento chega pronta via
 *    props. O toast único é disparado pela página (onSucesso), nunca aqui.
 *
 * A recepção pode editar (a permissão é da tela, não do cargo).
 */
interface PropsDialogEditarConsulta {
  open: boolean
  consulta: Consulta | null
  config: ClinicaConfig | null
  /** Tipos de atendimento ativos — a página já carrega. */
  tipos: TipoAtendimento[]
  /** Consultas da semana exibida — a página já tem em memória. */
  consultasSemana: Consulta[]
  /** Bloqueios da semana exibida — a página já tem em memória. */
  bloqueiosSemana: BloqueioAgenda[]
  onOpenChange: (open: boolean) => void
  /** comAviso = caiu em sobreposição / bloqueio / fim de semana (regra 06/12). */
  onSucesso: (consultaAtualizada: Consulta, comAviso: boolean) => void
}

export const DialogEditarConsulta: React.FC<PropsDialogEditarConsulta> = ({
  open,
  consulta,
  config,
  tipos,
  consultasSemana,
  bloqueiosSemana,
  onOpenChange,
  onSucesso,
}) => {
  const { toast } = useToast()
  const [novoTipoId, setNovoTipoId] = useState<string>('')
  const [duracaoMinutos, setDuracaoMinutos] = useState<string>('30')
  const [novaData, setNovaData] = useState<string>('')
  const [novaHora, setNovaHora] = useState<string>('')
  const [salvando, setSalvando] = useState<boolean>(false)

  useEffect(() => {
    if (open && consulta) {
      setNovoTipoId(consulta.tipo_atendimento || '')
      setDuracaoMinutos(String(consulta.duracao_minutos || 30))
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

  const duracao = Math.max(5, parseInt(duracaoMinutos, 10) || 0)
  const horaFim = novaHora && duracao > 0 ? addMinutesToTime(novaHora, duracao) : ''

  /** Ao trocar o procedimento, a duração dele preenche sozinha (como no novo agendamento) */
  const trocarTipo = (tipoId: string) => {
    setNovoTipoId(tipoId)
    const tipo = tipos.find((t) => t.id === tipoId)
    if (tipo?.duracao_minutos) {
      setDuracaoMinutos(String(tipo.duracao_minutos))
    }
  }

  const mudou = consulta
    ? novoTipoId !== (consulta.tipo_atendimento || '') ||
      duracao !== (consulta.duracao_minutos || 30) ||
      novaData !== (consulta.data || '').slice(0, 10) ||
      novaHora !== consulta.hora_inicio
    : false

  // Avisos em memória — a MESMA lib da remarcação e do arrastar (agendaAvisos):
  // sobreposição, dia bloqueado, faixa bloqueada e fim de semana. Nada impede a
  // edição — só avisa (regra do dono, 06/12/2026).
  const sobrepostas = useMemo(
    () =>
      novaData && novaHora && horaFim
        ? sobreposicoesDaConsulta(consultasSemana, novaData, novaHora, horaFim, consulta?.id)
        : [],
    [consultasSemana, novaData, novaHora, horaFim, consulta?.id],
  )

  const avisosDia = useMemo(
    () =>
      novaData && novaHora && horaFim
        ? avisosDaData(bloqueiosSemana, config, novaData, novaHora, horaFim)
        : [],
    [bloqueiosSemana, config, novaData, novaHora, horaFim],
  )

  const tipoEscolhido = tipos.find((t) => t.id === novoTipoId)

  const salvar = async () => {
    if (!consulta || !novaData || !novaHora || duracao <= 0) return
    setSalvando(true)
    try {
      // Update na mesma consulta: id e status preservados — editar nunca vira
      // falta nem cancelamento, o histórico do paciente fica intacto.
      const dados: Partial<Consulta> = {
        duracao_minutos: duracao,
        hora_fim: horaFim,
      }
      if (novoTipoId && novoTipoId !== consulta.tipo_atendimento) {
        dados.tipo_atendimento = novoTipoId
      }
      if (novaData !== (consulta.data || '').slice(0, 10) || novaHora !== consulta.hora_inicio) {
        dados.data = `${novaData} 00:00:00.000Z`
        dados.hora_inicio = novaHora
      }
      const atualizada = await consultasService.update(consulta.id, dados)
      // Um toast só: quem avisa (com aviso ou sucesso) é a página, no onSucesso.
      onSucesso(atualizada, sobrepostas.length > 0 || avisosDia.length > 0)
    } catch (err: any) {
      toast({
        title: 'Não foi possível salvar a edição',
        description: getErrorMessage(err),
        variant: 'destructive',
      })
    } finally {
      setSalvando(false)
    }
  }

  const temAviso = avisosDia.length > 0 || sobrepostas.length > 0
  const minutosTemErro = duracaoMinutos.trim() !== '' && (isNaN(duracao) || duracao <= 0)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Editar consulta</DialogTitle>
          <DialogDescription>
            {consulta && (
              <span>
                Mude o procedimento, a duração ou o horário da MESMA consulta — o status e o
                histórico do paciente não são alterados.
              </span>
            )}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div className="space-y-1.5">
            <Label htmlFor="editar-tipo">Procedimento / tipo de atendimento</Label>
            <Select value={novoTipoId} onValueChange={trocarTipo}>
              <SelectTrigger id="editar-tipo" className="w-full">
                <SelectValue placeholder="Escolher procedimento" />
              </SelectTrigger>
              <SelectContent className="max-h-60">
                {tipos.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.nome} · {t.duracao_minutos} min
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="editar-duracao">Duração (minutos)</Label>
              <Input
                id="editar-duracao"
                type="number"
                inputMode="numeric"
                min={5}
                step={5}
                value={duracaoMinutos}
                onChange={(e) => setDuracaoMinutos(e.target.value)}
                aria-invalid={minutosTemErro}
                className={minutosTemErro ? 'border-red-400' : undefined}
              />
              {minutosTemErro && (
                <p className="text-[11px] text-red-600">
                  Minutos precisam ser um número maior que 0
                </p>
              )}
            </div>
            <div className="flex items-end">
              <p className="text-xs text-slate-600 pb-2">
                {novaHora && duracao > 0 ? (
                  <>
                    {novaHora} às {horaFim}
                  </>
                ) : (
                  'Escolha o horário'
                )}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="editar-data">Data</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  id="editar-data"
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
            <Label htmlFor="editar-hora">Horário</Label>
            <Select value={novaHora} onValueChange={setNovaHora}>
              <SelectTrigger id="editar-hora" className="w-full">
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
              Ficará assim: <strong>{tipoEscolhido?.nome || 'procedimento atual'}</strong> em{' '}
              <strong>{formatDateBr(novaData)}</strong>, das {novaHora} às {horaFim} ({duracao} min)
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
                É só um aviso: a edição pode ser confirmada e fica registrada no log.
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
                  pode salvar assim mesmo se for encaixe ou outra cadeira.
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
            onClick={salvar}
            disabled={
              salvando || !novaData || !novaHora || !mudou || duracao <= 0 || minutosTemErro
            }
          >
            {salvando ? 'Salvando...' : temAviso ? 'Salvar assim mesmo' : 'Salvar alterações'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
