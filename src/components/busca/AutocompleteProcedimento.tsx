import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check } from 'lucide-react'
import { casaBusca } from '@/lib/busca'
import { cn } from '@/lib/utils'

/**
 * AutocompleteProcedimento — o campo de procedimento com a busca da casa.
 *
 * Por que existe (pedido da usuária, 12/2026): o datalist nativo só casa
 * PREFIXO, então digitar "cimen" não achava "Cimentação". Aqui a lista filtra
 * com casaBusca (mesmo motor do BuscaComLista): contém, sem acento e sem
 * diferenciar maiúscula/minúscula.
 *
 * Regras:
 *  - Ao escolher uma opção, o campo recebe o NOME OFICIAL do cadastro.
 *  - Digitar à mão continua livre (o campo é texto); quem chama decide o que
 *    fazer com o texto (gravar, apagar vínculo etc.).
 *  - Teclado: setas movem, Enter escolhe, Escape fecha; clicar fora fecha.
 *
 * Lista em PORTAL (12/2026): dentro do editor de itens do planejamento a
 * sugestão era cortada pelo `overflow-y-auto` do contêiner de altura limitada.
 * A lista agora renderiza em document.body, posicionada sobre o input com
 * position: fixed (recalculada em resize/scroll, inclusive quando a rolagem é
 * do CONTÊINER dos itens — os eventos de scroll de janela não bastavam).
 */
export interface OpcaoAutocomplete {
  id: string
  nome: string
  /** Linha secundária opcional (valor, categoria…) */
  detalhe?: string
}

interface Props {
  id?: string
  valor: string
  onChange: (texto: string) => void
  opcoes: OpcaoAutocomplete[]
  /** Chamado ao escolher uma opção da lista (além do onChange com o nome oficial) */
  aoEscolher?: (opcao: OpcaoAutocomplete) => void
  placeholder?: string
  className?: string
  /** Validação nativa do formulário (o Input que havia antes tinha required) */
  required?: boolean
}

export const AutocompleteProcedimento: React.FC<Props> = ({
  id,
  valor,
  onChange,
  opcoes,
  aoEscolher,
  placeholder,
  className = '',
  required,
}) => {
  const [aberto, setAberto] = useState(false)
  const [ativo, setAtivo] = useState(0)
  // Retângulo do input em coordenadas de viewport: a lista é position:fixed,
  // então este é o retângulo que a posiciona.
  const [retangulo, setRetangulo] = useState({ topo: 0, esquerda: 0, largura: 0 })
  const caixaRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listaRef = useRef<HTMLUListElement>(null)

  const medirInput = React.useCallback(() => {
    const r = inputRef.current?.getBoundingClientRect()
    if (r) setRetangulo({ topo: r.bottom, esquerda: r.left, largura: r.width })
  }, [])

  // Recalcula a posição da lista sempre que ela abre — e depois, quando a
  // rolagem é do contêiner (o editor de itens rola a própria área), os
  // eventos de scroll da janela não chegam: escuta em fase de CAPTURA.
  useLayoutEffect(() => {
    if (!aberto) return
    medirInput()
    window.addEventListener('resize', medirInput)
    window.addEventListener('scroll', medirInput, true)
    return () => {
      window.removeEventListener('resize', medirInput)
      window.removeEventListener('scroll', medirInput, true)
    }
  }, [aberto, medirInput])

  // Fecha ao clicar fora (mesmo padrão do BuscaComLista); dentro da lista
  // (portal) conta como "dentro", ou o mousedown nela fecharia o combobox.
  useEffect(() => {
    const fora = (e: MouseEvent) => {
      const alvo = e.target as Node
      if (caixaRef.current?.contains(alvo) || listaRef.current?.contains(alvo)) return
      setAberto(false)
    }
    document.addEventListener('mousedown', fora)
    return () => document.removeEventListener('mousedown', fora)
  }, [])

  // A busca da casa: contém, sem acento, sem maiúscula
  const filtradas = useMemo(() => {
    const termo = valor.trim()
    const base = termo
      ? opcoes.filter((o) => casaBusca(`${o.nome} ${o.detalhe || ''}`, termo))
      : opcoes
    return base.slice(0, 30)
  }, [opcoes, valor])

  useEffect(() => {
    setAtivo(0)
  }, [valor, opcoes])

  useEffect(() => {
    const el = listaRef.current?.children[ativo] as HTMLElement | undefined
    el?.scrollIntoView({ block: 'nearest' })
  }, [ativo, aberto])

  const escolher = (opcao: OpcaoAutocomplete) => {
    onChange(opcao.nome)
    aoEscolher?.(opcao)
    setAberto(false)
    inputRef.current?.focus()
  }

  const abrirComFiltro = (texto: string) => {
    onChange(texto)
    setAberto(true)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!aberto || filtradas.length === 0) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setAtivo((a) => (a + 1) % filtradas.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setAtivo((a) => (a - 1 + filtradas.length) % filtradas.length)
    } else if (e.key === 'Enter') {
      const op = filtradas[ativo]
      if (op) {
        e.preventDefault()
        escolher(op)
      }
    } else if (e.key === 'Escape') {
      setAberto(false)
    }
  }

  return (
    <div ref={caixaRef} className={cn('relative', className)}>
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        aria-expanded={aberto}
        aria-controls={id ? `${id}-lista` : undefined}
        aria-autocomplete="list"
        autoComplete="off"
        value={valor}
        onChange={(e) => abrirComFiltro(e.target.value)}
        onFocus={() => setAberto(true)}
        onKeyDown={onKeyDown}
        required={required}
        placeholder={placeholder}
        className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
      />

      {aberto &&
        createPortal(
          <ul
            id={id ? `${id}-lista` : undefined}
            ref={listaRef}
            role="listbox"
            aria-label="Sugestões de procedimento"
            className="fixed z-[60] rounded-lg border border-slate-200 bg-white shadow-lg overflow-y-auto"
            style={{
              top: retangulo.topo + 4,
              left: retangulo.esquerda,
              width: Math.max(retangulo.largura, 288),
              maxHeight: 200,
            }}
          >
            {filtradas.length === 0 ? (
              <li className="p-3 text-center text-[11px] text-slate-500" aria-selected={false}>
                Nada encontrado com esse termo.
              </li>
            ) : (
              filtradas.map((op, i) => (
                <li key={op.id} role="option" aria-selected={i === ativo}>
                  <button
                    type="button"
                    // onMouseDown para escolher antes do blur do input
                    onMouseDown={(e) => {
                      e.preventDefault()
                      escolher(op)
                    }}
                    onMouseEnter={() => setAtivo(i)}
                    className={cn(
                      'w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition-colors',
                      i === ativo
                        ? 'bg-marca-vermelho-claro/60'
                        : 'hover:bg-marca-vermelho-claro/40',
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block text-xs font-medium text-slate-900 truncate">
                        {op.nome}
                      </span>
                      {op.detalhe && (
                        <span className="block text-[11px] text-slate-500 truncate">
                          {op.detalhe}
                        </span>
                      )}
                    </span>
                    {i === ativo && <Check className="w-3.5 h-3.5 text-marca-vermelho shrink-0" />}
                  </button>
                </li>
              ))
            )}
          </ul>,
          document.body,
        )}
    </div>
  )
}
