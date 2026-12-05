import React from 'react'
import { useNavigate } from 'react-router-dom'
import { CalendarClock, Copy, Phone, ShieldAlert, Send, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { OportunidadeColuna } from '@/components/oportunidades/OportunidadeColuna'
import { createWhatsAppUrl } from '@/lib/formatters'
import { toast } from '@/hooks/use-toast'

interface Props {
  pacientes: OportunidadePaciente[]
}

interface OportunidadePaciente {
  nome: string
  telefone: string
  faltas: number
  ultimaOcorrencia?: string
}

const ROTULO_ACAO = 'Ação sugerida'

/** Etiqueta curta de ação sugerida, por faixa de faltas. */
export function acaoSugerida(p: OportunidadePaciente): string {
  if (p.telefone) {
    return p.faltas >= 5 ? 'Ligar para entender o que houve' : 'Enviar mensagem de reativação'
  }
  return 'Ligar — sem telefone cadastrado'
}

export const ColunaFaltasRecorrentes: React.FC<Props> = ({ pacientes }) => (
  <OportunidadeColuna
    titulo="Faltas recorrentes"
    subtitulo={`${pacientes.length} ${pacientes.length === 1 ? 'paciente' : 'pacientes'} com faltas repetidas`}
    vazio="Nenhum paciente com faltas recorrentes"
    limite={20}
  >
    {pacientes.map((p) => {
      const acao = acaoSugerida(p)
      const podeWhatsApp = Boolean(p.telefone)
      return (
        <div
          key={p.id}
          className="rounded-lg border bg-card p-3 transition-colors hover:bg-accent/5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{p.nome}</p>
              <p className="text-xs text-muted-foreground">
                {p.faltas} {p.faltas === 1 ? 'falta' : 'faltas'}
                {p.ultimaOcorrencia ? ` · última em ${p.ultimaOcorrencia}` : ''}
              </p>
            </div>
            <Badge variant="outline" className="shrink-0 border-amber-300 text-amber-700">
              {p.faltas}×
            </Badge>
          </div>

          <p className="mt-2 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">{ROTULO_ACAO}:</span> {acao}
          </p>

          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              className="h-8 text-xs"
              disabled={!podeWhatsApp}
              onClick={() => enviarWhatsApp(p)}
            >
              <Send className="mr-1 h-3.5 w-3.5" />
              Enviar WhatsApp
            </Button>
            {podeWhatsApp && (
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs"
                onClick={() => copiarMensagem(p)}
              >
                <Copy className="mr-1 h-3.5 w-3.5" />
                Copiar
              </Button>
            )}
          </div>
        </div>
      )
    })}
  </OportunidadeColuna>
)

/** Mensagem cordial de reativação, com nome e total de faltas. */
function mensagemReativacao(p: OportunidadePaciente): string {
  const nomeCurto = p.nome.split(' ')[0]
  const total = p.faltas
  return (
    `Olá ${nomeCurto}! Aqui é da Odontomari. ` +
    `Notamos que você não pôde comparecer a ${total} ${total === 1 ? 'consulta agendada' : 'consultas agendadas'} recentemente. ` +
    'Se preferir, podemos remarcar em outro dia e horário que fique melhor para você. ' +
    'Pode responder aqui para combinarmos?'
  )
}

function enviarWhatsApp(p: OportunidadePaciente) {
  window.open(createWhatsAppUrl(p.telefone, mensagemReativacao(p)), '_blank', 'noopener')
}

async function copiarMensagem(p: OportunidadePaciente) {
  try {
    await navigator.clipboard.writeText(mensagemReativacao(p))
    toast({ title: 'Mensagem copiada', description: `Para ${p.nome}.` })
  } catch {
    toast({
      title: 'Não foi possível copiar',
      description: 'Copie a mensagem manualmente.',
      variant: 'destructive',
    })
  }
}

export default ColunaFaltasRecorrentes
