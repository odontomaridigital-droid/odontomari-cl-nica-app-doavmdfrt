import { useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Check, X, Loader2, KeyRound, AlertCircle, RefreshCw, Clock, UserPlus } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { memedPrescritorService, type MemedEstado } from '@/services/memedPrescritor'

/**
 * Card "Integração Memed — estado" da aba Receita digital (Passo 3).
 *
 * Mostra, sem inventar nada:
 *  - ambiente ativo (homologação/produção, de configuracoes.memed_ambiente);
 *  - se o par de chaves já está no SERVIDOR (MEMED_API_KEY/MEMED_SECRET_KEY —
 *    o valor jamais chega ao navegador, só o sim/não);
 *  - o que falta no perfil para a Memed aceitar o cadastro (calculado no
 *    servidor, porque CPF e nascimento são hidden);
 *  - o estado do vínculo (coleção memed_prescritor) e o último erro, se houver.
 *
 * O botão "Cadastrar na plataforma" chama o servidor, que consulta primeiro
 * (GET usuários/{external_id}) e só cadastra (POST) se não existir — conforme
 * a doc. SEM chaves configuradas o servidor recusa com mensagem clara: nada é
 * testado contra a API real nesta fase.
 */

const ROTULOS_AMBIENTE: Record<string, string> = {
  homologacao: 'Homologação (testes)',
  producao: 'Produção',
}

const ROTULOS_STATUS: Record<string, string> = {
  nao_cadastrado: 'Não cadastrada na plataforma',
  aguardando_chaves: 'Aguardando as chaves da plataforma',
  cadastrado: 'Cadastrada na plataforma',
  erro: 'Erro no último cadastro',
}

