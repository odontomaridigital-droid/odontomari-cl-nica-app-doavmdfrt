import React, { useMemo } from 'react'
import { Check } from 'lucide-react'
import { OdontogramaMapa, type EstadoDente } from '@/components/odontograma/OdontogramaMapa'
import { Procedimento, ItemOrcamento } from '@/types'
import { NOMES_CATEGORIA_PROCEDIMENTO } from '@/services/clinica'
import { formatCurrency } from '@/lib/formatters'
import { Button } from '@/components/ui/button'
import { casaBusca } from '@/lib/busca'
import { qtdFaces, type FacesDoItem } from '@/lib/facesDente'
import { ehFDIValido } from '@/lib/facesDente'
import type { FaceDente } from '@/lib/odontograma'
import { CruzFacesDente } from '@/components/orcamentos/CruzFacesDente'

/**
 * OdontogramaPlanejamento — o "planejar no dente" (12/12/2026).
 *
 * O mesmo mapa de dentes da aba Odontograma (OdontogramaMapa, sem estado de
 * condição) entra no diálogo de Planejamento de Tratamento. Tocar num dente
 * abre as sugestões do CATÁLOGO de procedimentos — a mesma lista do "Buscar
 * procedimento" — e escolher uma cria o item já com descrição, dente e valor.
 * O tipo fica implícito no nome do procedimento: não existe campo novo de
 * tipo de restauração (decisão fechada com a usuária).
 *
 * O que já está no planejamento daQUELE dente aparece marcado no menu — serve
 * de facilitador, sem tirar a escolha de quem planeja.
 *
 * FACES (mig 0099): quando o procedimento escolhido tem `exige_faces` e o
 * dente tocado é FDI válido, abre a cruz de faces (CruzFacesDente) ANTES de
 * criar o item — só então onEscolher dispara com faces + cervical + classe.
 */

interface Props {
  procedimentos: Procedimento[]
  itens: ItemOrcamento[]
  /** Cria o item preenchido (descrição, dente e valor do cadastro) */
  onEscolher: (dente: string, procedimento: Procedimento, faces?: FacesDoItem) => void
  className?: string
}

