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
} from 'lucide-react'
import { configuracoesService, DEFAULT_CONFIGS } from '@/services/clinica'
import { ClinicaConfig } from '@/types'
import {
  formatarCpf,
  prontidaoReceitaDigital,
  UF_VALIDAS,
  type ItemProntidao,
} from '@/lib/receitaDigital'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useToast } from '@/hooks/use-toast'

/**
 * Aba "Receita digital" de Configurações — ETAPA 0.
 *
 * Duas funções:
 *  1. PRONTIDÃO: quatro itens com ✓ / ✗ e o que fazer em cada um. É a resposta a
 *     "dá para emitir receita digital hoje?", sem a dentista descobrir na hora
 *     de assinar que falta CPF no cadastro dela.
 *  2. CADASTRO da dentista: CPF, CRO número/UF/cidade, especialidade e a
 *     identidade na plataforma. `dentista_cro` (o texto que sai impresso no PDF,
 *     "CRO-SP 108.613") NÃO é tocado aqui — mudar aquele campo mudaria o que já
 *     está impresso nas receitas da clínica.
 *
 * O certificado e a identidade na plataforma dependem da Etapa 1: os campos
 * ficam visíveis, mas o texto diz claramente que ainda não há integração. Nada
 * aqui finge que a assinatura digital funciona.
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

export function ReceitaDigitalAba({ isAdmin }: { isAdmin: boolean }) {
  const { toast } = useToast()
  const [config, setConfig] = useState<ClinicaConfig>(DEFAULT_CONFIGS)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)

  // Cadastro da dentista
  const [dentistaNome, setDentistaNome] = useState('')
  const [cpf, setCpf] = useState('')
  const [croNumero, setCroNumero] = useState('')
  const [croUf, setCroUf] = useState('')
  const [croCidade, setCroCidade] = useState('')
  const [especialidade, setEspecialidade] = useState('')
  const [usuarioExterno, setUsuarioExterno] = useState('')

  useEffect(() => {
    let ativo = true
    setCarregando(true)
    configuracoesService
      .getConfigs()
      .then((c) => {
        if (!ativo) return
        setConfig(c)
        setDentistaNome(c.dentista_nome || '')
        setCpf(c.dentista_cpf ? formatarCpf(c.dentista_cpf) : '')
        setCroNumero(c.dentista_cro_numero || '')
        setCroUf((c.dentista_cro_uf || '').toUpperCase())
        setCroCidade(c.dentista_cro_cidade || '')
        setEspecialidade(c.dentista_especialidade || '')
        setUsuarioExterno(c.memed_usuario_externo || '')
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
  }, [])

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
        usuarioExterno,
        certificadoConfigurado: false,
        certificadoNome: null,
      }),
    [dentista, usuarioExterno],
  )

  async function salvar(e: React.FormEvent) {
    e.preventDefault()
    if (!isAdmin) return
    setSalvando(true)
    try {
      await configuracoesService.saveAllConfigs({
        dentista_nome: dentistaNome.trim(),
        dentista_cpf: cpf.trim(),
        dentista_cro_numero: croNumero.trim(),
        dentista_cro_uf: croUf.trim().toUpperCase(),
        dentista_cro_cidade: croCidade.trim(),
        dentista_especialidade: especialidade.trim(),
        memed_usuario_externo: usuarioExterno.trim(),
      })
      toast({
        title: 'Dados da receita digital salvos',
        description: 'O texto do CRO impresso na receita não foi alterado.',
      })
      const atual = await configuracoesService.getConfigs()
      setConfig(atual)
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
            plataforma) entra na Etapa 1, quando as chaves forem configuradas.
          </p>
        </CardContent>
      </Card>

      {/* ===== Cadastro da dentista ===== */}
      <form onSubmit={salvar}>
        <Card className="border-slate-200 bg-white shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Stethoscope className="w-4 h-4 text-marca-vermelho" />
              Dados da dentista
            </CardTitle>
            <CardDescription className="text-xs">
              O que a receita digital exige do profissional. O CRO que sai impresso no PDF continua
              em “Horários &amp; Geral” e não é alterado por aqui.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <Label className="text-xs">Nome do(a) Dentista</Label>
                <Input
                  value={dentistaNome}
                  onChange={(e) => setDentistaNome(e.target.value)}
                  placeholder="Ex.: Dra. Mariana Silva"
                  className="mt-1 text-xs sm:text-sm"
                  disabled={!isAdmin}
                />
              </div>
              <div>
                <Label className="text-xs">CPF da dentista</Label>
                <Input
                  value={cpf}
                  onChange={(e) => setCpf(formatarCpf(e.target.value))}
                  placeholder="000.000.000-00"
                  inputMode="numeric"
                  maxLength={14}
                  className="mt-1 text-xs sm:text-sm"
                  disabled={!isAdmin}
                />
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
                  disabled={!isAdmin}
                />
              </div>
              <div>
                <Label className="text-xs">CRO — UF</Label>
                <Select value={croUf} onValueChange={setCroUf} disabled={!isAdmin}>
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
                  disabled={!isAdmin}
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
                  disabled={!isAdmin}
                />
              </div>
              <div>
                <Label className="text-xs">Identidade na plataforma de prescrição</Label>
                <Input
                  value={usuarioExterno}
                  onChange={(e) => setUsuarioExterno(e.target.value)}
                  placeholder="Preenchido na Etapa 1"
                  className="mt-1 text-xs sm:text-sm"
                  disabled={!isAdmin}
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Chave da dentista na plataforma. Só é usada quando a integração entrar.
                </p>
              </div>
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-600">
              CRO impresso na receita (não muda por aqui):{' '}
              <strong className="break-words">{config.dentista_cro || 'não preenchido'}</strong>
            </div>

            {isAdmin && (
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
                    'Salvar dados da dentista'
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
