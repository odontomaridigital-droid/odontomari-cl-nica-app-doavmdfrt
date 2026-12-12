import React from 'react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { OdontogramaTab } from '@/components/odontograma/OdontogramaTab'
import { OdontogramaRegistro } from '@/types'
import { FaceDente } from '@/lib/odontograma'
import { rotuloDenteComFaces } from '@/lib/facesDente'
import { IconeDente } from '@/components/odontograma/IconeDente'
import { ChevronRight } from 'lucide-react'

/**
 * OdontogramaDialog — o mapa dos dentes de UM planejamento, aberto por botão.
 *
 * Por que saiu de dentro do card: o mapa tem ~637px de altura e ficava sempre
 * aberto em cada planejamento. Com 5 planejamentos a aba passava de 4.900px —
 * para chegar ao botão de criar outro era preciso rolar a tela inteira. Agora
 * o card mostra só o resumo (procedimentos e valores) e o mapa abre quando a
 * pessoa quer ver.
 */
interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  registros: OdontogramaRegistro[]
  isAdmin: boolean
  pacienteNome: string
  /** Ex.: "Planejamento de 10/12/2026" */
  titulo?: string
  onSalvar: React.ComponentProps<typeof OdontogramaTab>['onSalvar']
  onRemover: React.ComponentProps<typeof OdontogramaTab>['onRemover']
  onAviso: React.ComponentProps<typeof OdontogramaTab>['onAviso']
}

export const OdontogramaDialog: React.FC<Props> = ({
  open,
  onOpenChange,
  registros,
  isAdmin,
  pacienteNome,
  titulo,
  onSalvar,
  onRemover,
  onAviso,
}) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[92vh] overflow-y-auto p-0 gap-0">
        <div className="p-4 pb-2 border-b border-slate-100">
          <DialogTitle className="text-base flex items-center gap-2">
            <IconeDente className="w-5 h-5 text-marca-vermelho shrink-0" />
            Odontograma do planejamento
          </DialogTitle>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {pacienteNome}
            {titulo ? ` • ${titulo}` : ''}
          </p>
        </div>
        <div className="p-3 sm:p-4">
          <OdontogramaTab
            registros={registros}
            isAdmin={isAdmin}
            pacienteNome={pacienteNome}
            titulo={titulo}
            podeEditar
            onSalvar={onSalvar}
            onRemover={onRemover}
            onAviso={onAviso}
          />
        </div>
      </DialogContent>
    </Dialog>
  )
}

/**
 * BotaoOdontograma — a linha do card que substituiu o mapa sempre aberto.
 * Mostra quantos dentes têm registro e abre o mapa no diálogo.
 */
export const BotaoOdontograma: React.FC<{
  registros: OdontogramaRegistro[]
  onClick: () => void
}> = ({ registros, onClick }) => {
  const comRegistro = registros.filter((r) => r.condicao !== 'higido').length
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={onClick}
      className="w-full justify-between text-xs h-8 border-slate-200 text-slate-700 hover:border-marca-vermelho hover:text-marca-vermelho"
    >
      <span className="flex items-center gap-1.5 min-w-0 truncate">
        <IconeDente className="w-3.5 h-3.5 shrink-0" />
        Ver odontograma
        <span className="text-slate-400 font-normal truncate">
          {comRegistro > 0
            ? `(${comRegistro} dente${comRegistro > 1 ? 's' : ''})`
            : '(sem registro)'}
        </span>
      </span>
      <ChevronRight className="w-3.5 h-3.5 shrink-0" />
    </Button>
  )
}

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/**
 * ListaProcedimentos — os procedimentos do planejamento com nome e valor.
 * Antes o card só dizia "5 procedimento(s) — R$ 3.780,00", sem dizer quais.
 */
export const ListaProcedimentos: React.FC<{
  itens: {
    procedimento: string
    valor: number
    dente?: string
    /** Faces do dente (mesmo union de ItemOrcamento — cervical nunca entra) */
    faces?: FaceDente[]
    cervical?: boolean
    classe_black?: string
  }[]
}> = ({ itens }) => {
  if (!itens || itens.length === 0) {
    return <p className="text-[11px] text-slate-400">Sem procedimentos lançados.</p>
  }
  return (
    <ul className="divide-y divide-slate-100 border border-slate-100 rounded-lg overflow-hidden">
      {itens.map((it, i) => (
        <li key={i} className="flex items-start justify-between gap-2 px-2.5 py-1.5 bg-white">
          <span className="min-w-0 text-[11px] text-slate-700">
            <span className="block truncate font-medium">{it.procedimento}</span>
            {it.dente ? (
              <span className="block text-[10px] text-slate-400">
                Dente/região: {rotuloDenteComFaces(it)}
              </span>
            ) : null}
          </span>
          <span className="text-[11px] font-semibold text-slate-800 shrink-0">
            {moeda.format(Number(it.valor) || 0)}
          </span>
        </li>
      ))}
    </ul>
  )
}

export default OdontogramaDialog
