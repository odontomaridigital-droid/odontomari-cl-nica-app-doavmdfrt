import React from 'react'
import { Cake, Check, Send, Gift, CalendarClock, MessageCircle } from 'lucide-react'
import { Paciente, Consulta } from '@/types'
import { PacienteAvatar } from '@/components/PacienteAvatar'
import { cn } from '@/lib/utils'
import { aniversarioAvisoParaConsulta } from '@/lib/aniversarioAvisos'

export interface AniversarianteItem {
  p: Paciente
  janela: { offset: number; idade: number | null; ano: number }
}

interface FaixaAniversarioProps {
  titulo: string
  itens: AniversarianteItem[]
  onAbrir: (pacienteId: string) => void
  cor?: string
  destaque?: boolean
  /** Ids dos pacientes que já receberam a mensagem neste ano */
  enviados?: Set<string>
  /** Quando informado, mostra o botão de enviar em quem ainda não recebeu */
  onEnviar?: (item: AniversarianteItem) => void
  /** Clique no selo de enviado — permite desfazer */
  onDesfazerEnvio?: (item: AniversarianteItem) => void
}

/** Data (dd/mm) do aniversário a partir do dia e mês de nascimento. */
function diaMes(dataNascimento?: string | null): string {
  const s = String(dataNascimento ?? '')
  const m = s.match(/^\d{4}-(\d{2})-(\d{2})/)
  if (!m) return ''
  return `${m[2]}/${m[1]}`
}

/** Texto do deslocamento: "hoje", "há 3 dias", "em 2 dias". */
function quando(offset: number): string {
  if (offset === 0) return 'hoje'
  if (offset === -1) return 'ontem'
  if (offset === 1) return 'amanhã'
  if (offset < 0) return `há ${Math.abs(offset)} dias`
  return `em ${offset} dias`
}

/** Badge dourado "Aniversariante de hoje" — destaque principal do painel. */
export const BadgeAniversarianteHoje: React.FC<{ className?: string }> = ({ className }) => (
  <span
    className={cn(
      'inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none bg-amber-100 text-amber-800 border border-amber-400',
      className,
    )}
  >
    <Gift className="w-3 h-3" />
    Aniversariante de hoje
  </span>
)

/** Texto curto do aviso, reaproveitado pela linha do diálogo e pelo card. */
export function textoAvisoAniversario(diasAntes: number): string {
  if (diasAntes === 0) return 'hoje'
  if (diasAntes === 1) return 'amanhã'
  return `em ${diasAntes} dias`
}

/**
 * Uma faixa de aniversariantes (passados, hoje ou próximos).
 * Mostra quem já recebeu (selo verde) e quem ainda não (botão de enviar),
 * para a recepção nunca parabenizar o mesmo paciente duas vezes no ano.
 */
export const FaixaAniversario: React.FC<FaixaAniversarioProps> = ({
  titulo,
  itens,
  onAbrir,
  cor = 'text-slate-600',
  destaque = false,
  enviados,
  onEnviar,
  onDesfazerEnvio,
}) => {
  const pretendeMostrarStatus = !!enviados

  return (
    <div className="flex flex-col sm:flex-row sm:items-start gap-1 sm:gap-2">
      <span
        className={cn(
          'text-[10px] font-bold uppercase tracking-wide shrink-0 sm:w-44 sm:pt-1.5',
          cor,
        )}
      >
        {titulo}
      </span>
      {itens.length === 0 ? (
        <span className="text-[11px] text-slate-400 sm:pt-1.5">ninguém</span>
      ) : (
        <div className="flex flex-wrap items-center gap-1.5">
          {itens.map((item) => {
            const { p, janela } = item
            const jaEnviado = pretendeMostrarStatus ? enviados!.has(p.id) : false
            const ehHoje = janela.offset === 0

            return (
              <span
                key={p.id}
                className={cn(
                  'flex items-center gap-1 rounded-full pl-1 pr-1 py-0.5 border',
                  jaEnviado
                    ? 'bg-emerald-50 border-emerald-300'
                    : ehHoje
                      ? // Aniversariante do dia: destaque dourado, acima dos demais
                        'bg-amber-100 border-amber-400 ring-2 ring-amber-300/70'
                      : destaque
                        ? 'bg-pink-600 border-pink-600 text-white'
                        : janela.offset < 0
                          ? 'bg-white border-slate-200'
                          : 'bg-white border-pink-200',
                )}
              >
                <button
                  type="button"
                  onClick={() => onAbrir(p.id)}
                  title={`Abrir prontuário de ${p.nome}`}
                  className="flex items-center gap-1.5 pl-0.5 pr-1.5 py-0.5 rounded-full hover:opacity-80"
                >
                  <PacienteAvatar
                    paciente={p}
                    className="w-5 h-5"
                    textClassName={destaque && !jaEnviado ? 'text-[8px] text-white' : 'text-[8px]'}
                  />
                  <span
                    className={cn(
                      'text-[11px] font-semibold leading-none',
                      jaEnviado ? 'text-emerald-900' : destaque ? 'text-white' : 'text-slate-800',
                    )}
                  >
                    {p.nome}
                  </span>
                  <span
                    className={cn(
                      'text-[10px] leading-none',
                      jaEnviado
                        ? 'text-emerald-700'
                        : destaque
                          ? 'text-pink-100'
                          : 'text-slate-500',
                    )}
                  >
                    {diaMes(p.data_nascimento)}
                    {janela.idade !== null && ` · ${janela.idade} anos`}
                    {' · '}
                    {quando(janela.offset)}
                  </span>
                  {destaque && !jaEnviado && <Cake className="w-3 h-3 shrink-0" />}
                  {ehHoje && !jaEnviado && <Gift className="w-3 h-3 shrink-0 text-amber-600" />}
                </button>

                {/* Selo de enviado / botão de enviar */}
                {pretendeMostrarStatus && jaEnviado && (
                  <button
                    type="button"
                    onClick={() => onDesfazerEnvio?.(item)}
                    title="Já recebeu neste ano. Clique para desfazer."
                    className="shrink-0 w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center"
                  >
                    <Check className="w-3 h-3" />
                  </button>
                )}
                {pretendeMostrarStatus && !jaEnviado && onEnviar && (
                  <button
                    type="button"
                    onClick={() => onEnviar(item)}
                    title="Enviar parabéns pelo WhatsApp"
                    className="shrink-0 w-5 h-5 rounded-full bg-pink-600 text-white flex items-center justify-center hover:bg-pink-700"
                  >
                    <Send className="w-2.5 h-2.5" />
                  </button>
                )}
              </span>
            )
          })}
        </div>
      )}
    </div>
  )
}

