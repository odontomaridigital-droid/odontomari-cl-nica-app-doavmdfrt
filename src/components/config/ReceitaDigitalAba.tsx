import React, { useEffect, useMemo, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Check,
  X,
  Minus,
  Loader2,
  FileSignature,
  Stethoscope,
  ShieldCheck,
  UserRound,
  AlertCircle,
  Info,
} from 'lucide-react'
import { configuracoesService, DEFAULT_CONFIGS } from '@/services/clinica'
import { dentistaUsuarioService } from '@/services/dentistaUsuario'
import { CardEstadoMemed } from '@/components/config/CardEstadoMemed'
import { useAuth } from '@/contexts/AuthContext'
import { ClinicaConfig } from '@/types'
import {
  formatarCpf,
  prontidaoReceitaDigital,
  UF_VALIDAS,
  type ItemProntidao,
} from '@/lib/receitaDigital'
// Passo 2 da integração: a aba fala com o MÓDULO ISOLADO (src/lib/receita/),
// não com a Memed direto. A camada genérica (provedor.ts) é quem conhece o
// provedor ativo; o módulo da Memed é alcançado só por dentro dela.
import { validarDadosPrescritor, statusPrescritor, externalIdDaDentista } from '@/lib/receita/memed'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'

/**
 * Aba "Receita digital" de Configurações.
 *
 * DUAS COISAS MUDARAM EM 10/12/2026 (migração 0096):
 *
 *  1. OS DADOS DA DENTISTA NÃO SÃO MAIS DA CLÍNICA. Antes desta mudança, esta
 *     aba gravava CPF, CRO e especialidade em `configuracoes` — que tem UMA
 *     linha por chave. Numa clínica com duas dentistas, a segunda sobrescrevia
 *     o registro da primeira, e a receita sairia assinada com o CRO de outra
 *     pessoa. Agora grava no PERFIL do usuário logado (`users`).
 *
 *  2. O QUEM. A aba mostra os dados de QUEM ESTÁ LOGADO. Coordenador/admin que
 *     quiser arrumar o cadastro de uma colega faz isso em Configurações →
 *     Usuários; aqui é sempre "os meus dados".
 *
 * CPF e data de nascimento são `hidden` no servidor: chegam ao navegador
 * apenas para o dono do registro. Por isso, se o servidor não devolver o
 * valor, a tela diz "não visível" em vez de fingir que está vazio e gravar por
 * cima.
 *
 * O texto do CRO impresso no PDF (`config.dentista_cro`, "CRO-SP 108.613")
 * continua sendo da clínica e NÃO é alterado por aqui: mudar aquele campo
 * mudaria o que já está impresso nas receitas emitidas.
 */

const ICONE: Record<ItemProntidao['id'], React.ComponentType<{ className?: string }>> = {
  plataforma: FileSignature,
  certificado: ShieldCheck,
  dentista: Stethoscope,
  paciente: UserRound,
}

function Selo({ estado }: { estado: ItemProntidao['estado'] }) {
  if (estado === 'ok') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
        <Check className="h-3 w-3" /> Pronto
      </span>
    )
  }
  if (estado === 'por_paciente') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200">
        <Minus className="h-3 w-3" /> Por paciente
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
      <X className="h-3 w-3" /> Falta
    </span>
  )
}

/** Data no formato do input (AAAA-MM-DD) a partir do que veio do banco. */
function dataParaInput(valor?: string | null): string {
  if (!valor) return ''
  return valor.split(' ')[0].split('T')[0]
}

