import React, { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { configuracoesService, tiposAtendimentoService, bloqueiosService } from '@/services/clinica'
import { CatalogoProcedimentos } from '@/components/config/CatalogoProcedimentos'
import { CatalogoPagamentos } from '@/components/config/CatalogoPagamentos'
import { CatalogoMensagens } from '@/components/config/CatalogoMensagens'
import { GestaoUsuarios } from '@/components/config/GestaoUsuarios'
import { ClinicaConfig, TipoAtendimento, BloqueioAgenda } from '@/types'
import { formatCurrency, formatDateBr, formatValorInput, parseValorInput } from '@/lib/formatters'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { CatalogoMedicamentos } from '@/components/config/CatalogoMedicamentos'
import { ModelosReceita } from '@/components/config/ModelosReceita'
import { ModelosDocumento } from '@/components/config/ModelosDocumento'
import { CorrecoesIAPainel } from '@/components/config/CorrecoesIAPainel'
import { CatalogoFinanceiro } from '@/components/config/CatalogoFinanceiro'
import ConveniosAba from '@/components/config/ConveniosAba'
import ReceitaDigitalAba from '@/components/config/ReceitaDigitalAba'
import { DentistasAba } from '@/components/config/DentistasAba'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import {
  Settings,
  Clock,
  Calendar,
  Lock,
  Plus,
  Trash2,
  Edit2,
  Check,
  Shield,
  Stethoscope,
  CalendarClock,
  Target,
  CircleHelp,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { CampoComIA } from '@/components/voz/CampoComIA'
import { Switch } from '@/components/ui/switch'
import { toursHabilitadas, definirToursHabilitadas } from '@/services/tours'

export const ConfiguracoesPage: React.FC = () => {
  const { isAdmin, user } = useAuth()
  const { toast } = useToast()
  const [searchParams] = useSearchParams()
  /** Aba inicial: /configuracoes?aba=financeiro abre direto na aba do Financeiro */
  const [aba, setAba] = useState<string>(() => searchParams.get('aba') || 'geral')

  const [loading, setLoading] = useState<boolean>(true)
  const [config, setConfig] = useState<ClinicaConfig | null>(null)
  const [tipos, setTipos] = useState<TipoAtendimento[]>([])
  const [bloqueios, setBloqueios] = useState<BloqueioAgenda[]>([])

  // Config Form
  const [horarioInicio, setHorarioInicio] = useState('08:00')
  const [horarioFim, setHorarioFim] = useState('18:00')
  const [intervaloMinutos, setIntervaloMinutos] = useState(30)
  const [bloquearFds, setBloquearFds] = useState(true)
  const [nomeClinica, setNomeClinica] = useState('Consultório Odontomari')
  const [telefoneClinica, setTelefoneClinica] = useState('(11) 98765-4321')
  const [mensagemLembrete, setMensagemLembrete] = useState('')
  const [dentistaNome, setDentistaNome] = useState('')
  const [dentistaCro, setDentistaCro] = useState('')
  /**
   * Título impresso no PDF do pedido de exame e nas mensagens: Dr., Dra. ou
   * VAZIO. Vazio é a opção de verdade (correção de 10/12/2026): sem título
   * cadastrado, o PDF e a mensagem saem só com o nome, nunca com "Dr.".
   */
  const [dentistaTitulo, setDentistaTitulo] = useState<'' | 'Dr.' | 'Dra.'>('')
  const [savingConfig, setSavingConfig] = useState(false)

  // Meta de faturamento mensal (aba Financeiro): um valor único, vale para todos os meses
  const [metaMensal, setMetaMensal] = useState('')
  const [savingMeta, setSavingMeta] = useState(false)

  // Interruptor "Tours de ajuda" (POR USUÁRIO, padrão LIGADO — ver
  // src/services/tours.ts). null = ainda consultando o servidor.
  const [toursLigadas, setToursLigadas] = useState<boolean | null>(null)
  const [savingTours, setSavingTours] = useState(false)

  // Tipos Atendimento Dialog
  const [tipoDialogOpen, setTipoDialogOpen] = useState(false)
  const [editingTipo, setEditingTipo] = useState<TipoAtendimento | null>(null)
  const [tipoNome, setTipoNome] = useState('')
  const [tipoDuracao, setTipoDuracao] = useState(30)
  /** Retorno sugerido em DIAS; '' = campo vazio (sem intervalo configurado) */
  const [tipoRetornoDias, setTipoRetornoDias] = useState<string>('')

  const [tipoDescricao, setTipoDescricao] = useState('')
  const [savingTipo, setSavingTipo] = useState(false)

  // Bloqueio Futuro Dialog
  const [bloqueioDialogOpen, setBloqueioDialogOpen] = useState(false)
  const [bloqueioData, setBloqueioData] = useState('')
  const [bloqueioMotivo, setBloqueioMotivo] = useState('')
  const [savingBloqueio, setSavingBloqueio] = useState(false)

  const loadAll = async () => {
    setLoading(true)
    try {
      const [cfg, tps, bloqs] = await Promise.all([
        configuracoesService.getConfigs(),
        tiposAtendimentoService.getAll(false), // all including inactive
        bloqueiosService.getByDateRange(
          new Date().toISOString().split('T')[0],
          new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        ),
      ])
      setConfig(cfg)
      setTipos(tps)
      setBloqueios(bloqs)

      // Populate config state
      setHorarioInicio(cfg.horario_inicio)
      setHorarioFim(cfg.horario_fim)
      setIntervaloMinutos(cfg.intervalo_minutos)
      setBloquearFds(cfg.bloquear_fins_de_semana)
      setNomeClinica(cfg.nome_clinica)
      setTelefoneClinica(cfg.telefone_clinica)
      setMensagemLembrete(cfg.mensagem_lembrete_padrao)
      setDentistaNome(cfg.dentista_nome || '')
      setDentistaCro(cfg.dentista_cro || '')
      setDentistaTitulo(
        cfg.dentista_titulo === 'Dra.' ? 'Dra.' : cfg.dentista_titulo === 'Dr.' ? 'Dr.' : '',
      )
      setMetaMensal(
        cfg.meta_faturamento_mensal ? formatValorInput(cfg.meta_faturamento_mensal) : '',
      )
    } catch (err: any) {
      toast({
        title: 'Erro ao carregar configurações',
        description: err.message,
        variant: 'destructive',
      })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  // Interruptor "Tours de ajuda": leitura POR USUÁRIO (coleção
  // preferencias_tour, registro especial "__tours_desligadas" — ver
  // src/services/tours.ts). Erro silencioso = fica no padrão (ligado).
  useEffect(() => {
    let vivo = true
    if (user) {
      toursHabilitadas(user.id)
        .then((ligadas) => {
          if (vivo) setToursLigadas(ligadas)
        })
        .catch(() => {
          if (vivo) setToursLigadas(true)
        })
    }
    return () => {
      vivo = false
    }
  }, [user])

  const handleAlternarTours = async (ligar: boolean) => {
    if (!user || savingTours) return
    const anterior = toursLigadas
    setToursLigadas(ligar) // otimista
    setSavingTours(true)
    try {
      await definirToursHabilitadas(user.id, ligar)
      toast({
        title: ligar
          ? 'Tours de ajuda ligados para você.'
          : 'Tours de ajuda desligados para você: nenhum tour abre sozinho (só pelo "?" da tela).',
      })
    } catch (err: any) {
      setToursLigadas(anterior === null ? !ligar : anterior) // volta ao valor anterior
      toast({
        title: 'Erro ao salvar a preferência',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSavingTours(false)
    }
  }

  const handleSaveConfigs = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isAdmin) return

    setSavingConfig(true)
    try {
      await configuracoesService.saveAllConfigs({
        horario_inicio: horarioInicio,
        horario_fim: horarioFim,
        intervalo_minutos: intervaloMinutos,
        bloquear_fins_de_semana: bloquearFds,
        nome_clinica: nomeClinica,
        telefone_clinica: telefoneClinica,
        mensagem_lembrete_padrao: mensagemLembrete,
        dentista_nome: dentistaNome,
        dentista_cro: dentistaCro,
        dentista_titulo: dentistaTitulo,
      })

      toast({ title: 'Configurações gerais salvas com sucesso!' })
      loadAll()
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar',
        description: err.message,
        variant: 'destructive',
      })
    } finally {
      setSavingConfig(false)
    }
  }

  const handleSalvarMeta = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isAdmin) return

    setSavingMeta(true)
    try {
      const valor = parseValorInput(metaMensal)
      await configuracoesService.saveConfig(
        'meta_faturamento_mensal',
        valor > 0 ? Math.round(valor * 100) / 100 : 0,
      )
      toast({ title: 'Meta de faturamento mensal salva!' })
      setMetaMensal(valor > 0 ? formatValorInput(valor) : '')
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar a meta',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSavingMeta(false)
    }
  }

  const handleOpenTipoCreate = () => {
    setEditingTipo(null)
    setTipoNome('')
    setTipoDuracao(30)
    setTipoRetornoDias('')
    setTipoDescricao('')
    setTipoDialogOpen(true)
  }

  const handleOpenTipoEdit = (t: TipoAtendimento) => {
    setEditingTipo(t)
    setTipoNome(t.nome)
    setTipoDuracao(t.duracao_minutos)
    setTipoRetornoDias(t.retorno_dias_padrao ? String(t.retorno_dias_padrao) : '')
    setTipoDescricao(t.descricao || '')
    setTipoDialogOpen(true)
  }

  const handleSaveTipo = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!tipoNome.trim() || !tipoDuracao) {
      toast({
        title: 'Campos obrigatórios',
        description: 'Informe o nome e a duração em minutos.',
        variant: 'destructive',
      })
      return
    }

    setSavingTipo(true)
    try {
      const dadosTipo = {
        nome: tipoNome.trim(),
        duracao_minutos: Number(tipoDuracao),
        descricao: tipoDescricao.trim(),
        // '' = sem intervalo de retorno; número vira inteiro de dias
        retorno_dias_padrao: tipoRetornoDias.trim() ? Math.round(Number(tipoRetornoDias)) : null,
      }
      if (editingTipo) {
        await tiposAtendimentoService.update(editingTipo.id, dadosTipo)
        toast({ title: 'Tipo de atendimento atualizado!' })
      } else {
        await tiposAtendimentoService.create({
          ...dadosTipo,
          ativo: true,
        })
        toast({ title: 'Novo tipo de atendimento cadastrado!' })
      }
      setTipoDialogOpen(false)
      loadAll()
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar tipo',
        description: err.message,
        variant: 'destructive',
      })
    } finally {
      setSavingTipo(false)
    }
  }

  const handleDeleteTipo = async (id: string, nome: string) => {
    if (!confirm(`Deseja realmente remover o tipo de atendimento "${nome}"?`)) return
    try {
      await tiposAtendimentoService.delete(id, nome)
      toast({ title: 'Tipo de atendimento removido.' })
      loadAll()
    } catch (err: any) {
      toast({
        title: 'Erro ao remover',
        description: err.message,
        variant: 'destructive',
      })
    }
  }

  const handleSaveBloqueio = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!bloqueioData) {
      toast({ title: 'Escolha a data do bloqueio.', variant: 'destructive' })
      return
    }

    setSavingBloqueio(true)
    try {
      await bloqueiosService.create({
        data: bloqueioData,
        dia_inteiro: true,
        tipo: 'bloqueio',
        motivo: bloqueioMotivo.trim() || 'Feriado / Recesso da clínica',
      })
      toast({ title: 'Data bloqueada na agenda da clínica!' })
      setBloqueioDialogOpen(false)
      setBloqueioData('')
      setBloqueioMotivo('')
      loadAll()
    } catch (err: any) {
      toast({
        title: 'Erro ao criar bloqueio',
        description: err.message,
        variant: 'destructive',
      })
    } finally {
      setSavingBloqueio(false)
    }
  }

  const handleDeleteBloqueio = async (id: string) => {
    try {
      await bloqueiosService.delete(id)
      toast({ title: 'Bloqueio removido da agenda.' })
      loadAll()
    } catch (err: any) {
      toast({
        title: 'Erro ao excluir bloqueio',
        description: err.message,
        variant: 'destructive',
      })
    }
  }

  if (!isAdmin) {
    return (
      <Card className="p-8 text-center bg-white border-slate-200">
        <Shield className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h2 className="text-base font-bold text-slate-800">Acesso Restrito</h2>
        <p className="text-xs text-slate-500 mt-1">
          Apenas o perfil Administrador pode alterar os horários da clínica, procedimentos e regras
          da agenda.
        </p>
      </Card>
    )
  }

  return (
    <div className="space-y-6 pb-16 md:pb-8">
      {/* Header */}
      <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Settings className="w-6 h-6 text-marca-vermelho" />
          Configurações da Clínica
        </h1>
        <p className="text-xs sm:text-sm text-slate-500">
          Horários de funcionamento, tipos de atendimento com duração e bloqueios de agenda
        </p>
      </div>

      <Tabs value={aba} onValueChange={setAba} className="w-full">
        <div className="overflow-x-auto max-w-full">
          <TabsList className="bg-white border border-slate-200 p-1">
            <TabsTrigger value="geral" className="text-xs sm:text-sm">
              <span className="hidden sm:inline">Horários &amp; Geral</span>
              <span className="sm:hidden">Geral</span>
            </TabsTrigger>
            <TabsTrigger value="convenios" className="text-xs sm:text-sm">
              Convênios
            </TabsTrigger>
            <TabsTrigger value="tipos" className="text-xs sm:text-sm">
              <span className="hidden sm:inline">Tipos de Atendimento ({tipos.length})</span>
              <span className="sm:hidden">Tipos ({tipos.length})</span>
            </TabsTrigger>
            <TabsTrigger value="procedimentos" className="text-xs sm:text-sm">
              Procedimentos
            </TabsTrigger>
            <TabsTrigger value="pagamentos" className="text-xs sm:text-sm">
              Pagamentos
            </TabsTrigger>
            <TabsTrigger value="mensagens" className="text-xs sm:text-sm">
              Mensagens
            </TabsTrigger>
            <TabsTrigger value="financeiro" className="text-xs sm:text-sm">
              Financeiro
            </TabsTrigger>
            <TabsTrigger value="bloqueios" className="text-xs sm:text-sm">
              <span className="hidden sm:inline">Bloqueios de Agenda ({bloqueios.length})</span>
              <span className="sm:hidden">Bloqueios ({bloqueios.length})</span>
            </TabsTrigger>
            <TabsTrigger value="usuarios" className="text-xs sm:text-sm">
              Usuários
            </TabsTrigger>
            <TabsTrigger value="dentistas" className="text-xs sm:text-sm">
              Dentistas
            </TabsTrigger>
            <TabsTrigger value="medicamentos" className="text-xs sm:text-sm">
              Medicamentos
            </TabsTrigger>
            <TabsTrigger value="receitas" className="text-xs sm:text-sm">
              <span className="hidden sm:inline">Modelos de Receita</span>
              <span className="sm:hidden">Receitas</span>
            </TabsTrigger>
            <TabsTrigger value="documentos" className="text-xs sm:text-sm">
              <span className="hidden sm:inline">Modelos de Documento</span>
              <span className="sm:hidden">Documentos</span>
            </TabsTrigger>
            <TabsTrigger value="receita_digital" className="text-xs sm:text-sm">
              Receita digital
            </TabsTrigger>
            {isAdmin && (
              <TabsTrigger value="correcoes_ia" className="text-xs sm:text-sm">
                <span className="hidden sm:inline">Correções da IA</span>
                <span className="sm:hidden">IA</span>
              </TabsTrigger>
            )}
          </TabsList>
        </div>

        {/* Tab 1: Horários & Geral */}
        <TabsContent value="geral" className="space-y-4 pt-2">
          <form onSubmit={handleSaveConfigs}>
            <Card className="border-slate-200 bg-white shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Clock className="w-4 h-4 text-marca-vermelho" />
                  Horários de Atendimento da Agenda
                </CardTitle>
                <CardDescription className="text-xs">
                  Defina o primeiro e o último horário de atendimento do dia do dentista
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <Label className="text-xs">Primeiro Atendimento do Dia</Label>
                    <Input
                      type="time"
                      value={horarioInicio}
                      onChange={(e) => setHorarioInicio(e.target.value)}
                      className="mt-1 text-xs sm:text-sm"
                      required
                    />
                  </div>

                  <div>
                    <Label className="text-xs">Último Atendimento do Dia</Label>
                    <Input
                      type="time"
                      value={horarioFim}
                      onChange={(e) => setHorarioFim(e.target.value)}
                      className="mt-1 text-xs sm:text-sm"
                      required
                    />
                  </div>

                  <div>
                    <Label className="text-xs">Intervalo Padrão da Agenda (min)</Label>
                    <Input
                      type="number"
                      step={5}
                      min={10}
                      max={120}
                      value={intervaloMinutos}
                      onChange={(e) => setIntervaloMinutos(Number(e.target.value))}
                      className="mt-1 text-xs sm:text-sm"
                      required
                    />
                  </div>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-800">
                      Avisar sobre fins de semana (Sábados e Domingos)
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Sábados e domingos geram aviso ao agendar, mas não impedem: a recepção decide
                      e a consulta é gravada do mesmo jeito.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={bloquearFds}
                    onChange={(e) => setBloquearFds(e.target.checked)}
                    className="w-4 h-4 text-marca-vermelho rounded cursor-pointer"
                  />
                </div>
              </CardContent>
            </Card>

            {/* Interruptor "Tours de ajuda" — POR USUÁRIO (não é config da
                clínica): padrão LIGADO. Desligado = nenhuma tour abre
                sozinha em tela nenhuma; a "?" da tela continua abrindo. */}
            <Card className="border-slate-200 bg-white shadow-sm mt-4">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <CircleHelp className="w-4 h-4 text-marca-vermelho" />
                  Tours de ajuda
                </CardTitle>
                <CardDescription className="text-xs">
                  Preferência sua, não vale para o resto da equipe
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-3">
                  <div>
                    <Label htmlFor="tours-ajuda" className="text-xs">
                      Mostrar tours de ajuda automaticamente
                    </Label>
                    <p className="text-[11px] text-slate-500">
                      Ligado: cada passo a passo abre 1 vez para você e depois só pelo "?" da tela.
                      Desligado: nenhum tour abre sozinho — o "?" continua funcionando.
                    </p>
                  </div>
                  <Switch
                    id="tours-ajuda"
                    checked={toursLigadas === true}
                    disabled={toursLigadas === null || savingTours}
                    onCheckedChange={(valor) => void handleAlternarTours(valor)}
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="border-slate-200 bg-white shadow-sm mt-4">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Stethoscope className="w-4 h-4 text-marca-vermelho" />
                  Dados da Clínica & Modelo de Mensagem WhatsApp
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs">Nome da Clínica</Label>
                    <Input
                      value={nomeClinica}
                      onChange={(e) => setNomeClinica(e.target.value)}
                      className="mt-1 text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">Telefone / WhatsApp da Clínica</Label>
                    <Input
                      value={telefoneClinica}
                      onChange={(e) => setTelefoneClinica(e.target.value)}
                      className="mt-1 text-xs sm:text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-xs">Nome do(a) Dentista (assinatura de receitas)</Label>
                    <Input
                      placeholder="Ex.: Dra. Maria"
                      value={dentistaNome}
                      onChange={(e) => setDentistaNome(e.target.value)}
                      className="mt-1 text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <Label className="text-xs">CRO do(a) Dentista</Label>
                    <Input
                      placeholder="Ex.: CRO-SP 12345"
                      value={dentistaCro}
                      onChange={(e) => setDentistaCro(e.target.value)}
                      className="mt-1 text-xs sm:text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="dentista-titulo" className="text-xs">
                      Título do(a) Dentista no PDF
                    </Label>
                    <select
                      id="dentista-titulo"
                      value={dentistaTitulo}
                      onChange={(e) =>
                        setDentistaTitulo(
                          e.target.value === 'Dra.'
                            ? 'Dra.'
                            : e.target.value === 'Dr.'
                              ? 'Dr.'
                              : '',
                        )
                      }
                      disabled={!isAdmin}
                      className="mt-1 h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-xs sm:text-sm text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-marca-vermelho disabled:opacity-60"
                    >
                      <option value="">Sem título (só o nome)</option>
                      <option value="Dr.">Dr.</option>
                      <option value="Dra.">Dra.</option>
                    </select>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Aparece no PDF do pedido de exame e na mensagem ao paciente (ex.: “Dra.
                      Maria”). Sem título, sai só o nome — escolha “Sem título” se a dentista não
                      usa Dr./Dra.
                    </p>
                  </div>
                  <div />
                </div>

                <div>
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">Texto Padrão do Lembrete</Label>
                    <span className="text-[11px] text-slate-400">
                      Variáveis: {'{paciente}'}, {'{data}'}, {'{hora}'}, {'{tipo}'}
                    </span>
                  </div>
                  <div className="mt-1">
                    <CampoComIA
                      contexto="mensagem padrão de lembrete de consulta enviada por WhatsApp ao paciente de uma clínica odontológica. CRÍTICO: o texto usa as variáveis {paciente}, {data}, {hora} e {tipo} entre chaves, que são substituídas pelo sistema. NÃO altere, NÃO traduza e NÃO remova NENHUMA dessas variáveis entre chaves; mantenha cada uma exatamente como está (mesmas chaves, mesmas letras minúsculas). Não acrescente novas variáveis."
                      rows={3}
                      value={mensagemLembrete}
                      onChange={setMensagemLembrete}
                      onErro={(titulo, mensagem) =>
                        toast({ title: titulo, description: mensagem, variant: 'destructive' })
                      }
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    type="submit"
                    className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white min-w-[150px]"
                    disabled={savingConfig}
                  >
                    {savingConfig ? 'Salvando...' : 'Salvar Alterações'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </form>
        </TabsContent>

        {/* Tab: Convênios (cadastro próprio, usado no bloco Convênio do paciente) */}
        <TabsContent value="convenios" className="space-y-4 pt-2">
          <ConveniosAba />
        </TabsContent>

        {/* Tab 2: Tipos de Atendimento */}
        <TabsContent value="tipos" className="space-y-4 pt-2">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">
              Procedimentos com duração pré-configurada para preenchimento ágil da agenda
            </p>
            <Button
              size="sm"
              className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white text-xs h-8"
              onClick={handleOpenTipoCreate}
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              Novo Tipo de Atendimento
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {tipos.map((t) => (
              <Card key={t.id} className="border-slate-200 bg-white shadow-sm">
                <CardContent className="p-4 flex items-start justify-between">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-slate-900">{t.nome}</h3>
                    <div className="flex items-center gap-3 text-xs text-slate-500">
                      <span className="font-semibold text-marca-vermelho flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        {t.duracao_minutos} minutos
                      </span>
                      {t.retorno_dias_padrao ? (
                        <span className="flex items-center gap-1 text-sky-700 font-semibold">
                          <CalendarClock className="w-3.5 h-3.5" />
                          Retorno sugerido: {t.retorno_dias_padrao} dias
                        </span>
                      ) : null}
                    </div>
                    {t.descricao && <p className="text-xs text-slate-500 mt-1">{t.descricao}</p>}
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-slate-400 hover:text-slate-700"
                      onClick={() => handleOpenTipoEdit(t)}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-slate-400 hover:text-red-600"
                      onClick={() => handleDeleteTipo(t.id, t.nome)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Catálogo de procedimentos clínicos (o que se cobra) */}
        <TabsContent value="pagamentos" className="space-y-4 pt-2">
          <CatalogoPagamentos />
        </TabsContent>

        <TabsContent value="mensagens" className="space-y-4 pt-2">
          <CatalogoMensagens />
        </TabsContent>

        {/* Cadastros do Financeiro: áreas de recebimento (nome + cor) e categorias de despesa */}
        <TabsContent value="financeiro" className="space-y-4 pt-2">
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Target className="w-4 h-4 text-marca-vermelho" />
                Meta de Faturamento Mensal
              </CardTitle>
              <CardDescription className="text-xs">
                Um único valor de meta, válido para todos os meses. O Dashboard Financeiro compara
                os recebimentos do mês com esta meta.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={handleSalvarMeta}
                className="flex flex-col sm:flex-row sm:items-end gap-3"
              >
                <div className="flex-1 max-w-xs">
                  <Label htmlFor="meta-mensal" className="text-xs">
                    Meta mensal (R$)
                  </Label>
                  <Input
                    id="meta-mensal"
                    inputMode="decimal"
                    placeholder="Ex.: 10.000,00"
                    value={metaMensal}
                    onChange={(e) => setMetaMensal(e.target.value)}
                    className="mt-1 text-xs sm:text-sm"
                  />
                </div>
                <Button
                  type="submit"
                  className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
                  disabled={savingMeta}
                >
                  {savingMeta ? 'Salvando...' : 'Salvar Meta'}
                </Button>
              </form>
            </CardContent>
          </Card>
          <CatalogoFinanceiro />
        </TabsContent>

        <TabsContent value="procedimentos" className="space-y-4 pt-2">
          <CatalogoProcedimentos />
        </TabsContent>

        {/* Tab 2.5: Catálogo de Medicamentos (para receitas) */}
        <TabsContent value="medicamentos" className="space-y-4 pt-2">
          <CatalogoMedicamentos />
        </TabsContent>

        <TabsContent value="usuarios" className="space-y-4 pt-2">
          <GestaoUsuarios />
        </TabsContent>

        {/* Dentistas da clínica (multi-dentista, Parte 1): cadastro completo +
            interruptor ativo; a inteligência do app inteiro conta só ativos */}
        <TabsContent value="dentistas" className="space-y-4 pt-2">
          <DentistasAba />
        </TabsContent>

        {/* Modelos de receita prontos */}
        <TabsContent value="receitas" className="space-y-4 pt-2">
          <ModelosReceita />
        </TabsContent>

        {/* Receita digital — prontidão (4 itens) e cadastro da dentista */}
        <TabsContent value="receita_digital" className="space-y-4 pt-2">
          <ReceitaDigitalAba isAdmin={isAdmin} />
        </TabsContent>

        {/* Modelos de documento (atestado, orientações pós-cirúrgicas...) */}
        <TabsContent value="documentos" className="space-y-4 pt-2">
          <ModelosDocumento />
        </TabsContent>

        {/* Correções da IA de ditado (só admin) */}
        {isAdmin && (
          <TabsContent value="correcoes_ia" className="space-y-4 pt-2">
            <CorrecoesIAPainel />
          </TabsContent>
        )}

        {/* Tab 3: Bloqueios de Agenda */}
        <TabsContent value="bloqueios" className="space-y-4 pt-2">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500">
              Recessos, congressos, férias ou dias bloqueados para atendimentos futuros
            </p>
            <Button
              size="sm"
              className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white text-xs h-8"
              onClick={() => setBloqueioDialogOpen(true)}
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              Bloquear Nova Data
            </Button>
          </div>

          <div className="space-y-2">
            {bloqueios.length === 0 ? (
              <Card className="border-dashed border-2 border-slate-200 p-8 text-center bg-white">
                <Lock className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs text-slate-500">
                  Nenhuma data futura com bloqueio especial cadastrada.
                </p>
              </Card>
            ) : (
              bloqueios.map((b) => (
                <Card key={b.id} className="border-slate-200 bg-white">
                  <CardContent className="p-3.5 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="bg-amber-50 text-amber-900 border border-amber-200 px-3 py-1.5 rounded-lg text-xs font-bold font-mono">
                        {formatDateBr(b.data)}
                      </div>
                      <div>
                        <p className="text-xs font-semibold text-slate-800">
                          {b.tipo === 'desbloqueio_fds'
                            ? 'Fim de semana desbloqueado'
                            : 'Dia Inteiro Bloqueado'}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {b.motivo || 'Sem observação especificada'}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs text-red-600 hover:bg-red-50 h-7"
                      onClick={() => handleDeleteBloqueio(b.id)}
                    >
                      Remover
                    </Button>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </TabsContent>
      </Tabs>

      {/* Tipo Atendimento Dialog */}
      <Dialog open={tipoDialogOpen} onOpenChange={setTipoDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingTipo ? 'Editar Tipo de Atendimento' : 'Novo Tipo de Atendimento'}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveTipo} className="space-y-3 py-2">
            <div>
              <Label className="text-xs">Nome do Procedimento / Tipo *</Label>
              <Input
                placeholder="Ex.: Tratamento a Laser, Clareamento, Extração"
                value={tipoNome}
                onChange={(e) => setTipoNome(e.target.value)}
                required
                className="mt-1 text-xs sm:text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Duração Padrão (minutos) *</Label>
                <Input
                  type="number"
                  min={5}
                  max={480}
                  step={5}
                  value={tipoDuracao}
                  onChange={(e) => setTipoDuracao(Number(e.target.value))}
                  required
                  className="mt-1 text-xs sm:text-sm"
                />
              </div>
              <div>
                <Label className="text-xs">Retorno sugerido (dias)</Label>
                <Input
                  type="number"
                  min={0}
                  max={3650}
                  step={1}
                  inputMode="numeric"
                  placeholder="Ex.: 180"
                  value={tipoRetornoDias}
                  onChange={(e) => setTipoRetornoDias(e.target.value)}
                  className="mt-1 text-xs sm:text-sm"
                />
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Alimenta a lista "Retornos a agendar" em Oportunidades
                </p>
              </div>
            </div>

            <CampoComIA
              label="Descrição / Instruções"
              contexto="descrição e instruções de um tipo de atendimento odontológico usado na agenda da clínica"
              rows={2}
              placeholder="Detalhes ou protocolo do atendimento..."
              value={tipoDescricao}
              onChange={setTipoDescricao}
              onErro={(titulo, mensagem) =>
                toast({ title: titulo, description: mensagem, variant: 'destructive' })
              }
            />

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setTipoDialogOpen(false)}
                disabled={savingTipo}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
                disabled={savingTipo}
              >
                {savingTipo ? 'Salvando...' : 'Salvar Tipo'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Bloqueio Dialog */}
      <Dialog open={bloqueioDialogOpen} onOpenChange={setBloqueioDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Bloquear Data na Agenda</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveBloqueio} className="space-y-3 py-2">
            <div>
              <Label className="text-xs">Data a ser bloqueada *</Label>
              <Input
                type="date"
                required
                value={bloqueioData}
                onChange={(e) => setBloqueioData(e.target.value)}
                className="mt-1 text-xs sm:text-sm"
              />
            </div>

            <div>
              <Label className="text-xs">Motivo do Bloqueio</Label>
              <Input
                placeholder="Ex.: Feriado Nacional, Congresso de Odontologia, Recesso"
                value={bloqueioMotivo}
                onChange={(e) => setBloqueioMotivo(e.target.value)}
                className="mt-1 text-xs sm:text-sm"
              />
            </div>

            <DialogFooter className="gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setBloqueioDialogOpen(false)}
                disabled={savingBloqueio}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="bg-amber-600 hover:bg-amber-700 text-white"
                disabled={savingBloqueio}
              >
                {savingBloqueio ? 'Bloqueando...' : 'Confirmar Bloqueio'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