/**
 * Linha de aviso usada no diálogo de detalhes da consulta: aparece quando o
 * aniversário do paciente cai na janela (3 a 7 dias depois da consulta).
 */
export const AvisoConsultaAniversarioLinha: React.FC<{
  diasAntes: number
  dataAniversario: string
}> = ({ diasAntes, dataAniversario }) => {
  return (
    <div className="flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-300 px-2 py-1.5">
      <Gift className="w-3.5 h-3.5 text-amber-600 shrink-0" />
      <span className="text-[11px] font-semibold text-amber-900 leading-tight">
        O aniversário do paciente é {textoAvisoAniversario(diasAntes)} ({dataAniversario})
      </span>
      <MessageCircle className="w-3 h-3 text-amber-500 shrink-0" />
      <span className="text-[10px] text-amber-700 leading-tight">
        aproveite a consulta para parabenizar
      </span>
    </div>
  )
}

/**
 * Card de aviso no painel de aniversariantes: lista as consultas marcadas
 * para os próximos dias cujo paciente faz aniversário em ~5 dias (3 a 7) —
 * a recepção aproveita a consulta que já vai acontecer para parabenizar.
 */
export const AvisosConsultaAniversario: React.FC<{
  consultas: Consulta[]
  onAbrirConsulta?: (c: Consulta) => void
}> = ({ consultas, onAbrirConsulta }) => {
  const hoje = new Date()
  const avisos = consultas
    .map((c) => ({ c, aviso: aniversarioAvisoParaConsulta(c, hoje) }))
    .filter((x): x is { c: Consulta; aviso: NonNullable<typeof x.aviso> } => x.aviso !== null)
    .sort((a, b) => a.aviso.diasAntes - b.aviso.diasAntes)

  if (avisos.length === 0) return null

  return (
    <div className="mt-3 rounded-lg bg-amber-50/80 border border-amber-300 px-3 py-2">
      <div className="flex items-center gap-1.5">
        <CalendarClock className="w-3.5 h-3.5 text-amber-600" />
        <p className="text-[11px] font-bold text-amber-900 uppercase tracking-wide">
          Consulta perto do aniversário
        </p>
      </div>
      <p className="text-[10px] text-amber-700 mt-0.5">
        Paciente com consulta marcada por volta de 5 dias antes do aniversário — aproveite o
        atendimento para parabenizar.
      </p>
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {avisos.map(({ c, aviso }) => {
          const nome = c.expand?.paciente?.nome || aviso.paciente
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onAbrirConsulta?.(c)}
              className="inline-flex items-center gap-1 rounded-full bg-white border border-amber-300 px-2 py-0.5 hover:bg-amber-100 transition-colors"
              title={`Consulta de ${nome} — ver detalhes`}
            >
              <PacienteAvatar paciente={c.expand?.paciente} className="w-4 h-4" />
              <span className="text-[11px] font-semibold text-slate-800">{nome}</span>
              <span className="text-[10px] text-amber-800">
                aniv. {aviso.dataAniversario} ·{' '}
                {aviso.diasAntes === 0 ? 'hoje' : `faltam ${aviso.diasAntes} dias`}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
