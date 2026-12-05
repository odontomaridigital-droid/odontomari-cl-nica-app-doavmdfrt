import React from 'react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { CalendarX2 } from 'lucide-react'
import type { OportunidadeFaltas } from '@/lib/oportunidades'

/**
 * Coluna da lista "Faltas e desmarcações repetidas".
 *
 * Segue o estilo das outras colunas de Oportunidades, mas sem a caixa de
 * mensagem do WhatsApp: nesta lista a ação ainda não foi definida pela
 * clínica (a usuária pediu só a lista, por enquanto) — o clique leva ao
 * cadastro/prontuário do paciente.
 */
export const ColunaFaltasRecorrentes: React.FC<{ lista: OportunidadeFaltas[] }> = ({ lista }) => {
  return (
    <Card className="border-slate-200 shadow-sm bg-white flex flex-col">
      <div className="px-4 pt-4 pb-3 border-b border-slate-100 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-marca-vermelho-claro text-marca-vermelho">
              <CalendarX2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 truncate">
                Faltas e desmarcações repetidas
              </h2>
              <p className="text-[11px] text-slate-500 truncate">3 ou mais nos últimos 12 meses</p>
            </div>
          </div>
          <Badge
            variant="outline"
            className="text-[11px] font-bold shrink-0 border-marca-vermelho/30 text-marca-vermelho bg-marca-vermelho-claro/60"
          >
            {lista.length}
          </Badge>
        </div>
      </div>

      <CardContent className="p-3 space-y-2 flex-1">
        {lista.length === 0 ? (
          <div className="p-6 text-center">
            <p className="text-xs text-slate-400">
              Nenhum paciente com 3 ou mais faltas/desmarcações nos últimos 12 meses.
            </p>
          </div>
        ) : (
          lista.map((item) => (
            <a
              key={item.pacienteId}
              href={`/pacientes/${item.pacienteId}/prontuario`}
              className="block rounded-xl border border-slate-200 p-3 hover:border-marca-vermelho/40 hover:bg-slate-50/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-vermelho"
              title={`Abrir prontuário de ${item.pacienteNome}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">
                    {item.pacienteNome}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {item.telefone
                      ? `Toque para abrir o prontuário · ${item.total} no período`
                      : `Toque para abrir o prontuário · sem telefone cadastrado`}
                  </p>
                </div>
                <Badge className="bg-marca-vermelho-claro text-marca-vermelho-escuro hover:bg-marca-vermelho-claro border border-red-200 text-[11px] shrink-0 font-bold">
                  {item.total} falta{item.total === 1 ? '' : 's'}
                </Badge>
              </div>
            </a>
          ))
        )}
      </CardContent>
    </Card>
  )
}
