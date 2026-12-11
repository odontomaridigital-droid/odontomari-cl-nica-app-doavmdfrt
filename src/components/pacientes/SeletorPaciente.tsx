import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Search, X, Plus, UserPlus, Loader2 } from 'lucide-react'
import { casaBusca } from '@/lib/busca'
import { Paciente } from '@/types'
import { pacientesService } from '@/services/clinica'
import { formatPhone, formatDateBr } from '@/lib/formatters'
import { Button } from '@/components/ui/button'
import { DialogPaciente } from '@/components/pacientes/DialogPaciente'

/**
 * SeletorPaciente — escolher o paciente numa busca de verdade.
 *
 * Por que existe: o diálogo de Novo Planejamento usava um <select> nativo com
 * 546 opções. Para achar um paciente era preciso rolar uma lista gigante, e
 * com o teclado no celular o navegador abria o seletor do sistema. Aqui é
 * digitar e ver.
 *
 * Sobre "busca no servidor": o banco (PocketBase) compara texto com `~`, que
 * NÃO ignora acento — 'jose' não acha 'José'. Ignorar acento no servidor
 * exigiria uma coluna normalizada, isto é, uma migração; esta rodada foi
 * combinada sem migração. Então o índice de busca vem do servidor UMA vez,
 * com só quatro campos (id, nome, telefone, cpf): ~545 pacientes em dezenas
 * de KB, contra os 720 KB da lista inteira — e o casamento sem acento
 * acontece aqui, na hora, sem ida e volta a cada tecla.
 *
 * Também cadastra paciente novo sem fechar o diálogo: o formulário é o mesmo
 * da tela de Pacientes (DialogPaciente).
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
  const [indice, setIndice] = useState<Paciente[]>([])
  const [carregando, setCarregando] = useState<boolean>(true)
  const [texto, setTexto] = useState<string>('')
  const [aberto, setAberto] = useState<boolean>(abrirAoFocar)
  const [cadastroAberto, setCadastroAberto] = useState<boolean>(false)
  const caixaRef = useRef<HTMLDivElement>(null)

  const carregar = async () => {
    try {
      const lista = await pacientesService.getIndiceBusca()
      setIndice(lista)
    } catch {
      setIndice([])
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // fecha ao clicar fora
  useEffect(() => {
    const fora = (e: MouseEvent) => {
      if (caixaRef.current && !caixaRef.current.contains(e.target as Node)) setAberto(false)
    }
    document.addEventListener('mousedown', fora)
    return () => document.removeEventListener('mousedown', fora)
  }, [])

  const selecionado = useMemo(() => {
    const achado = indice.find((p) => p.id === value)
    if (achado) return achado
    return value ? ({ id: value, nome: 'Paciente selecionado' } as Paciente) : null
  }, [indice, value])

  const filtrados = useMemo(() => {
    const q = texto.trim()
    if (!q) return indice.slice(0, 12)
    const digitos = q.replace(/\D/g, '')
    return indice
      .filter((p) => {
        if (casaBusca(p.nome || '', q)) return true
        if (casaBusca(p.telefone || '', q)) return true
        if (digitos.length >= 3) {
          const tel = (p.telefone || '').replace(/\D/g, '')
          if (tel.includes(digitos)) return true
          if ((p.cpf || '').replace(/\D/g, '').includes(digitos)) return true
        }
        return casaBusca(p.cpf || '', q)
      })
      .slice(0, 30)
  }, [indice, texto])

  const escolher = (p: Paciente) => {
    onChange(p.id)
    onSelecionarPaciente?.(p)
    setTexto('')
    setAberto(false)
  }

  const limpar = () => {
    onChange('')
    onSelecionarPaciente?.(null)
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
          {filtrados.length === 0 ? (
            <div className="p-3 text-center">
              <p className="text-[11px] text-slate-500">
                {carregando ? 'Carregando pacientes...' : 'Nenhum paciente encontrado.'}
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
              {filtrados.map((p) => (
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
                      {p.ultima_consulta
                        ? ` • última consulta: ${formatDateBr(p.ultima_consulta)}`
                        : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {permitirCadastro && filtrados.length > 0 && (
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

      {/* Cadastro dentro do diálogo: ao salvar, o novo paciente já fica escolhido */}
      <DialogPaciente
        open={cadastroAberto}
        paciente={null}
        onOpenChange={setCadastroAberto}
        onSalvo={(novo) => {
          setCadastroAberto(false)
          setIndice((prev) => [
            ...prev,
            {
              ...novo,
              ultima_consulta: novo.created ? String(novo.created).slice(0, 10) : '',
            } as Paciente,
          ])
          onChange(novo.id)
          onSelecionarPaciente?.(novo)
          setTexto('')
        }}
        onErro={onErro || (() => {})}
      />
    </div>
  )
}