export function CardEstadoMemed({ isAdmin }: { isAdmin: boolean }) {
  const { user } = useAuth()
  const { toast } = useToast()
  const [estado, setEstado] = useState<MemedEstado | null>(null)
  const [carregando, setCarregando] = useState(true)
  const [cadastrando, setCadastrando] = useState(false)

  async function carregar() {
    setCarregando(true)
    try {
      setEstado(await memedPrescritorService.estado())
    } catch {
      setEstado(null)
    } finally {
      setCarregando(false)
    }
  }

  useEffect(() => {
    if (user?.id) void carregar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  async function cadastrar() {
    if (!user?.id) return
    setCadastrando(true)
    try {
      const r = await memedPrescritorService.cadastrar()
      toast({
        title: r.jaExistia ? 'Já cadastrada na plataforma' : 'Cadastro enviado à plataforma',
        description: r.jaExistia
          ? 'A consulta confirmou o vínculo existente.'
          : 'A plataforma aceitou o cadastro da dentista.',
      })
      await carregar()
    } catch (err: any) {
      // Mensagem do servidor (chaves ausentes, faltas no perfil, recusa da API).
      toast({
        title: 'Não foi possível cadastrar',
        description: err?.message || 'Tente novamente.',
        variant: 'destructive',
      })
    } finally {
      setCadastrando(false)
    }
  }

  if (carregando) {
    return (
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardContent className="p-4">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" /> Consultando o estado da integração…
          </div>
        </CardContent>
      </Card>
    )
  }

  if (!estado) {
    return (
      <Card className="border-slate-200 bg-white shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-marca-vermelho" />
            Integração Memed
          </CardTitle>
          <CardDescription className="text-xs">
            Não foi possível consultar o estado agora.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button variant="outline" size="sm" onClick={() => void carregar()}>
            <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Tentar de novo
          </Button>
        </CardContent>
      </Card>
    )
  }

  const statusVinculo = estado.cadastro?.status_cadastro || 'nao_cadastrado'
  const cadastroOk = statusVinculo === 'cadastrado'
  const semChaves = !estado.chavesConfiguradas

  return (
    <Card className="border-slate-200 bg-white shadow-sm">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <CardTitle className="text-base flex items-center gap-2">
              <KeyRound className="w-4 h-4 shrink-0 text-marca-vermelho" />
              <span className="break-words">Integração Memed — estado</span>
            </CardTitle>
            <CardDescription className="text-xs break-words">
              As chaves ficam só no servidor. Aqui aparece o que está pronto e o que falta.
            </CardDescription>
          </div>
          <Badge
            variant="outline"
            className={
              estado.ambiente === 'producao'
                ? 'shrink-0 border-slate-300 text-slate-700'
                : 'shrink-0 border-sky-300 text-sky-700'
            }
          >
            {ROTULOS_AMBIENTE[estado.ambiente] || estado.ambiente}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {/* 1. Chaves no servidor */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-1">
          <div className="flex items-start gap-2">
            <KeyRound className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-500" />
            <p className="text-xs font-semibold text-slate-800 flex-1 min-w-0 break-words">
              Chaves da plataforma no servidor
            </p>
            <span
              className={
                semChaves
                  ? 'inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200'
                  : 'inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200'
              }
            >
              {semChaves ? <X className="h-3 w-3" /> : <Check className="h-3 w-3" />}
              {semChaves ? 'Falta' : 'Pronto'}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 pl-[22px] break-words">
            {semChaves
              ? 'As chaves de homologação ainda não foram coladas no servidor. Quando chegarem, basta colá-las nas variáveis MEMED_API_KEY e MEMED_SECRET_KEY do painel — nada de código precisa mudar.'
              : 'Chaves configuradas no servidor — o cadastro pode ser enviado à plataforma.'}
          </p>
        </div>

        {/* 2. Dados da dentista para o cadastro */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-1">
          <div className="flex items-start gap-2">
            <UserPlus className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-500" />
            <p className="text-xs font-semibold text-slate-800 flex-1 min-w-0 break-words">
              Dados da dentista para o cadastro
            </p>
            <span
              className={
                estado.faltando.length === 0
                  ? 'inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200'
                  : 'inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200'
              }
            >
              {estado.faltando.length === 0 ? (
                <Check className="h-3 w-3" />
              ) : (
                <X className="h-3 w-3" />
              )}
              {estado.faltando.length === 0 ? 'Pronto' : 'Falta'}
            </span>
          </div>
          {estado.faltando.length > 0 ? (
            <ul className="text-[11px] text-amber-800 space-y-0.5 pl-[22px] list-disc">
              {estado.faltando.map((f) => (
                <li key={f.campo} className="break-words">
                  <strong>{f.rotulo}</strong> — {f.motivo}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-[11px] text-slate-600 pl-[22px]">
              Nome, CPF, CRO (número e UF), nascimento e e-mail preenchidos.
            </p>
          )}
        </div>

        {/* 3. Vínculo com a plataforma */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-1">
          <div className="flex items-start gap-2">
            <UserPlus className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-500" />
            <p className="text-xs font-semibold text-slate-800 flex-1 min-w-0 break-words">
              Cadastro na plataforma
            </p>
            <span
              className={
                cadastroOk
                  ? 'inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200'
                  : 'inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200'
              }
            >
              {cadastroOk ? <Check className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
              {ROTULOS_STATUS[cadastroOk ? 'cadastrado' : statusVinculo] || statusVinculo}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 pl-[22px] break-words">
            {statusVinculo === 'aguardando_chaves'
              ? 'A tentativa de cadastro ficou guardada: falta apenas o par de chaves no servidor.'
              : estado.cadastro?.memed_prescritor_id
                ? `Identificador na plataforma: ${estado.cadastro.memed_prescritor_id}`
                : 'O cadastro é enviado pelo servidor quando tudo acima está pronto.'}
          </p>
          {estado.cadastro?.ultimo_erro && (
            <p className="text-[11px] text-red-700 pl-[22px] flex gap-1 break-words">
              <AlertCircle className="h-3 w-3 shrink-0 mt-0.5" />
              <span>{estado.cadastro.ultimo_erro}</span>
            </p>
          )}
        </div>

        {/* Ação única (padrão da clínica: 1 botão por seção, vermelho) */}
        {isAdmin && (
          <div className="flex justify-end pt-1">
            <Button
              type="button"
              onClick={() => void cadastrar()}
              disabled={cadastrando || semChaves || estado.faltando.length > 0}
              className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white min-w-[200px]"
              title={
                semChaves
                  ? 'Disponível quando as chaves forem coladas no servidor'
                  : estado.faltando.length > 0
                    ? 'Complete os dados da dentista antes'
                    : undefined
              }
            >
              {cadastrando ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Enviando…
                </>
              ) : (
                'Cadastrar na plataforma'
              )}
            </Button>
          </div>
        )}

        <p className="text-[11px] text-slate-500 pt-1">
          Ambiente {ROTULOS_AMBIENTE[estado.ambiente] || estado.ambiente}. Nada é enviado à
          plataforma até as chaves estarem no servidor.
        </p>
      </CardContent>
    </Card>
  )
}

export default CardEstadoMemed
