import React from 'react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { ChevronDown, Compass, Users } from 'lucide-react'
import type { OportunidadeOrigem } from '@/lib/oportunidades'
import { PacienteAvatar } from '@/components/PacienteAvatar'
import type { Paciente } from '@/types'

interface ColunaOrigemProps {
  /** Uma linha por origem, já ordenada do maior para o menor (calcularOrigemPacientes) */
  lista: OportunidadeOrigem[]
  /** Total de pacientes da clínica — é ele que fecha 100% das porcentagens */
  totalPacientes: number
  /** Pacientes carregados, para o avatar de cada nome da lista expandida */
  pacientesPorId: Map<string, Paciente>
}

/**
 * Relatório "Origem dos pacientes": para cada origem do cadastro ("como
 * chegou"), quantos pacientes chegaram por ela e a % sobre o total da clínica,
 * ordenado do maior para o menor. Tocar numa origem abre a lista dos pacientes
 * daquela origem, com atalho para o prontuário. Só leitura: sem edição.
 */
export const ColunaOrigemPacientes: React.FC<ColunaOrigemProps> = ({
  lista,
  totalPacientes,
  pacientesPorId,
}) => {
  /** Origens expandidas (mais de uma pode ficar aberta) */
  const [abertas, setAbertas] = React.useState<Set<string>>(new Set())

  const alternar = (origem: string) => {
    setAbertas((atual) => {
      const nova = new Set(atual)
      if (nova.has(origem)) nova.delete(origem)
      else nova.add(origem)
      return nova
    })
  }

  return (
    <Card className="border-slate-200 shadow-sm bg-white flex flex-col">
      <div className="px-4 pt-4 pb-3 border-b border-slate-100">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-marca-vermelho-claro text-marca-vermelho">
              <Compass className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 truncate">Origem dos pacientes</h2>
              <p className="text-[11px] text-slate-500 truncate">
                Como cada paciente chegou à clínica
              </p>
            </div>
          </div>
          <Badge
            variant="outline"
            className="text-[11px] font-bold shrink-0 border-marca-vermelho/30 text-marca-vermelho bg-marca-vermelho-claro/60"
            title={`${totalPacientes} paciente${totalPacientes === 1 ? '' : 's'} na clínica`}
          >
            {totalPacientes}
          </Badge>
        </div>
      </div>

      <CardContent className="p-3 space-y-2 flex-1">
        {lista.length === 0 ? (
          <div className="p-6 text-center">
            <p className="text-xs text-slate-400">Nenhum paciente cadastrado por enquanto.</p>
          </div>
        ) : (
          lista.map((item) => {
            const aberta = abertas.has(item.origem)
            return (
              <div key={item.origem} className="rounded-xl border border-slate-200 overflow-hidden">
                <button
                  type="button"
                  onClick={() => alternar(item.origem)}
                  aria-expanded={aberta}
                  aria-controls={`origem-${item.origem}`}
                  className="w-full text-left px-3 py-2.5 hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-vermelho"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {item.origem}
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      <Badge
                        variant="outline"
                        className="border-slate-200 text-slate-600 bg-slate-50 text-[11px] font-bold"
                      >
                        {item.pacientes.length}
                      </Badge>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 transition-transform ${aberta ? 'rotate-180' : ''}`}
                      />
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div
                      className="h-1.5 flex-1 rounded-full bg-slate-100 overflow-hidden"
                      role="img"
                      aria-label={`${item.percentual}% dos pacientes vieram por ${item.origem}`}
                    >
                      <div
                        className="h-full rounded-full bg-marca-vermelho/70"
                        style={{ width: `${item.percentual}%` }}
                      />
                    </div>
                    <span className="text-[11px] text-slate-500 shrink-0 w-9 text-right tabular-nums">
                      {item.percentual}%
                    </span>
                  </div>
                </button>

                {aberta && (
                  <div
                    id={`origem-${item.origem}`}
                    className="border-t border-slate-100 bg-slate-50/60"
                  >
                    <p className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500 flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {item.pacientes.length} paciente{item.pacientes.length === 1 ? '' : 's'}
                    </p>
                    <ul className="pb-2">
                      {item.pacientes.map((pac) => {
                        const p = pacientesPorId.get(pac.pacienteId)
                        return (
                          <li key={pac.pacienteId}>
                            <a
                              href={`/pacientes/${pac.pacienteId}/prontuario`}
                              className="flex items-center gap-2 px-3 py-1.5 hover:bg-white transition-colors"
                              title={`Abrir prontuário de ${pac.pacienteNome}`}
                            >
                              <PacienteAvatar
                                paciente={p}
                                className="w-6 h-6"
                                textClassName="text-[9px]"
                              />
                              <span className="text-xs text-slate-700 truncate">
                                {pac.pacienteNome}
                              </span>
                            </a>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                )}
              </div>
            )
          })
        )}
      </CardContent>
    </Card>
  )
}
