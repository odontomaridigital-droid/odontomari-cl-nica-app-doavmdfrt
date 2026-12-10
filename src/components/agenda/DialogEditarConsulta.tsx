import React, { useMemo, useState, useEffect } from 'react'
import { Consulta, ClinicaConfig, BloqueioAgenda, TipoAtendimento } from '@/types'
import { consultasService } from '@/services/clinica'
import { generateTimeSlots, addMinutesToTime, formatDateBr } from '@/lib/formatters'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { avisosDaData, sobreposicoesDaConsulta, textoDaSobreposicao } from '@/lib/agendaAvisos'
import { contaDuracao, idsTipoAtendimento, minutosMaior, minutosSoma } from '@/lib/tiposConsulta'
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
import { Calendar as CalendarIcon, AlertTriangle, Check } from 'lucide-react'

/**
 * Editar consulta — a tela única de "mudar o agendamento": procedimento(s)
 * (tipo de atendimento), duração em minutos, data e horário. Completa a
 * remarcação (C3), que só muda dia/hora.
 *
 * VÁRIOS PROCEDIMENTOS (pedido do dono, 10/12/2026): a consulta pode ter mais
 * de um tipo. O diálogo abre com TODOS os marcados; a duração sugerida passa a
 * ser a SOMA, com a conta visível ("Endodontia 90 + Restauração 60 = 150 min"),
 * e há o atalho "usar o maior tempo". O campo de duração continua EDITÁVEL — o
 * que a recepção digitar manda; a sugestão só preenche enquanto ela não mexeu.
 *
 * Regras herdadas da remarcação, SEM mudança:
 *  - Nada de bloqueio recusa (regra do dono, 06/12/2026): dia bloqueado, faixa
 *    bloqueada, fim de semana e sobreposição aparecem como aviso, a recepção
 *    confirma e grava, e o servidor (hook c3_c4_agenda) registra o motivo no
 *    log de auditoria. Só data/hora inválida é recusada.
 *  - Update na MESMA consulta (mesmo id, mesmo status) — o histórico de faltas
 *    em Oportunidades fica intacto.
 *  - RÁPIDO: nada de rede na abertura — a página já tem consultas e bloqueios
 *    da semana em memória, e os tipos chegam prontos via props. O toast único é
 *    disparado pela página (onSucesso), nunca aqui.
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
  const [novosTipoIds, setNovosTipoIds] = useState<string[]>([])
  const [duracaoMinutos, setDuracaoMinutos] = useState<string>('30')
  /** A duração foi digitada à mão nesta edição? Se sim, marcar tipo não sobrescreve. */
  const [duracaoManual, setDuracaoManual] = useState<boolean>(false)
  const [novaData, setNovaData] = useState<string>('')
  const [novaHora, setNovaHora] = useState<string>('')
  const [salvando, setSalvando] = useState<boolean>(false)

  useEffect(() => {
    if (open && consulta) {
      // Registro antigo chega como string única; a lista normaliza e a tela já
      // abre com TODOS os tipos da consulta marcados.
      setNovosTipoIds(idsTipoAtendimento(consulta.tipo_atendimento))
      setDuracaoMinutos(String(consulta.duracao_minutos || 30))
      setDuracaoManual(false)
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

  const tiposEscolhidos = useMemo(
    () => tipos.filter((t) => novosTipoIds.includes(t.id)),
    [tipos, novosTipoIds],
  )
  const somaSugerida = useMemo(() => minutosSoma(tiposEscolhidos), [tiposEscolhidos])
  const maiorSugerido = useMemo(() => minutosMaior(tiposEscolhidos), [tiposEscolhidos])
  const contaSugerida = useMemo(() => contaDuracao(tiposEscolhidos), [tiposEscolhidos])

  /** Marca/desmarca um procedimento; a duração sugerida acompanha a soma. */
  const alternarTipo = (tipoId: string) => {
    const marcados = novosTipoIds.includes(tipoId)
      ? novosTipoIds.filter((id) => id !== tipoId)
      : [...novosTipoIds, tipoId]
    setNovosTipoIds(marcados)
    const escolhidos = tipos.filter((t) => marcados.includes(t.id))
    if (escolhidos.length === 0) return
    if (!duracaoManual) {
      const sugerida = minutosSoma(escolhidos)
      if (sugerida > 0) setDuracaoMinutos(String(sugerida))
    }
  }

  const usarMaiorTempo = () => {
    if (maiorSugerido > 0) {
      setDuracaoMinutos(String(maiorSugerido))
      setDuracaoManual(false)
    }
  }

  const usarSomaTempo = () => {
    if (somaSugerida > 0) {
      setDuracaoMinutos(String(somaSugerida))
      setDuracaoManual(false)
    }
  }

  const mudou = consulta
    ? [...novosTipoIds].sort().join(',') !==
        [...idsTipoAtendimento(consulta.tipo_atendimento)].sort().join(',') ||
      duracao !== (consulta.duracao_minutos || 30) ||
      novaData !== (consulta.data || '').slice(0, 10) ||
      novaHora !== consulta.hora_inicio
    : false

  // Avisos em memória — a MESMA lib da remarcação e do arrastar (agendaAvisos).
  // Nada impede a edição — só avisa (regra do dono, 06/12/2026).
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

  const salvar = async () => {
    if (!consulta || !novaData || !novaHora || duracao <= 0 || novosTipoIds.length === 0) return
    setSalvando(true)
    try {
      // Update na mesma consulta: id e status preservados — editar nunca vira
      // falta nem cancelamento, o histórico do paciente fica intacto.
      const dados: Partial<Consulta> = {
        duracao_minutos: duracao,
        hora_fim: horaFim,
      }
      const atuais = idsTipoAtendimento(consulta.tipo_atendimento)
      const mudouTipos = [...novosTipoIds].sort().join(',') !== [...atuais].sort().join(',')
      if (mudouTipos) {
        // Lista SEMPRE: o campo é multiple desde a migração 0093.
        dados.tipo_atendimento = novosTipoIds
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
  const semTipo = novosTipoIds.length === 0

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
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
            <Label>Procedimento(s) / tipo de atendimento</Label>
            {/* Lista com marcação múltipla: a mesma ideia do novo agendamento,
                em lista (o diálogo é estreito e pode ter muitos tipos). */}
            <div className="max-h-52 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
              {tipos.map((t) => {
                const marcado = novosTipoIds.includes(t.id)
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={marcado}
                    onClick={() => alternarTipo(t.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left transition-colors ${
                      marcado ? 'bg-marca-vermelho-claro/50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold text-slate-900 truncate">
                        {t.nome}
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        {t.duracao_minutos} min
                        {Number(t.retorno_dias_padrao) > 0
                          ? ` · retorno ${t.retorno_dias_padrao} dias`
                          : ''}
                      </span>
                    </span>
                    <span
                      className={`w-4 h-4 rounded border shrink-0 flex items-center justify-center ${
                        marcado
                          ? 'bg-marca-vermelho border-marca-vermelho'
                          : 'bg-white border-slate-300'
                      }`}
                    >
                      {marcado && <Check className="w-3 h-3 text-white" />}
                    </span>
                  </button>
                )
              })}
            </div>
            {semTipo && (
              <p className="text-[11px] text-red-600">
                Marque pelo menos um procedimento — a consulta não fica sem tipo.
              </p>
            )}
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
                onChange={(e) => {
                  // Digitou à mão: a sugestão não sobrescreve mais
                  setDuracaoManual(true)
                  setDuracaoMinutos(e.target.value)
                }}
                aria-invalid={minutosTemErro}
                className={minutosTemErro ? 'border-red-400' : undefined}
              />
              {minutosTemErro ? (
                <p className="text-[11px] text-red-600">
                  Minutos precisam ser um número maior que 0
                </p>
              ) : (
                <p className="text-[11px] text-slate-600">
                  {novaHora && duracao > 0 ? `${novaHora} às ${horaFim}` : 'Escolha o horário'}
                </p>
              )}
            </div>
            <div className="flex items-end">
              {novosTipoIds.length > 1 && (
                <div className="w-full flex flex-wrap gap-1.5 pb-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-[10px] px-2"
                    onClick={usarSomaTempo}
                  >
                    Soma ({somaSugerida} min)
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="h-7 text-[10px] px-2"
                    onClick={usarMaiorTempo}
                  >
                    Maior ({maiorSugerido} min)
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* A conta da duração, por extenso — o dono pediu a soma visível */}
          {tiposEscolhidos.length > 1 && contaSugerida && (
            <p className="text-[11px] text-slate-700 bg-marca-vermelho-claro/40 border border-marca-vermelho/25 rounded-lg px-3 py-2">
              <strong className="font-semibold">Duração sugerida:</strong> {contaSugerida}
              {duracaoManual && duracao !== somaSugerida && (
                <>
                  {' '}
                  · ajustada para <strong className="font-semibold">{duracao} min</strong>
                </>
              )}
            </p>
          )}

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
              Ficará assim:{' '}
              <strong>
                {tiposEscolhidos.map((t) => t.nome).join(', ') || 'procedimento atual'}
              </strong>{' '}
              em <strong>{formatDateBr(novaData)}</strong>, das {novaHora} às {horaFim} ({duracao}{' '}
              min)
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
              salvando ||
              !novaData ||
              !novaHora ||
              !mudou ||
              duracao <= 0 ||
              minutosTemErro ||
              semTipo
            }
          >
            {salvando ? 'Salvando...' : temAviso ? 'Salvar assim mesmo' : 'Salvar alterações'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
