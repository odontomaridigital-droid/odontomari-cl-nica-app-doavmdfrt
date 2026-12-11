import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Search, X, Plus, UserPlus, Loader2 } from 'lucide-react'
import { Paciente } from '@/types'
import { buscarPacientes, contarPacientesAtivos, ultimasConsultas } from '@/lib/pacientesBusca'
import { pacientesService } from '@/services/clinica'
import { formatPhone, formatDateBr } from '@/lib/formatters'
import { useDebounce } from '@/hooks/use-debounce'
import { Button } from '@/components/ui/button'
import { DialogPaciente } from '@/components/pacientes/DialogPaciente'

/**
 * SeletorPaciente — escolher o paciente numa busca de verdade.
 *
 * Por que existe: o diálogo de Novo Planejamento usava um <select> nativo com
 * todas as opções do banco. Para achar um paciente era preciso rolar uma lista
 * gigante, e no celular o navegador abria o seletor do sistema.
 *
 * Como funciona (11/12/2026):
 *  • A busca vai AO SERVIDOR, com filtro — não desce a lista inteira. Cada
 *    linha da lista é uma página de até 30 pacientes, em ordem alfabética.
 *  • O acento é resolvido em src/lib/pacientesBusca.ts: o banco não ignora
 *    acento (`~` é LIKE), então, quando o termo exato não acha nada, uma
 *    segunda consulta usa um prefixo sem acento e o casamento termina aqui.
 *    Assim "Franciane" acha "Franciâne" sem precisar de migração.
 *  • Cada linha mostra nome, telefone e a última consulta.
 *  • O contador embaixo diz "X de Y": quantos casaram com o termo e quantos
 *    pacientes ativos existem.
 *  • Cadastra paciente novo sem fechar o diálogo (DialogPaciente).
 */
interface Props {
  /** Id selecionado (controlado de fora) */
  value: string
  onChange: (id: string) => void
  /** Avisos de erro do cadastro (toast de quem abriu) */
  onErro?: (title: string, description: string) => void
  /** O paciente escolhido, para quem precisar do registro inteiro */
  onSelecionarPaciente?: (paciente: Paciente | null) => void
  /** Texto do campo */
  placeholder?: string
  /** Mostra o botão de cadastrar paciente novo */
  permitirCadastro?: boolean
  /** Já abre a lista ao aparecer */
  abrirAoFocar?: boolean
  className?: string
}

const LIMITE_LISTA = 30

