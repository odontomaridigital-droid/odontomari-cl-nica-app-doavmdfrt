import React, { useMemo, useState } from 'react'
import { Sparkles, ChevronDown } from 'lucide-react'
import { BuscaComLista, ItemBusca } from '@/components/busca/BuscaComLista'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'

/**
 * SeletorProcedimento — escolher um procedimento do catálogo com BUSCA.
 *
 * Antes era um <select> nativo ("Predefinidos..."): sem busca, o usuário
 * rolava 100 itens até achar. Agora abre uma lista com campo de busca, no
 * mesmo padrão de todas as outras buscas do sistema.
 *
 * Popover em PORTAL (12/2026): o painel de busca ficava ancorado no botão e
 * era CORTADO pelo `overflow-y-auto` do contêiner de itens do planejamento.
 * Agora é o Popover do Radix, que renderiza em document.body (portal) e
 * posiciona contra a viewport — abre inteiro, por cima do diálogo, em
 * qualquer lugar que o componente for usado.
 */
interface SeletorProcedimentoProps {
  procedimentos: { id: string; nome: string; valor?: number; categoria?: string }[]
  onEscolher: (procedimentoId: string) => void
  /** Texto do botão fechado */
  rotulo?: string
  formatarValor?: (v: number) => string
}

const NOMES_CATEGORIA: Record<string, string> = {
  diagnostico: 'Diagnóstico',
  preventivo: 'Preventivo',
  restaurador: 'Restaurador',
  endodontia: 'Endodontia',
  periodontia: 'Periodontia',
  cirurgia: 'Cirurgia',
  implante: 'Implante',
  protese: 'Prótese',
  estetica: 'Estética',
  harmonizacao: 'Harmonização',
  outro: 'Outro',
}

export const SeletorProcedimento: React.FC<SeletorProcedimentoProps> = ({
  procedimentos,
  onEscolher,
  rotulo = 'Buscar procedimento',
  formatarValor,
}) => {
  const [aberto, setAberto] = useState(false)

  const itens = useMemo<ItemBusca[]>(
    () =>
      procedimentos.map((p) => ({
        id: p.id,
        nome: p.nome,
        detalhe: p.categoria ? NOMES_CATEGORIA[p.categoria] || p.categoria : undefined,
        direita: formatarValor && p.valor ? formatarValor(p.valor) : undefined,
        termosBusca: p.categoria,
      })),
    [procedimentos, formatarValor],
  )

  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-expanded={aberto}
          aria-haspopup="dialog"
          className="text-[11px] border border-slate-200 rounded px-1.5 py-0.5 bg-white text-marca-vermelho-escuro hover:border-marca-vermelho/50 flex items-center gap-1"
          title="Escolher do catálogo de procedimentos"
        >
          <Sparkles className="w-3 h-3" />
          {rotulo}
          <ChevronDown className="w-3 h-3 opacity-60" />
        </button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        className="w-80 p-2"
        role="dialog"
        aria-label="Buscar procedimento no catálogo"
      >
        <BuscaComLista
          itens={itens}
          placeholder="Digite parte do nome..."
          vazioTexto="Nenhum procedimento com esse termo."
          abrirAoFocar
          alturaMaxima={240}
          onSelecionar={(it) => {
            onEscolher(it.id)
            setAberto(false)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
