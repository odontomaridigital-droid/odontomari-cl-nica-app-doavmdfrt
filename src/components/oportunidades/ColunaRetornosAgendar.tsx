import React from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { formatDateBr, formatPhone } from '@/lib/formatters'
import {
  acaoSugeridaRetorno,
  textoIntervaloRetorno,
  type OportunidadeRetorno,
} from '@/lib/oportunidades'
import { CalendarClock, PhoneOff, Stethoscope } from 'lucide-react'

/**
 * Lista "Retornos a agendar": pacientes cuja última consulta de um tipo de
 * atendimento com intervalo de retorno configurado já passou desse intervalo
 * (calculada em calcularRetornosAgendar, a partir de retorno_dias_padrao).
 * Mesmo padrão visual das outras colunas de Oportunidades.
 */
export const ColunaRetornosAgendar: React.FC<{ lista: OportunidadeRetorno[] }> = ({ lista }) => {
  return (
    <Card className="border-slate-200 shadow-sm bg-white flex flex-col">
      <div className="px-4 pt-4 pb-3 border-b border-slate-100 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-sky-50 text-sky-600">
              <CalendarClock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 truncate">Retornos a agendar</h2>
              <p className="text-[11px] text-slate-500 truncate">
                Passaram do intervalo de retorno do tipo de atendimento
              </p>
            </div>
          </div>
          <Badge
            variant="outline"
            className="text-[11px] font-bold shrink-0 border-sky-300 text-sky-700 bg-sky-50"
          >
            {lista.length}
          </Badge>
        </div>
        <p className="text-[11px] text-slate-500">
          O intervalo de cada tipo se configura em Configurações → Tipos de Atendimento (campo
          "Retorno sugerido").
        </p>
      </div>

      <CardContent className="p-3 space-y-2 flex-1">
        {lista.length === 0 ? (
          <div className="p-6 text-center">
            <p className="text-xs text-slate-400">Nenhum paciente nesta lista por enquanto.</p>
            <p className="text-[11px] text-slate-400 mt-1">
              Preencha o retorno sugerido (em dias) de um tipo de atendimento para a lista começar a
              apontar quem passou do prazo.
            </p>
          </div>
        ) : (
          lista.map((r) => {
            const intervalo = textoIntervaloRetorno(r.intervaloDias)
            return (
              <div
                key={`${r.pacienteId}:${intervalo}`}
                className="rounded-xl border border-slate-200 p-3 space-y-2 hover:border-sky-300 hover:bg-slate-50/60 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <a
                      href={`/pacientes/${r.pacienteId}/prontuario`}
                      className="text-sm font-semibold text-slate-900 truncate block hover:text-marca-vermelho hover:underline"
                      title={`Abrir prontuário de ${r.pacienteNome}`}
                    >
                      {r.pacienteNome}
                    </a>
                    <p className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                      <Stethoscope className="w-3 h-3 shrink-0" />
                      {r.tipoNome}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className="shrink-0 border-sky-300 text-sky-700 bg-sky-50 text-[11px] font-bold"
                    title={`Intervalo de retorno deste tipo: ${intervalo}`}
                  >
                    {textoTempoSemRetorno(r.dias)}
                  </Badge>
                </div>

                <p className="text-[11px] text-slate-500">
                  {r.ultimaData ? `última consulta em ${formatDateBr(r.ultimaData)} · ` : ''}
                  retorno sugerido de {intervalo}
                </p>

                <p className="text-[11px] text-slate-600">
                  <span className="font-semibold text-slate-500">Ação sugerida:</span>{' '}
                  {acaoSugeridaRetorno(r)}
                </p>

                <div className="flex items-center gap-1.5">
                  <Button
                    asChild
                    size="sm"
                    className="h-8 flex-1 text-[11px] font-semibold bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
                  >
                    <a
                      href={`/pacientes/${r.pacienteId}/prontuario`}
                      title={`Abrir prontuário de ${r.pacienteNome}`}
                    >
                      Abrir prontuário
                    </a>
                  </Button>
                  {r.telefone ? (
                    <span
                      className="text-[11px] text-slate-500 bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-2"
                      title="Telefone do paciente"
                    >
                      {formatPhone(r.telefone)}
                    </span>
                  ) : (
                    <a
                      href={`/pacientes/${r.pacienteId}/prontuario`}
                      className="flex items-center gap-1 text-[11px] text-slate-500 bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-2 hover:bg-slate-100 transition-colors"
                      title={`Abrir cadastro de ${r.pacienteNome} para cadastrar o telefone`}
                    >
                      <PhoneOff className="w-3.5 h-3.5 shrink-0" />
                      Sem telefone
                    </a>
                  )}
                </div>
              </div>
            )
          })
        )}
      </CardContent>
    </Card>
  )
}

/** Há quanto tempo da última consulta, em texto curto: "há 7 meses". */
function textoTempoSemRetorno(dias: number): string {
  if (dias < 30) return `há ${dias} dias`
  const meses = Math.floor(dias / 30)
  if (meses < 12) return `há ${meses} ${meses === 1 ? 'mês' : 'meses'}`
  const anos = Math.floor(dias / 365)
  return `há ${anos} ${anos === 1 ? 'ano' : 'anos'}`
}