export const SeletorPaciente: React.FC<Props> = ({
  value,
  onChange,
  onErro,
  onSelecionarPaciente,
  placeholder = 'Buscar paciente por nome, telefone ou CPF...',
  permitirCadastro = true,
  abrirAoFocar = false,
  className = '',
}) => {
  const [itens, setItens] = useState<Paciente[]>([])
  const [totalTermo, setTotalTermo] = useState<number>(0)
  const [totalAtivos, setTotalAtivos] = useState<number>(0)
  const [ultimas, setUltimas] = useState<Record<string, string>>({})
  const [carregando, setCarregando] = useState<boolean>(true)
  const [texto, setTexto] = useState<string>('')
  const [aberto, setAberto] = useState<boolean>(abrirAoFocar)
  const [cadastroAberto, setCadastroAberto] = useState<boolean>(false)
  /** O registro do paciente escolhido, quando ele não está na página atual */
  const [escolhido, setEscolhido] = useState<Paciente | null>(null)
  const caixaRef = useRef<HTMLDivElement>(null)
  /** Descarta a resposta de uma busca que já foi substituída por outra */
  const buscaAtual = useRef<number>(0)

  const textoComAtraso = useDebounce(texto, 350)

  // Total de pacientes ativos — o "Y" do contador. Uma vez por montagem.
  useEffect(() => {
    let vivo = true
    contarPacientesAtivos()
      .then((n) => {
        if (vivo) setTotalAtivos(n)
      })
      .catch(() => {})
    return () => {
      vivo = false
    }
  }, [])

  // A busca de verdade: roda quando o texto (com atraso) muda.
  useEffect(() => {
    const id = ++buscaAtual.current
    setCarregando(true)
    buscarPacientes(textoComAtraso, LIMITE_LISTA)
      .then(async (r) => {
        if (buscaAtual.current !== id) return // chegou tarde: outra busca vale
        setItens(r.itens)
        setTotalTermo(r.total)
        if (r.itens.length > 0) {
          try {
            const mapa = await ultimasConsultas(r.itens.map((p) => p.id))
            if (buscaAtual.current === id) setUltimas(mapa)
          } catch {
            // a última consulta é informação secundária: sem ela a lista segue
          }
        }
      })
      .catch(() => {
        if (buscaAtual.current === id) {
          setItens([])
          setTotalTermo(0)
        }
      })
      .finally(() => {
        if (buscaAtual.current === id) setCarregando(false)
      })
  }, [textoComAtraso])

  // Paciente escolhido que não está na lista atual (ex.: veio do prontuário):
  // busca o registro uma vez para mostrar nome e telefone.
  useEffect(() => {
    if (!value) {
      setEscolhido(null)
      return
    }
    const naLista = itens.find((p) => p.id === value)
    if (naLista) {
      setEscolhido(naLista)
      return
    }
    let vivo = true
    pacientesService
      .getById(value)
      .then((p) => {
        if (vivo) setEscolhido(p)
      })
      .catch(() => {})
    return () => {
      vivo = false
    }
  }, [value, itens])

  // fecha ao clicar fora
  useEffect(() => {
    const fora = (e: MouseEvent) => {
      if (caixaRef.current && !caixaRef.current.contains(e.target as Node)) setAberto(false)
    }
    document.addEventListener('mousedown', fora)
    return () => document.removeEventListener('mousedown', fora)
  }, [])

  const selecionado = value ? escolhido : null

  const contador = useMemo(() => {
    const x = texto.trim() ? totalTermo : itens.length
    const y = totalAtivos || totalTermo
    if (!y) return ''
    return `${x} de ${y}`
  }, [texto, totalTermo, totalAtivos, itens.length])

  const escolher = (p: Paciente) => {
    onChange(p.id)
    onSelecionarPaciente?.(p)
    setEscolhido(p)
    setTexto('')
    setAberto(false)
  }

  const limpar = () => {
    onChange('')
    onSelecionarPaciente?.(null)
    setEscolhido(null)
    setTexto('')
    setCadastroAberto(false)
  }

  return (
    <div ref={caixaRef} className={`relative ${className}`}>
      {/* Paciente já escolhido: mostra o nome e deixa trocar */}
      {selecionado ? (
        <div className="flex items-center justify-between gap-2 h-10 px-3 rounded-md border border-slate-300 bg-white">
          <span className="min-w-0">
            <span className="block text-xs sm:text-sm font-medium text-slate-900 truncate">
              {selecionado.nome}
            </span>
            {selecionado.telefone ? (
              <span className="block text-[11px] text-slate-500">
                {formatPhone(selecionado.telefone)}
              </span>
            ) : null}
          </span>
          <button
            type="button"
            onClick={limpar}
            className="text-slate-400 hover:text-slate-700 shrink-0"
            title="Trocar paciente"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={texto}
            onChange={(e) => {
              setTexto(e.target.value)
              setAberto(true)
            }}
            onFocus={() => setAberto(true)}
            placeholder={placeholder}
            className="w-full h-10 rounded-md border border-slate-300 bg-white pl-8 pr-8 text-xs sm:text-sm outline-none focus:border-marca-vermelho"
          />
          {carregando ? (
            <Loader2 className="w-4 h-4 text-slate-300 absolute right-2.5 top-1/2 -translate-y-1/2 animate-spin" />
          ) : texto ? (
            <button
              type="button"
              onClick={() => setTexto('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              title="Limpar"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : null}
        </div>
      )}

      {aberto && !selecionado && (
        <div className="absolute z-40 left-0 right-0 mt-1 rounded-lg border border-slate-200 bg-white shadow-lg overflow-y-auto max-h-64">
          {itens.length === 0 ? (
            <div className="p-3 text-center">
              <p className="text-[11px] text-slate-500">
                {carregando ? 'Buscando pacientes...' : 'Nenhum paciente encontrado.'}
              </p>
              {permitirCadastro && !carregando && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-2 text-xs h-8"
                  onClick={() => {
                    setCadastroAberto(true)
                    setAberto(false)
                  }}
                >
                  <UserPlus className="w-3.5 h-3.5 mr-1" />
                  Cadastrar paciente novo
                </Button>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {itens.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => escolher(p)}
                    className="w-full text-left px-3 py-2 hover:bg-marca-vermelho-claro/60 transition-colors"
                  >
                    <span className="block text-xs font-medium text-slate-900 truncate">
                      {p.nome}
                    </span>
                    <span className="block text-[11px] text-slate-500 truncate">
                      {p.telefone ? formatPhone(p.telefone) : 'sem telefone'}
                      {ultimas[p.id] ? ` • última consulta: ${formatDateBr(ultimas[p.id])}` : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {permitirCadastro && itens.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setCadastroAberto(true)
                setAberto(false)
              }}
              className="w-full text-left px-3 py-2 border-t border-slate-100 text-[11px] font-medium text-marca-vermelho hover:bg-marca-vermelho-claro/40 flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Cadastrar paciente novo
            </button>
          )}
        </div>
      )}

      {/* Contador "X de Y" — quantos casaram com o termo e quantos ativos existem */}
      {!selecionado && contador && (
        <p className="text-[10px] text-slate-400 mt-1" data-teste="contador-pacientes">
          {contador}
        </p>
      )}

      {/* Cadastro dentro do diálogo: ao salvar, o novo paciente já fica escolhido */}
      <DialogPaciente
        open={cadastroAberto}
        paciente={null}
        onOpenChange={setCadastroAberto}
        onSalvo={(novo) => {
          setCadastroAberto(false)
          setItens((prev) => [novo, ...prev.filter((p) => p.id !== novo.id)])
          setTotalTermo((n) => n + 1)
          setTotalAtivos((n) => (n ? n + 1 : n))
          setEscolhido(novo)
          onChange(novo.id)
          onSelecionarPaciente?.(novo)
          setTexto('')
        }}
        onErro={onErro || (() => {})}
      />
    </div>
  )
}
