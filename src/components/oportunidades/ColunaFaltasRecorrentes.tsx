import React from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { createWhatsAppUrl, formatDateBr, formatPhone } from '@/lib/formatters'
import type { OportunidadeFaltas } from '@/lib/oportunidades'
import type { MensagemAutomatica } from '@/types'
import { CalendarX2, Copy, MessageCircle, Pencil, AlertTriangle, PhoneOff } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/contexts/AuthContext'
import { enviosMensagemService } from '@/services/clinica'

/** Limite de faltas a partir do qual a sugestão vira ligar, não mandar mensagem. */
const FALTAS_PARA_LIGAR = 5

/**
 * Ação sugerida por faixa: com telefone e 5+ faltas o caso pede uma ligação
 * (entender o que houve); com telefone e menos que isso, mensagem de
 * reativação; sem telefone, só dá para ligar — e antes cadastrar o número.
 */
export function acaoSugerida(f: { telefone: string; total: number }): string {
  if (f.telefone) {
    return f.total >= FALTAS_PARA_LIGAR
      ? 'Ligar para entender o que houve'
      : 'Enviar mensagem de reativação'
  }
  return 'Ligar — sem telefone cadastrado'
}

interface ColunaFaltasProps {
  lista: OportunidadeFaltas[]
  /** Mensagem em uso da finalidade `faltas_recorrentes` (null = usa o texto aprovado) */
  mensagem: MensagemAutomatica | null
  /** Texto já preenchido por paciente, com {faltas_total}, calculado pela página */
  textosPreenchidos: Map<string, string>
  /** Abre a edição da mensagem da lista */
  onEditarMensagem?: () => void
  /** Pode editar? Conta `leitura` só confere. */
  podeEditar: boolean
}

/**
 * Lista "Faltas e desmarcações repetidas": pacientes com 3 ou mais faltas ou
 * desmarcações nos últimos 12 meses (calculada em calcularFaltasRecorrentes).
 * Mesmo padrão visual e de envio das outras colunas de Oportunidades.
 */
