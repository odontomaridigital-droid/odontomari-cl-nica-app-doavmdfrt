import React, { useCallback, useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { pacientesService, consultasService } from '@/services/clinica'
import { Consulta, Paciente } from '@/types'
import { useAuth } from '@/contexts/AuthContext'
import { PacienteAvatar } from '@/components/PacienteAvatar'
import { DialogPaciente } from '@/components/pacientes/DialogPaciente'
import { DialogArquivarPaciente } from '@/components/pacientes/DialogArquivarPaciente'
import { PacientesArquivadosAba } from '@/components/pacientes/PacientesArquivadosAba'
import { hojeIso } from '@/lib/datas'
import { casaBusca } from '@/lib/busca'
import { formatDateBr } from '@/lib/formatters'
import { ultimoAtendimentoPorPaciente } from '@/lib/ultimoAtendimento'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import {
  Archive,
  Loader2,
  Users,
  Search,
  Plus,
  Phone,
  Mail,
  Calendar,
  Clock,
  Edit2,
  Info,
  FileText,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { TourGuiado, PassoTour } from '@/components/tour/TourGuiado'

/**
 * Passos do tour de Pacientes (texto final do dono, 11/12/2026).
 * "Novo Paciente" é escrita: a conta `leitura` não vê esse passo.
 */
const PASSOS_PACIENTES: PassoTour[] = [
  { alvo: 'pa-busca', texto: 'Nome, telefone ou CPF. Ignora acento e maiúscula.' },
  {
    alvo: 'pa-abas',
    texto: 'Arquivado saiu do acompanhamento, mas não some do histórico.',
  },
  {
    alvo: 'pa-novo',
    texto: 'Só nome e telefone são obrigatórios no começo.',
    somenteEquipe: true,
  },
  { alvo: 'pa-prontuario', texto: 'Evolução, odontograma, exames, receitas, financeiro.' },
  { alvo: 'pa-agendar', texto: 'Marca a consulta já com o paciente escolhido.' },
]

/**
 * Prefetch do chunk do Prontuário (performance de carregamento — pedido da
 * usuária, 10/12/2026). Ao passar o mouse/tocar no card do paciente, baixa o
 * MESMO módulo que o React.lazy do App.tsx importa; o navegador guarda o
 * JavaScript em cache, então navegar em seguida não espera o download. O
 * carregamento de dados do Prontuário não muda — só o chunk chega antes.
 */
const prefetchProntuario = () => {
  import('./Prontuario')
}

/** Aviso do S2 — exclusão não existe mais; arquivamento é a alternativa. */
export const AVISO_EXCLUSAO_SUSPENSA =
  'A exclusão de pacientes não existe mais: o cadastro pode ser arquivado (somente pelo administrador) e os dados ficam guardados para consulta futura.'

/** Q4 — quantos pacientes por bloco de exibição ("carregar mais"). */
const QTD_POR_BLOCO = 60

export const PacientesPage: React.FC = () => {
  const { isAdmin, isLeitura } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()

  const [pacientes, setPacientes] = useState<Paciente[]>([])
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [loading, setLoading] = useState<boolean>(true)

  // S2 — aba Arquivados (só admin): lista própria + fluxo de arquivar/desarquivar
  const [aba, setAba] = useState<'ativos' | 'arquivados'>('ativos')
  const [arquivados, setArquivados] = useState<Paciente[]>([])
  const [carregandoArquivados, setCarregandoArquivados] = useState<boolean>(false)
  const [arquivandoPaciente, setArquivandoPaciente] = useState<Paciente | null>(null)
  const [consultasFuturas, setConsultasFuturas] = useState<Consulta[]>([])
  const [desarquivandoId, setDesarquivandoId] = useState<string | null>(null)

  // Diálogo de paciente (criar e editar) — componente único, também usado pela
  // Agenda (botão "Dados do paciente" no diálogo da consulta).
  const [dialogPacienteOpen, setDialogPacienteOpen] = useState<boolean>(false)
  const [pacienteEmEdicao, setPacienteEmEdicao] = useState<Paciente | null>(null)

  // Último atendimento de cada paciente — 1 busca única de consultas realizadas,
  // derivada em memória (mesmo padrão de src/lib/oportunidades.ts), sem N+1.
  const [ultimos, setUltimos] = useState<Record<string, Consulta>>({})
  const [carregandoUltimos, setCarregandoUltimos] = useState<boolean>(true)

  // S2 — abre o diálogo de arquivamento; busca consultas futuras para avisar.
  const handleAbrirArquivar = async (p: Paciente, e: React.MouseEvent) => {
    e.stopPropagation()
    setArquivandoPaciente(p)
    setConsultasFuturas([])
    try {
      const doPaciente = await consultasService.getByPaciente(p.id)
      const hoje = hojeIso()
      setConsultasFuturas(
        doPaciente.filter(
          (c) => (c.status === 'agendada' || c.status === 'confirmada') && c.data >= hoje,
        ),
      )
    } catch {
      // Sem o aviso de consulta futura o arquivamento continua possível.
    }
  }

  const handleConfirmarArquivar = async (motivo: string) => {
    if (!arquivandoPaciente) return
    await pacientesService.arquivarPaciente(arquivandoPaciente.id, motivo)
    toast({
      title: 'Paciente arquivado',
      description: 'Os dados ficam guardados para consulta futura.',
    })
    setArquivandoPaciente(null)
    setAba('ativos')
    await Promise.all([loadPacientes(), carregarArquivados()])
  }

  const handleDesarquivar = async (p: Paciente) => {
    setDesarquivandoId(p.id)
    try {
      await pacientesService.desarquivarPaciente(p.id)
      toast({ title: 'Paciente desarquivado', description: `${p.nome} voltou às listas comuns.` })
      await Promise.all([loadPacientes(), carregarArquivados()])
    } catch (err: any) {
      toast({
        title: 'Erro ao desarquivar',
        description: err.message,
        variant: 'destructive',
      })
    } finally {
      setDesarquivandoId(null)
    }
  }

  useEffect(() => {
    if (aba === 'arquivados') carregarArquivados()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aba])

  // C7 — a lista inteira vem do servidor uma vez e a busca filtra LOCAL, sem
  // acento (o filtro `~` do banco não acha 'jose' em 'José'). Lista de clínica
  // é pequena — nada de trocar de requisição a cada tecla.
  const loadPacientes = async () => {
    setLoading(true)
    try {
      const data = await pacientesService.getAll()
      setPacientes(data)
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar pacientes',
        description: err.message,
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  // S2 — pacientes arquivados (somente admin vê a aba e carrega a lista).
  const carregarArquivados = async () => {
    if (!isAdmin || isLeitura) return
    setCarregandoArquivados(true)
    try {
      setArquivados(await pacientesService.getArquivados())
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar arquivados',
        description: err.message,
        variant: 'destructive',
      })
    } finally {
      setCarregandoArquivados(false)
    }
  }

  useEffect(() => {
    loadPacientes()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Consultas realizadas — busca ÚNICA (sem N+1); a "última" de cada paciente é
  // derivada em memória. Recarrega junto com a lista (ex.: após nova consulta).
  const carregarUltimos = async () => {
    setCarregandoUltimos(true)
    try {
      const realizadas = await consultasService.getUltimasRealizadas()
      setUltimos(ultimoAtendimentoPorPaciente(realizadas))
    } catch {
      // A coluna de último atendimento simplesmente não aparece.
    } finally {
      setCarregandoUltimos(false)
    }
  }

  useEffect(() => {
    carregarUltimos()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleSearchSubmit = (e: React.FormEvent) => {
    // C7 — a filtragem é local (pacientesFiltrados abaixo); nada a recarregar.
    // Sem preventDefault o form recarregaria a página — só segurar o submit.
    e.preventDefault()
  }

  const handleOpenCreate = () => {
    if (isLeitura) return
    setPacienteEmEdicao(null)
    setDialogPacienteOpen(true)
  }

  const handleOpenEdit = (p: Paciente, e: React.MouseEvent) => {
    e.stopPropagation()
    if (isLeitura) return
    setPacienteEmEdicao(p)
    setDialogPacienteOpen(true)
  }

  /**
   * Após o DialogPaciente gravar: avisa (toast único, fora do diálogo) e
   * recarrega a lista — mantendo o comportamento de antes da extração.
   */
  const handlePacienteSalvo = async (salvo: Paciente) => {
    toast({
      title: pacienteEmEdicao
        ? 'Paciente atualizado com sucesso!'
        : 'Paciente cadastrado com sucesso!',
      description: salvo.nome,
    })
    await Promise.all([loadPacientes(), carregarUltimos()])
  }

  // C7 — busca sem acento, em memória: 'jose' acha 'José' (nome, telefone ou CPF).
  // Telefone e CPF comparam só os DÍGITOS: o banco guarda "24 99938-8589" e a
  // pessoa digita "(24) 99938-8589" ou "24999388589" — comparar a string crua
  // fazia a busca falhar por causa de espaço, traço e parêntese.
  const pacientesFiltrados = useMemo(() => {
    const q = searchQuery.trim()
    if (!q) return pacientes
    const digitos = q.replace(/\D/g, '')
    return pacientes.filter(
      (p) =>
        casaBusca(p.nome, q) ||
        (digitos.length > 0 && (p.telefone || '').replace(/\D/g, '').includes(digitos)) ||
        (digitos.length > 0 && (p.cpf || '').replace(/\D/g, '').includes(digitos)),
    )
  }, [pacientes, searchQuery])

  // Q4 — paginação de EXIBIÇÃO: a lista inteira segue em memória (a busca sem
  // acento e os totais continuam calculando sobre TUDO); só o desenho da lista
  // é fatiado, em blocos, com o botão "carregar mais".
  const [qtdExibida, setQtdExibida] = useState(QTD_POR_BLOCO)
  const pacientesVisiveis = useMemo(
    () => pacientesFiltrados.slice(0, qtdExibida),
    [pacientesFiltrados, qtdExibida],
  )
  useEffect(() => {
    setQtdExibida(QTD_POR_BLOCO)
  }, [searchQuery, aba])
  const aoExibirMais = useCallback(() => setQtdExibida((n) => n + QTD_POR_BLOCO), [])
  const aindaFaltamPacientes = pacientesFiltrados.length > pacientesVisiveis.length

  // S2 do plano de correções: a exclusão de pacientes está SUSPENSA — o botão
  // saiu da lista e o aviso abaixo explica. O servidor também recusa qualquer
  // tentativa (migração 0059), e `pacientesService.update` registra o log de
  // auditoria ("editou paciente") — igual em qualquer porta de edição.
  return (
    <div className="space-y-6 pb-16 md:pb-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-6 h-6 text-marca-vermelho" />
            Pacientes
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            Cadastros, histórico de consultas e prontuário odontológico
          </p>
        </div>

        {!isLeitura && (
          <Button
            data-tour="pa-novo"
            onClick={handleOpenCreate}
            className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white text-xs sm:text-sm h-9"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Novo Paciente
          </Button>
        )}
      </div>

      {/* S2 — abas Ativos / Arquivados (a de arquivados só existe para admin) */}
      <div
        data-tour="pa-abas"
        className="flex items-center gap-1.5"
        role="tablist"
        aria-label="Listas de pacientes"
      >
        <button
          type="button"
          role="tab"
          aria-selected={aba === 'ativos'}
          onClick={() => setAba('ativos')}
          className={`text-xs sm:text-sm px-3.5 py-1.5 rounded-full border font-medium transition-colors ${
            aba === 'ativos'
              ? 'bg-marca-vermelho text-white border-marca-vermelho'
              : 'bg-white text-slate-600 border-slate-200 hover:border-marca-vermelho'
          }`}
        >
          Ativos
        </button>
        {isAdmin && !isLeitura && (
          <button
            type="button"
            role="tab"
            aria-selected={aba === 'arquivados'}
            onClick={() => setAba('arquivados')}
            className={`text-xs sm:text-sm px-3.5 py-1.5 rounded-full border font-medium transition-colors flex items-center gap-1.5 ${
              aba === 'arquivados'
                ? 'bg-slate-700 text-white border-slate-700'
                : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400'
            }`}
          >
            <Archive className="w-3.5 h-3.5" />
            Arquivados
            {arquivados.length > 0 && (
              <span className="text-[10px] bg-white/20 rounded-full px-1.5 py-0.5">
                {arquivados.length}
              </span>
            )}
          </button>
        )}
      </div>

      {aba === 'arquivados' ? (
        <PacientesArquivadosAba
          pacientes={arquivados}
          loading={carregandoArquivados}
          desarquivandoId={desarquivandoId}
          onDesarquivar={handleDesarquivar}
        />
      ) : loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-8 h-8 text-marca-vermelho animate-spin" />
        </div>
      ) : (
        <>
          {/* Busca */}
          <form data-tour="pa-busca" onSubmit={handleSearchSubmit} className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar paciente por nome, telefone ou CPF..."
              aria-label="Buscar pacientes"
              className="pl-10 text-xs sm:text-sm"
            />
          </form>

          {/* Lista de pacientes */}
          {pacientesVisiveis.length === 0 ? (
            <Card>
              <CardContent className="py-16 text-center">
                <Users className="w-12 h-12 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-500 font-medium">
                  {searchQuery
                    ? 'Nenhum paciente encontrado para essa busca.'
                    : 'Nenhum paciente cadastrado ainda.'}
                </p>
                {!searchQuery && !isLeitura && (
                  <Button
                    onClick={handleOpenCreate}
                    className="mt-4 bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
                  >
                    <Plus className="w-4 h-4 mr-1.5" />
                    Cadastrar primeiro paciente
                  </Button>
                )}
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4" data-testid="lista-pacientes">
              {pacientesVisiveis.map((p) => {
                const ultimo = ultimos[p.id]
                return (
                  <Card
                    key={p.id}
                    className="hover:shadow-md transition-shadow cursor-pointer"
                    onMouseEnter={prefetchProntuario}
                    onTouchStart={prefetchProntuario}
                    onClick={() => navigate(`/pacientes/${p.id}/prontuario`)}
                  >
                    <CardContent className="p-4 space-y-3">
                      {/* Topo do card: avatar + nome e contatos; ações à direita */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <PacienteAvatar
                            paciente={p}
                            className="w-12 h-12"
                            textClassName="text-sm"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold text-slate-900 text-base truncate">
                              {p.nome}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-600 mt-0.5">
                              {p.telefone && (
                                <span className="flex items-center gap-1">
                                  <Phone className="w-3 h-3 text-slate-400" />
                                  {p.telefone}
                                </span>
                              )}
                              {p.data_nascimento && (
                                <span className="flex items-center gap-1">
                                  <Calendar className="w-3 h-3 text-slate-400" />
                                  Nasc: {formatDateBr(p.data_nascimento.split(' ')[0])}
                                </span>
                              )}
                              {p.email && (
                                <span className="flex items-center gap-1 min-w-0">
                                  <Mail className="w-3 h-3 text-slate-400" />
                                  <span className="truncate max-w-[200px]">{p.email}</span>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        {/* Ações — em botões, FORA do clique do card (a regra da
                        usuária: clique no card abre o prontuário; os atalhos de
                        editar/arquivar existem aqui, no canto superior direito). */}
                        <div className="flex items-center gap-1 shrink-0">
                          {!isLeitura && (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Editar paciente ${p.nome}`}
                              onClick={(e) => handleOpenEdit(p, e)}
                              className="h-8 w-8 text-slate-400 hover:text-marca-vermelho"
                            >
                              <Edit2 className="w-4 h-4" />
                            </Button>
                          )}
                          {isAdmin && !isLeitura && (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Arquivar paciente ${p.nome}`}
                              onClick={(e) => handleAbrirArquivar(p, e)}
                              className="h-8 w-8 text-slate-400 hover:text-slate-600"
                            >
                              <Archive className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      </div>

                      {/* Rodapé do card: último atendimento, prontuário e agendar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                        <span className="flex items-center gap-1 text-xs text-slate-500">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          Último atendimento: {ultimo ? formatDateBr(ultimo.data) : '—'}
                        </span>
                        <button
                          type="button"
                          className="flex items-center gap-1 text-xs font-medium text-marca-vermelho hover:text-marca-vermelho-escuro"
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate(`/pacientes/${p.id}/prontuario`)
                          }}
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span data-tour="pa-prontuario">Abrir Prontuário &amp; Histórico →</span>
                        </button>
                        <Button
                          data-tour="pa-agendar"
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs text-slate-700"
                          onClick={(e) => {
                            e.stopPropagation()
                            navigate(`/novo-agendamento?pacienteId=${p.id}`)
                          }}
                        >
                          <Clock className="w-3.5 h-3.5 mr-1 text-marca-vermelho" />
                          Agendar Consulta
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
              {aindaFaltamPacientes && (
                <div className="text-center pt-2">
                  <Button variant="outline" onClick={aoExibirMais} className="text-xs sm:text-sm">
                    Carregar mais ({pacientesFiltrados.length - pacientesVisiveis.length} restantes)
                  </Button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Diálogo de paciente (criar e editar) — o mesmo da Agenda */}
      <DialogPaciente
        open={dialogPacienteOpen}
        paciente={pacienteEmEdicao}
        onOpenChange={setDialogPacienteOpen}
        onSalvo={handlePacienteSalvo}
        onErro={(title, description) => toast({ title, description, variant: 'destructive' })}
      />

      {/* Arquivar paciente (só admin) */}
      {arquivandoPaciente && (
        <DialogArquivarPaciente
          paciente={arquivandoPaciente}
          consultasFuturas={consultasFuturas}
          onFechar={() => setArquivandoPaciente(null)}
          onConfirmar={handleConfirmarArquivar}
        />
      )}

      {/* Aviso do S2 — exclusão de pacientes suspensa (explicativo) */}
      <div className="flex items-start gap-2 text-[11px] text-slate-500">
        <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
        <p>{AVISO_EXCLUSAO_SUSPENSA}</p>
      </div>

      {/* Passo a passo guiado (1ª visita abre sozinho; "?" reabre sempre) */}
      <TourGuiado
        tela="pacientes"
        rotulo="de pacientes"
        pronto={!loading}
        passos={PASSOS_PACIENTES}
      />
    </div>
  )
}
