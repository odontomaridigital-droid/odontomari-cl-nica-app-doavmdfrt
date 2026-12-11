import React, { useState } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Oportunidade, resumoReferencia, MensagensPorFinalidade } from '@/lib/oportunidades'
import { createWhatsAppUrl, formatCurrency, formatPhone } from '@/lib/formatters'
import {
  MessageCircle,
  PhoneOff,
  Wallet,
  CalendarX,
  CalendarCheck,
  UserX,
  Copy,
  Pencil,
  AlertTriangle,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import type { TipoOportunidade } from '@/lib/oportunidades'

const ICONES: Record<TipoOportunidade, React.ElementType> = {
  planejamento_aberto: Wallet,
  retorno_vencido: CalendarCheck,
  faltou: UserX,
  cancelou: CalendarX,
  sem_voltar_6m: CalendarCheck,
  sem_telefone: PhoneOff,
}

const CORES: Record<TipoOportunidade, { chip: string; iconeBox: string }> = {
  planejamento_aberto: {
    chip: 'bg-amber-50 text-amber-800 border-amber-200',
    iconeBox: 'bg-amber-50 text-amber-600',
  },
  faltou: {
    chip: 'bg-marca-vermelho-claro text-marca-vermelho-escuro border-red-200',
    iconeBox: 'bg-marca-vermelho-claro text-marca-vermelho',
  },
  cancelou: {
    chip: 'bg-slate-100 text-slate-700 border-slate-200',
    iconeBox: 'bg-slate-100 text-slate-600',
  },
  retorno_vencido: {
    chip: 'bg-rose-50 text-rose-800 border-rose-200',
    iconeBox: 'bg-rose-50 text-rose-600',
  },
  sem_voltar_6m: {
    chip: 'bg-blue-50 text-blue-800 border-blue-200',
    iconeBox: 'bg-blue-50 text-blue-600',
  },
  sem_telefone: {
    chip: 'bg-purple-50 text-purple-800 border-purple-200',
    iconeBox: 'bg-purple-50 text-purple-600',
  },
}

interface OportunidadeColunaProps {
  titulo: string
  descricao: string
  tipo: TipoOportunidade
  lista: Oportunidade[]
  /** Mensagem em uso de cada finalidade, vinda de mensagens_automaticas */
  mensagens: MensagensPorFinalidade
  /** Texto já preenchido por paciente (dadosMensagemDe), vindo da página */
  textosPreenchidos?: Map<string, string>
  /** Abre a edição das mensagens (só para quem pode escrever) */
  onEditarMensagem?: (tipo: TipoOportunidade) => void
  /** Pode editar? Conta `leitura` só confere. */
  podeEditar: boolean
}

export const OportunidadeColuna: React.FC<OportunidadeColunaProps> = ({
  titulo,
  descricao,
  tipo,
  lista,
  mensagens,
  textosPreenchidos,
  onEditarMensagem,
  podeEditar,
}) => {
  const { toast } = useToast()
  const Icone = ICONES[tipo]
  const cor = CORES[tipo]
  const [aberta, setAberta] = useState(false)

  const modelo = mensagens[tipo]
  const temMensagem = !!(modelo?.texto || '').trim()

  // Exemplo real: o primeiro paciente da lista, já preenchido pela página.
  const exemplo = lista[0]
  const textoExemplo = (temMensagem && textosPreenchidos?.get(exemplo?.pacienteId)) || ''

  /** Texto enviado de verdade: preenchido com os dados reais do paciente. */
  const textoDe = (op: Oportunidade) => textosPreenchidos?.get(op.pacienteId) || ''

  /** Lista "Sem telefone cadastrado": não é para contactar, é para completar o cadastro. */
  const ehListaSemTelefone = tipo === 'sem_telefone'

  const abrirWhatsApp = (op: Oportunidade) => {
    const msg = textoDe(op)
    if (!msg) {
      toast({
        title: 'Sem mensagem configurada',
        description: 'Escreva a mensagem desta lista antes de enviar.',
        variant: 'destructive',
      })
      return
    }
    window.open(createWhatsAppUrl(op.telefone, msg), '_blank')
  }

  const copiarMensagem = (op: Oportunidade) => {
    const msg = textoDe(op)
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
          description: `Mensagem de ${op.pacienteNome} copiada.`,
        }),
      )
      .catch(() => toast({ title: 'Não foi possível copiar', variant: 'destructive' }))
  }

  return (
    <Card className="border-slate-200 shadow-sm bg-white flex flex-col">
      <div className="px-4 pt-4 pb-3 border-b border-slate-100 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${cor.iconeBox}`}
            >
              <Icone className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 truncate">{titulo}</h2>
              <p className="text-[11px] text-slate-500 truncate">{descricao}</p>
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
                onClick={() => onEditarMensagem?.(tipo)}
                title="Editar a mensagem desta lista"
              >
                <Pencil className="w-3 h-3 mr-1" />
                Editar
              </Button>
            )}
          </div>
          {temMensagem ? (
            <>
              <p
                className={`text-[11px] text-slate-700 mt-1 whitespace-pre-wrap ${
                  aberta ? '' : 'line-clamp-2'
                }`}
              >
                {textoExemplo}
              </p>
              <button
                type="button"
                onClick={() => setAberta((v) => !v)}
                className="text-[10px] text-slate-500 underline mt-0.5"
              >
                {aberta ? 'mostrar menos' : 'ver completa'}
              </button>
            </>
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
          lista.map((op) => (
            <div
              key={op.pacienteId}
              className="rounded-xl border border-slate-200 p-3 space-y-2 hover:border-marca-vermelho/40 hover:bg-slate-50/60 transition-colors"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{op.pacienteNome}</p>
                  <p className="text-[11px] text-slate-500">
                    {resumoReferencia(op)}
                    {op.telefone ? ` · ${formatPhone(op.telefone)}` : ''}
                  </p>
                </div>
                {typeof op.valorTotal === 'number' && op.valorTotal > 0 && (
                  <Badge className="bg-emerald-50 text-emerald-700 hover:bg-emerald-50 border border-emerald-200 text-[11px] shrink-0 font-bold">
                    {formatCurrency(op.valorTotal)}
                  </Badge>
                )}
              </div>

              {op.telefone && !ehListaSemTelefone ? (
                <div className="flex items-center gap-1.5">
                  <Button
                    data-tour="op-whats"
                    size="sm"
                    className="h-8 flex-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                    onClick={() => abrirWhatsApp(op)}
                    disabled={!temMensagem}
                    title={
                      temMensagem
                        ? 'Abrir o WhatsApp com a mensagem pronta'
                        : 'Configure a mensagem desta lista'
                    }
                  >
                    <MessageCircle className="w-3.5 h-3.5 mr-1" />
                    WhatsApp
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-[11px] text-slate-600 border-slate-200 px-2.5"
                    onClick={() => copiarMensagem(op)}
                    disabled={!temMensagem}
                    title="Copiar mensagem pronta"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </Button>
                </div>
              ) : (
                <a
                  href={`/pacientes/${op.pacienteId}/prontuario`}
                  className="flex items-center gap-1.5 text-[11px] text-slate-500 bg-slate-50 border border-slate-100 rounded-lg px-2.5 py-2 hover:bg-slate-100 transition-colors"
                  title={`Abrir cadastro de ${op.pacienteNome} para atualizar o telefone`}
                >
                  <PhoneOff className="w-3.5 h-3.5 shrink-0" />
                  Sem telefone cadastrado — atualize no cadastro do paciente.
                </a>
              )}
            </div>
          ))
        )}
      </CardContent>
    </Card>
  )
}