export const ColunaFaltasRecorrentes: React.FC<ColunaFaltasProps> = ({
  lista,
  mensagem,
  textosPreenchidos,
  onEditarMensagem,
  podeEditar,
}) => {
  const { toast } = useToast()
  const { user } = useAuth()

  const temMensagem = textosPreenchidos.size > 0

  // Exemplo real: o primeiro paciente da lista, já preenchido pela página.
  const textoExemplo = textosPreenchidos.get(lista[0]?.pacienteId || '') || ''

  const textoDe = (f: OportunidadeFaltas) => textosPreenchidos.get(f.pacienteId) || ''

  /** Abre o WhatsApp com o texto pronto e registra o envio (canal manual). */
  const abrirWhatsApp = (f: OportunidadeFaltas) => {
    const msg = textoDe(f)
    if (!msg) {
      toast({
        title: 'Sem mensagem configurada',
        description: 'Escreva a mensagem desta lista antes de enviar.',
        variant: 'destructive',
      })
      return
    }
    window.open(createWhatsAppUrl(f.telefone, msg), '_blank', 'noopener,noreferrer')
    registrar(f)
  }

  const registrar = (f: OportunidadeFaltas) => {
    enviosMensagemService
      .registrar({
        pacienteId: f.pacienteId,
        mensagemId: mensagem?.id,
        finalidade: 'faltas_recorrentes',
        canal: 'whatsapp_manual',
        usuarioId: user?.id,
        observacoes: `${f.total} faltas/desmarcações nos últimos 12 meses`,
      })
      .catch((err: any) => {
        toast({
          title: 'Enviou, mas não registrou',
          description: err?.message || 'O envio foi feito; o registro falhou.',
          variant: 'destructive',
        })
      })
  }

  const copiarMensagem = (f: OportunidadeFaltas) => {
    const msg = textoDe(f)
    if (!msg) {
      toast({
        title: 'Mensagem indisponível',
        description: 'Tente de novo em instantes: os dados do paciente ainda estão carregando.',
        variant: 'destructive',
      })
      return
    }
    navigator.clipboard
      .writeText(msg)
      .then(() =>
        toast({
          title: 'Mensagem copiada!',
          description: `Mensagem de ${f.pacienteNome} copiada.`,
        }),
      )
      .catch(() => toast({ title: 'Não foi possível copiar', variant: 'destructive' }))
  }

  return (
    <Card className="border-slate-200 shadow-sm bg-white flex flex-col">
      <div className="px-4 pt-4 pb-3 border-b border-slate-100 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-marca-vermelho-claro text-marca-vermelho">
              <CalendarX2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 truncate">
                Faltas e desmarcações repetidas
              </h2>
              <p className="text-[11px] text-slate-500 truncate">
                3 ou mais faltas ou desmarcações nos últimos 12 meses
              </p>
            </div>
          </div>
          <Badge
            variant="outline"
            className="text-[11px] font-bold shrink-0 border-marca-vermelho/30 text-marca-vermelho bg-marca-vermelho-claro/60"
          >
            {lista.length}
          </Badge>
        </div>

        {/* Mensagem da lista: renderizada, com o botão de editar */}
        <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-2">
          <div className="flex items-start justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Mensagem desta lista
            </p>
            {podeEditar && (
              <Button
                variant="ghost"
                size="sm"
                className="h-6 px-1.5 text-[11px] text-marca-vermelho hover:text-marca-vermelho-escuro shrink-0"
                onClick={() => onEditarMensagem?.()}
                title="Editar a mensagem desta lista"
              >
                <Pencil className="w-3 h-3 mr-1" />
                Editar
              </Button>
            )}
          </div>
          {temMensagem ? (
            <p className="text-[11px] text-slate-700 mt-1 whitespace-pre-wrap line-clamp-2">
              {textoExemplo}
            </p>
          ) : (
            <p className="text-[11px] text-amber-800 mt-1 flex items-center gap-1">
              <AlertTriangle className="w-3 h-3 shrink-0" />
              Sem mensagem configurada para esta lista.
            </p>
          )}
        </div>
      </div>

      <CardContent className="p-3 space-y-2 flex-1">
        {lista.length === 0 ? (
          <div className="p-6 text-center">
            <p className="text-xs text-slate-400">Nenhum paciente nesta lista por enquanto.</p>
          </div>
        ) : (
          lista.map((f) => {
            const podeWhatsApp = Boolean(f.telefone) && textoDe(f) !== ''
            return (
              <div
                key={f.pacienteId}
                className="rounded-xl border border-slate-200 p-3 space-y-2 hover:border-marca-vermelho/40 hover:bg-slate-50/60 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <a
                      href={`/pacientes/${f.pacienteId}/prontuario`}
                      className="text-sm font-semibold text-slate-900 truncate block hover:text-marca-vermelho hover:underline"
                      title={`Abrir prontuário de ${f.pacienteNome}`}
                    >
                      {f.pacienteNome}
                    </a>
                    <p className="text-[11px] text-slate-500">
                      {f.ultimaData ? `última em ${formatDateBr(f.ultimaData)} · ` : ''}
                      {f.telefone ? formatPhone(f.telefone) : 'sem telefone'}
                    </p>
                  </div>
                  <Badge
                    variant="outline"
                    className="shrink-0 border-amber-300 text-amber-700 bg-amber-50 text-[11px] font-bold"
                    title={`${f.total} faltas/desmarcações nos últimos 12 meses`}
                  >
                    {f.total}×
                  </Badge>
                </div>

                <p className="text-[11px] text-slate-600">
                  <span className="font-semibold text-slate-500">Ação sugerida:</span>{' '}
                  {acaoSugerida(f)}
                </p>

                {podeWhatsApp ? (
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      className="h-8 flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                      onClick={() => abrirWhatsApp(f)}
                      title="Abrir o WhatsApp com a mensagem pronta"
                    >
                      <MessageCircle className="w-3.5 h-3.5 mr-1" />
                      WhatsApp
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 text-[11px] text-slate-600 border-slate-200 px-2.5"
                      onClick={() => copiarMensagem(f)}
                      title="Copiar mensagem pronta"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                ) : (
                  <a
                    href={`/pacientes/${f.pacienteId}/prontuario`}
                    className="flex items-center gap-1.5 text-[11px] text-slate-500 bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-2 hover:bg-slate-100 transition-colors"
                    title={`Abrir cadastro de ${f.pacienteNome} para atualizar o telefone`}
                  >
                    <PhoneOff className="w-3.5 h-3.5 shrink-0" />
                    {f.telefone
                      ? 'Mensagem ainda sem texto — edite a mensagem da lista.'
                      : 'Sem telefone cadastrado — atualize no cadastro do paciente.'}
                  </a>
                )}
              </div>
            )
          })
        )}
      </CardContent>
    </Card>
  )
}