export const OdontogramaPlanejamento: React.FC<Props> = ({
  procedimentos,
  itens,
  onEscolher,
  className,
}) => {
  const [denteAberto, setDenteAberto] = React.useState<number | null>(null)
  const [textoBusca, setTextoBusca] = React.useState('')
  /** Aviso vermelho sob a cruz quando a confirmação não tem face marcada. */
  const [erroFaces, setErroFaces] = React.useState<string | null>(null)
  /** Procedimento com exige_faces escolhido: a cruz abre antes de criar o item. */
  const [facesPendentes, setFacesPendentes] = React.useState<{
    procedimento: Procedimento
    faces: FaceDente[]
    cervical: boolean
    classeBlack: string
  } | null>(null)

  /** Ids dos procedimentos já planejados no dente aberto. */
  const jaNoDente = useMemo(() => {
    if (denteAberto === null) return new Set<string>()
    const alvo = String(denteAberto)
    const out = new Set<string>()
    for (const it of itens) {
      if ((it.dente || '').trim() !== alvo) continue
      if (it.procedimento_id) out.add(it.procedimento_id)
      // item do catálogo cujo nome foi editado depois perdeu o vínculo:
      // casa pelo nome para não sugerir de novo o que já está lá
      else {
        const peloNome = procedimentos.find((p) => p.nome === it.procedimento.trim())
        if (peloNome) out.add(peloNome.id)
      }
    }
    return out
  }, [denteAberto, itens, procedimentos])

  const estadosVazios = useMemo<EstadoDente[]>(
    () => (denteAberto === null ? [] : [{ dente: denteAberto, condicao: 'higido' }]),
    [denteAberto],
  )

  /** Ativos primeiro, depois alfabética — a ordem do catálogo no diálogo. */
  const lista = useMemo(() => {
    const ordenado = [...procedimentos.filter((p) => p.ativo !== false)]
    ordenado.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
    return ordenado
  }, [procedimentos])

  const filtrados = useMemo(() => {
    const q = textoBusca.trim()
    if (!q) return lista
    return lista.filter((p) => casaBusca(p.nome, q))
  }, [lista, textoBusca])

  const fechar = () => {
    setDenteAberto(null)
    setTextoBusca('')
    setFacesPendentes(null)
    setErroFaces(null)
  }

  const escolher = (p: Procedimento) => {
    if (denteAberto === null) return
    // exige_faces + dente FDI válido: abre a cruz de faces antes de criar o item
    if (p.exige_faces && ehFDIValido(denteAberto)) {
      setFacesPendentes({ procedimento: p, faces: [], cervical: false, classeBlack: '' })
      return
    }
    onEscolher(String(denteAberto), p)
    fechar()
  }

  const confirmarFaces = ({ faces, cervical, classeBlack }: FacesDoItem) => {
    if (!facesPendentes || denteAberto === null) return
    // Validação por item: sem face (nem cervical) o item não entra no planejamento.
    if (faces.length === 0 && !cervical) {
      setErroFaces('Marque as faces do dente antes de confirmar.')
      return
    }
    onEscolher(String(denteAberto), facesPendentes.procedimento, {
      faces,
      cervical,
      classeBlack,
    })
    setFacesPendentes(null)
    fechar()
  }

  return (
    <div className={className}>
      <OdontogramaMapa
        estados={estadosVazios}
        selecionado={denteAberto}
        onSelecionar={(d) => {
          setDenteAberto((atual) => (atual === d ? null : d))
          setTextoBusca('')
        }}
        mostrarLegenda={false}
      />
      <p className="text-[11px] text-slate-500 text-center -mt-1">
        Toque num dente para ver as sugestões de procedimentos da clínica.
      </p>

      {/* Menu de sugestões do dente tocado */}
      {denteAberto !== null && (
        <div className="mt-2 rounded-lg border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-100">
            <p className="text-xs font-semibold text-slate-800">
              Dente {denteAberto} — sugestões da clínica
            </p>
            <button
              type="button"
              onClick={fechar}
              className="text-[11px] text-slate-400 hover:text-slate-700"
              aria-label="Fechar sugestões"
            >
              Fechar
            </button>
          </div>
          <div className="p-2">
            <input
              type="text"
              value={textoBusca}
              onChange={(e) => setTextoBusca(e.target.value)}
              placeholder="Filtrar sugestões..."
              aria-label="Filtrar sugestões de procedimento"
              className="w-full h-8 rounded-md border border-slate-300 bg-white px-2.5 text-xs outline-none focus:border-marca-vermelho"
            />
          </div>
          <div className="max-h-52 overflow-y-auto px-1 pb-1" role="listbox">
            {lista.length === 0 ? (
              <p className="p-3 text-center text-[11px] text-slate-500">
                Nenhum procedimento cadastrado na clínica ainda.
              </p>
            ) : filtrados.length === 0 ? (
              <p className="p-3 text-center text-[11px] text-slate-500">
                Nenhuma sugestão com esse termo.
              </p>
            ) : (
              filtrados.map((p) => {
                const planejado = jaNoDente.has(p.id)
                return (
                  <button
                    key={p.id}
                    type="button"
                    role="option"
                    aria-selected={planejado}
                    onClick={() => escolher(p)}
                    className={
                      'w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-left transition-colors ' +
                      (planejado
                        ? 'bg-marca-vermelho-claro/60'
                        : 'hover:bg-marca-vermelho-claro/60')
                    }
                  >
                    <span className="min-w-0">
                      <span className="block text-xs font-medium text-slate-900 break-words">
                        {p.nome}
                      </span>
                      <span className="block text-[11px] text-slate-500 truncate">
                        {NOMES_CATEGORIA_PROCEDIMENTO[p.categoria] || p.categoria}
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {p.valor ? (
                        <span className="text-[11px] font-semibold text-marca-vermelho">
                          {formatCurrency(p.valor)}
                        </span>
                      ) : null}
                      {planejado && (
                        <span className="flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700">
                          <Check className="w-3 h-3" />
                          já planejado
                        </span>
                      )}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}

      {/* Cruz de faces: procedimento exige faces + dente FDI válido */}
      {denteAberto !== null && facesPendentes && (
        <div className="mt-2 rounded-lg border border-slate-200 bg-white shadow-lg p-3">
          <div className="flex items-center justify-between gap-2 mb-2">
            <p className="text-xs font-semibold text-slate-800">
              Dente {denteAberto} — {facesPendentes.procedimento.nome}
            </p>
            <button
              type="button"
              onClick={fechar}
              className="text-[11px] text-slate-400 hover:text-slate-700"
              aria-label="Fechar faces"
            >
              Fechar
            </button>
          </div>
          <CruzFacesDente
            dente={denteAberto}
            faces={facesPendentes.faces}
            cervical={facesPendentes.cervical}
            classeBlack={facesPendentes.classeBlack}
            onChange={(novas) => {
              setErroFaces(null)
              setFacesPendentes((atual) => (atual ? { ...atual, ...novas } : atual))
            }}
          />
          {erroFaces && (
            <p data-erro-item="faces" className="mt-2 text-[11px] text-red-600">
              {erroFaces}
            </p>
          )}
          <div className="mt-3 flex items-center justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={fechar}>
              Cancelar
            </Button>
            <Button
              type="button"
              size="sm"
              className="bg-marca-vermelho text-white hover:bg-marca-vermelho-escuro"
              onClick={() => confirmarFaces(facesPendentes)}
            >
              Confirmar faces
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