export function ReceitaDigitalAba({ isAdmin }: { isAdmin: boolean }) {
  const { toast } = useToast()
  const { user, refreshUser } = useAuth()
  const [config, setConfig] = useState<ClinicaConfig>(DEFAULT_CONFIGS)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)

  // Cadastro da dentista — agora é do USUÁRIO, não da clínica.
  const [dentistaNome, setDentistaNome] = useState('')
  const [cpf, setCpf] = useState('')
  const [nascimento, setNascimento] = useState('')
  const [sexo, setSexo] = useState('')
  const [croNumero, setCroNumero] = useState('')
  const [croUf, setCroUf] = useState('')
  const [croCidade, setCroCidade] = useState('')
  const [especialidade, setEspecialidade] = useState('')
  const [externalId, setExternalId] = useState('')
  const [emailPerfil, setEmailPerfil] = useState('')

  /**
   * O servidor mandou CPF/nascimento? Só o dono do registro recebe. Se o campo
   * vier ausente, o campo do formulário fica desabilitado — em vez de abrir
   * vazio e, ao salvar, apagar o dado que está lá.
   */
  const [cpfVisivel, setCpfVisivel] = useState(false)
  const [nascimentoVisivel, setNascimentoVisivel] = useState(false)

  /**
   * Estado real do cadastro na Memed (coleção `memed_prescritor`). `null` =
   * ainda não há registro, que é o estado normal antes da Etapa 2. Nada aqui
   * é inventado: se não há registro, a tela diz que não há.
   */
  const [registroMemed, setRegistroMemed] = useState<{
    status_cadastro?: string | null
    memed_prescritor_id?: string | null
  } | null>(null)

  const podeEditar = isAdmin || (!!user && user.role !== 'leitura')

  useEffect(() => {
    let ativo = true
    setCarregando(true)
    const idUsuario = user?.id

    Promise.all([
      configuracoesService.getConfigs().catch(() => DEFAULT_CONFIGS),
      idUsuario ? dentistaUsuarioService.obter(idUsuario).catch(() => null) : Promise.resolve(null),
    ])
      .then(([c, perfil]) => {
        if (!ativo) return
        setConfig(c || DEFAULT_CONFIGS)
        if (!perfil) return
        setDentistaNome(perfil.name || '')
        setEmailPerfil(perfil.email || '')
        setCroNumero(perfil.dentista_cro_numero || '')
        setCroUf((perfil.dentista_cro_uf || '').toUpperCase())
        setCroCidade(perfil.dentista_cro_cidade || '')
        setEspecialidade(perfil.dentista_especialidade || '')
        setExternalId(perfil.memed_external_id || '')
        setSexo(perfil.dentista_sexo || '')

        // `undefined` = o servidor escondeu (não é dono). `''` = vazio mesmo.
        const cpfRecebido = perfil.dentista_cpf
        const nascRecebido = perfil.dentista_data_nascimento
        const veCPF = cpfRecebido !== undefined
        const veNasc = nascRecebido !== undefined
        setCpfVisivel(veCPF)
        setNascimentoVisivel(veNasc)
        setCpf(veCPF && cpfRecebido ? formatarCpf(cpfRecebido) : '')
        setNascimento(veNasc ? dataParaInput(nascRecebido) : '')

        // Vínculo com a Memed (pode não existir: é o normal antes da Etapa 2).
        if (idUsuario) {
          dentistaUsuarioService
            .obterVinculoMemed(idUsuario)
            .then((v) => {
              if (ativo) setRegistroMemed(v)
            })
            .catch(() => {})
        }
      })
      .catch(() => {
        /* sem configuração carregada a aba mostra o estado vazio, e não trava */
      })
      .finally(() => {
        if (ativo) setCarregando(false)
      })

    return () => {
      ativo = false
    }
  }, [user?.id])

  const dentista = useMemo(
    () => ({
      nome: dentistaNome,
      cpf,
      cro_numero: croNumero,
      cro_uf: croUf,
      cro_cidade: croCidade,
      especialidade,
    }),
    [dentistaNome, cpf, croNumero, croUf, croCidade, especialidade],
  )

  // Preview ao vivo: usa o que está nos campos, não o que está gravado.
  const prontidao = useMemo(
    () =>
      prontidaoReceitaDigital(dentista, {
        usuarioExterno: externalId,
        // A assinatura digital (certificado) é da Etapa 2: enquanto não houver
        // o par de chaves configurado, nada aqui pode dizer que está pronto.
        certificadoConfigurado: false,
        certificadoNome: null,
      }),
    [dentista, externalId],
  )

  /** O que a Memed exige do profissional — lista viva, com o que falta. */
  const faltasPrescritor = useMemo(
    () =>
      validarDadosPrescritor({
        nome: dentistaNome,
        cpf,
        cro_numero: croNumero,
        cro_uf: croUf,
        especialidade,
        email: emailPerfil,
        data_nascimento: nascimento,
        sexo,
      }),
    [dentistaNome, cpf, croNumero, croUf, especialidade, emailPerfil, nascimento, sexo],
  )

  const estadoMemed = useMemo(() => statusPrescritor(registroMemed), [registroMemed])

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    if (!podeEditar || !user?.id) return
    setSalvando(true)
    try {
      const dados: Parameters<typeof dentistaUsuarioService.salvar>[1] = {
        name: dentistaNome.trim(),
        dentista_cro_numero: croNumero.trim(),
        dentista_cro_uf: croUf.trim().toUpperCase(),
        dentista_cro_cidade: croCidade.trim(),
        dentista_especialidade: especialidade.trim(),
        dentista_sexo: sexo.trim(),
      }
      // SÓ envia CPF e nascimento quando o campo está visível. Se o servidor
      // escondeu (não é dono), mandar string vazia APAGARIA o dado real.
      if (cpfVisivel) dados.dentista_cpf = cpf
      if (nascimentoVisivel) dados.dentista_data_nascimento = nascimento

      // Identidade na Memed: gerada uma vez e nunca recalculada — se mudar, a
      // Memed passa a tratar esta dentista como outra pessoa e o histórico se
      // parte. Só geramos quando ainda não existe.
      const existente = (externalId || '').trim()
      dados.memed_external_id = existente || externalIdDaDentista({ id: user.id })

      await dentistaUsuarioService.salvar(user.id, dados)

      toast({
        title: 'Dados da dentista salvos',
        description: 'Gravados no seu perfil — não afetam o CRO impresso na receita.',
      })

      // Relê para o cabeçalho do app refletir o nome novo.
      if (refreshUser) await refreshUser()
      const perfil = await dentistaUsuarioService.obter(user.id)
      setExternalId(perfil?.memed_external_id || '')
      if (perfil?.dentista_cpf !== undefined) {
        setCpfVisivel(true)
        setCpf(perfil.dentista_cpf ? formatarCpf(perfil.dentista_cpf) : '')
      }
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setSalvando(false)
    }
  }

  if (carregando) {
    return (
      <div className="flex items-center gap-2 p-6 text-xs text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando dados da receita digital…
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* ===== Prontidão ===== */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <CardTitle className="text-base flex items-center gap-2">
                <FileSignature className="w-4 h-4 shrink-0 text-marca-vermelho" />
                <span className="break-words">Dá para emitir receita digital?</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Quatro itens, cada um com o que fazer. Enquanto algum estiver em falta, a receita
                continua saindo pelo receituário simples — nada muda no atendimento.
              </CardDescription>
            </div>
            <Badge
              variant="outline"
              className={
                prontidao.pronta
                  ? 'shrink-0 border-emerald-300 text-emerald-700'
                  : 'shrink-0 border-amber-300 text-amber-800'
              }
            >
              {prontidao.totalOk}/{prontidao.itens.length}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {prontidao.itens.map((item) => {
            const Icone = ICONE[item.id]
            return (
              <div
                key={item.id}
                className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-1"
              >
                <div className="flex items-start gap-2">
                  <Icone className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-500" />
                  <p className="text-xs font-semibold text-slate-800 flex-1 min-w-0 break-words">
                    {item.titulo}
                  </p>
                  <Selo estado={item.estado} />
                </div>
                <p className="text-[11px] text-slate-600 pl-[22px] break-words">{item.situacao}</p>
                {item.estado === 'falta' && (
                  <p className="text-[11px] text-amber-800 pl-[22px] flex gap-1 break-words">
                    <AlertCircle className="h-3 w-3 shrink-0 mt-0.5" />
                    <span>{item.comoResolver}</span>
                  </p>
                )}
                {item.estado !== 'falta' && item.estado !== 'por_paciente' && (
                  <p className="text-[11px] text-slate-400 pl-[22px]">{item.comoResolver}</p>
                )}
              </div>
            )
          })}

          <p className="text-[11px] text-slate-500 pt-1">
            O PDF da receita já fica guardado no prontuário. A assinatura digital (certificado e
            plataforma) entra na Etapa 2, quando as chaves forem configuradas.
          </p>
        </CardContent>
      </Card>

      {/* ===== Cadastro na Memed ===== */}
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <Stethoscope className="w-4 h-4 text-marca-vermelho" />
            Cadastro na plataforma de prescrição
          </CardTitle>
          <CardDescription className="text-xs break-words">
            {estadoMemed.titulo} — {estadoMemed.descricao}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {faltasPrescritor.length === 0 ? (
            <p className="text-[11px] text-emerald-700 flex items-center gap-1">
              <Check className="h-3 w-3" /> Todos os dados que a plataforma exige estão preenchidos.
            </p>
          ) : (
            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-slate-700">
                Falta para o cadastro ser aceito:
              </p>
              <ul className="text-[11px] text-amber-800 space-y-0.5 pl-4 list-disc">
                {faltasPrescritor.map((f) => (
                  <li key={String(f.campo)} className="break-words">
                    <strong>{f.rotulo}</strong> — {f.motivo}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ===== Cadastro da dentista (do usuário logado) ===== */}
      <form onSubmit={salvar}>
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-marca-vermelho" />
              Meus dados de dentista
            </CardTitle>
            <CardDescription className="text-xs break-words">
              O que a receita digital exige do profissional. Estes dados são do SEU perfil — cada
              dentista tem os seus. O CRO que sai impresso no PDF continua em “Horários &amp; Geral”
              e não é alterado por aqui.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <CardEstadoMemed isAdmin={isAdmin} />
            <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-600 break-words">
              Conta: <strong>{emailPerfil || user?.email || '—'}</strong>
              {user?.role === 'recepcao' && (
                <span className="block mt-1 text-slate-500">
                  Perfil de recepção: o cadastro de dentista costuma ser preenchido pelo
                  administrador, em Configurações → Usuários.
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="text-xs">Nome completo</Label>
                <Input
                  value={dentistaNome}
                  onChange={(e) => setDentistaNome(e.target.value)}
                  placeholder="Ex.: Mariana Silva"
                  className="mt-1 text-xs sm:text-sm"
                  disabled={!podeEditar}
                />
                <p className="text-[11px] text-slate-500 mt-1">Nome e sobrenome.</p>
              </div>
              <div>
                <Label className="text-xs">CPF</Label>
                <Input
                  value={cpfVisivel ? cpf : ''}
                  onChange={(e) => setCpf(formatarCpf(e.target.value))}
                  placeholder={cpfVisivel ? '000.000.000-00' : 'visível apenas para você'}
                  inputMode="numeric"
                  maxLength={14}
                  className="mt-1 text-xs sm:text-sm"
                  disabled={!podeEditar || !cpfVisivel}
                />
                <p className="text-[11px] text-slate-500 mt-1 flex items-start gap-1">
                  <ShieldCheck className="h-3 w-3 shrink-0 mt-0.5" />
                  <span>Protegido: não aparece para outros usuários.</span>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="text-xs">Data de nascimento</Label>
                <Input
                  type="date"
                  value={nascimentoVisivel ? nascimento : ''}
                  onChange={(e) => setNascimento(e.target.value)}
                  className="mt-1 text-xs sm:text-sm"
                  disabled={!podeEditar || !nascimentoVisivel}
                />
                <p className="text-[11px] text-slate-500 mt-1 flex items-start gap-1">
                  <ShieldCheck className="h-3 w-3 shrink-0 mt-0.5" />
                  <span>Protegida: não aparece para outros usuários.</span>
                </p>
              </div>
              <div>
                <Label className="text-xs">Sexo</Label>
                <Select value={sexo} onValueChange={setSexo} disabled={!podeEditar}>
                  <SelectTrigger className="mt-1 text-xs sm:text-sm">
                    <SelectValue placeholder="Selecione" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="feminino">Feminino</SelectItem>
                    <SelectItem value="masculino">Masculino</SelectItem>
                    <SelectItem value="outro">Outro</SelectItem>
                    <SelectItem value="nao_informar">Prefiro não informar</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <Label className="text-xs">CRO — número</Label>
                <Input
                  value={croNumero}
                  onChange={(e) => setCroNumero(e.target.value)}
                  placeholder="108613"
                  inputMode="numeric"
                  className="mt-1 text-xs sm:text-sm"
                  disabled={!podeEditar}
                />
              </div>
              <div>
                <Label className="text-xs">CRO — UF</Label>
                <Select value={croUf} onValueChange={setCroUf} disabled={!podeEditar}>
                  <SelectTrigger className="mt-1 text-xs sm:text-sm">
                    <SelectValue placeholder="UF" />
                  </SelectTrigger>
                  <SelectContent className="max-h-64">
                    {UF_VALIDAS.map((uf) => (
                      <SelectItem key={uf} value={uf}>
                        {uf}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2 sm:col-span-1">
                <Label className="text-xs">CRO — cidade</Label>
                <Input
                  value={croCidade}
                  onChange={(e) => setCroCidade(e.target.value)}
                  placeholder="Americana"
                  className="mt-1 text-xs sm:text-sm"
                  disabled={!podeEditar}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="text-xs">Especialidade</Label>
                <Input
                  value={especialidade}
                  onChange={(e) => setEspecialidade(e.target.value)}
                  placeholder="Ex.: Clínica Geral"
                  className="mt-1 text-xs sm:text-sm"
                  disabled={!podeEditar}
                />
              </div>
              <div>
                <Label className="text-xs">Identidade na plataforma de prescrição</Label>
                <Input
                  value={externalId}
                  readOnly
                  placeholder="Gerada ao salvar"
                  className="mt-1 text-xs sm:text-sm bg-slate-50"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Gerada uma vez e mantida: mudá-la faria a plataforma tratar você como outra pessoa
                  e perder o histórico.
                </p>
              </div>
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-600">
              CRO impresso na receita (não muda por aqui):{' '}
              <strong className="break-words">{config.dentista_cro || 'não preenchido'}</strong>
            </div>

            {!podeEditar && (
              <p className="text-[11px] text-amber-800 flex items-start gap-1">
                <Info className="h-3 w-3 shrink-0 mt-0.5" />
                <span>Esta conta não altera cadastro. Peça a um administrador.</span>
              </p>
            )}

            {podeEditar && (
              <div className="flex justify-end pt-1">
                <Button
                  type="submit"
                  className="w-full sm:w-auto bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white min-w-[150px]"
                  disabled={salvando}
                >
                  {salvando ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Salvando…
                    </>
                  ) : (
                    'Salvar meus dados'
                  )}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </form>
    </div>
  )
}

export default ReceitaDigitalAba
