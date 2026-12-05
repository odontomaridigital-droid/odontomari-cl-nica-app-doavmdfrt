import React from 'react'
import { Archive, ArchiveRestore, Loader2, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { PacienteAvatar } from '@/components/PacienteAvatar'
import { Paciente } from '@/types'
import { formatDateBr, formatPhone } from '@/lib/formatters'

interface Props {
  pacientes: Paciente[]
  loading: boolean
  desarquivandoId: string | null
  onDesarquivar: (p: Paciente) => void
}

/**
 * S2 — aba "Arquivados" da tela de Pacientes (só administrador vê).
 * Mostra quem está arquivado, com o motivo e a data, e o botão Desarquivar.
 */
export const PacientesArquivadosAba: React.FC<Props> = ({
  pacientes,
  loading,
  desarquivandoId,
  onDesarquivar,
}) => {
  if (loading) {
    return (
      <div className="p-12 text-center bg-white rounded-xl border border-slate-200">
        <div className="w-8 h-8 border-3 border-marca-vermelho border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        <p className="text-xs text-slate-500">Carregando pacientes arquivados...</p>
      </div>
    )
  }

  if (pacientes.length === 0) {
    return (
      <Card className="border-dashed border-2 border-slate-200 shadow-none text-center p-8 bg-white">
        <Archive className="w-10 h-10 text-slate-300 mx-auto mb-2" />
        <h3 className="font-medium text-slate-700 text-sm">Nenhum paciente arquivado</h3>
        <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
          Ao arquivar um paciente, ele aparece aqui com o motivo — e sai das listas comuns (busca,
          agenda, oportunidades).
        </p>
      </Card>
    )
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {pacientes.map((p) => (
        <Card key={p.id} className="border-slate-200 shadow-sm bg-white">
          <CardContent className="p-4 flex flex-col space-y-2.5 h-full">
            <div className="flex items-start gap-3 min-w-0">
              <PacienteAvatar paciente={p} className="w-10 h-10" textClassName="text-sm" />
              <div className="min-w-0 flex-1">
                <h3 className="text-sm sm:text-base font-semibold text-slate-900 truncate">
                  {p.nome}
                </h3>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
                  <span className="flex items-center gap-1 font-medium text-slate-700">
                    {formatPhone(p.telefone)}
                  </span>
                  {p.data_nascimento && <span>Nasc: {formatDateBr(p.data_nascimento)}</span>}
                </div>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="h-7 text-[11px] px-2 text-slate-700 shrink-0"
                disabled={desarquivandoId === p.id}
                onClick={() => onDesarquivar(p)}
              >
                {desarquivandoId === p.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ArchiveRestore className="w-3.5 h-3.5 mr-1" />
                )}
                Desarquivar
              </Button>
            </div>

            {/* Motivo do arquivamento — o porquê fica visível para consulta futura */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2">
              <p className="text-[11px] text-slate-600">
                <Archive
                  className="w-3 h-3 inline mr-1 -mt-0.5 text-slate-400"
                  aria-hidden="true"
                />
                <span className="font-semibold text-slate-700">Motivo:</span>{' '}
                {p.motivo_arquivamento}
              </p>
              {(p.arquivado_em || p.arquivado_por) && (
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {p.arquivado_em && <>Arquivado em {formatDateBr(p.arquivado_em)}</>}
                  {p.arquivado_em && p.arquivado_por && ' por '}
                  {p.arquivado_por}
                </p>
              )}
            </div>

            <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-auto">
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              Fora da busca, da agenda e das listas de oportunidades enquanto arquivado.
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
