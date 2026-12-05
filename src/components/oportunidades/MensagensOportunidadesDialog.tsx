import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Save, MessageSquare, RotateCcw } from 'lucide-react'
import { preencherMensagem, type DadosMensagem } from '@/lib/mensagens'
import { AjudaVariaveis } from '@/components/AjudaVariaveis'
import { dadosMensagemDe, type IndiceMensagens } from '@/lib/mensagensPaciente'
import type { Paciente } from '@/types'
import { mensagensAutomaticasService } from '@/services/clinica'
import type { ClinicaConfig, MensagemAutomatica } from '@/types'
import type { FinalidadeMensagem } from '@/lib/mensagens'
import { useToast } from '@/hooks/use-toast'

/** As listas com mensagem própria: as seis de /oportunidades + faltas recorrentes. */
export const TIPOS_COM_MENSAGEM: { tipo: FinalidadeMensagem; label: string }[] = [
  { tipo: 'planejamento_aberto', label: 'Planejamento em aberto' },
  { tipo: 'retorno_vencido', label: 'Retorno vencido' },
  { tipo: 'faltou', label: 'Faltou à consulta' },
  { tipo: 'cancelou', label: 'Cancelou e não remarcou' },
  { tipo: 'sem_voltar_6m', label: 'Sem voltar há 6+ meses' },
  { tipo: 'sem_telefone', label: 'Sem telefone cadastrado' },
  { tipo: 'faltas_recorrentes', label: 'Faltas e desmarcações repetidas' },
]

interface Props {
  open: boolean
  onOpenChange: (v: boolean) => void
  /** Todas as mensagens da coleção, como vieram do banco. */
  mensagens: MensagemAutomatica[]
  config: ClinicaConfig | null
  /** Recarrega a lista na tela depois de salvar. */
  onSalvo: () => Promise<void> | void
  /** Paciente real para a prévia "Como chega no celular" (opcional). */
  pacienteExemplo?: Paciente | null
  /** Índice O(1) com os dados por paciente (opcional; sem ele, prévia fictícia). */
  indice?: IndiceMensagens | null
}

/**
 * Edição das mensagens de contato das listas de Oportunidades.
 *
 * O texto de cada finalidade é lido e gravado em `mensagens_automaticas`:
 * nada aqui é fixo no código. Uma mensagem em uso por finalidade.
 */
export const MensagensOportunidadesDialog: React.FC<Props> = ({
  open,
  onOpenChange,
  mensagens,
  config,
  onSalvo,
  pacienteExemplo,
  indice,
}) => {
  const { toast } = useToast()
  const [tipoAtual, setTipoAtual] = useState<FinalidadeMensagem>('planejamento_aberto')
  const [texto, setTexto] = useState('')
  const [salvando, setSalvando] = useState(false)
  const areaTexto = useRef<HTMLTextAreaElement | null>(null)

  /** O registro em uso de cada finalidade (a ativa ganha). */
  const registroDe = useMemo(() => {
    const mapa = new Map<string, MensagemAutomatica>()
    for (const m of mensagens) {
      const atual = mapa.get(m.finalidade)
      if (!atual || (!atual.ativo && m.ativo)) mapa.set(m.finalidade, m)
    }
    return mapa
  }, [mensagens])

  const registro = registroDe.get(tipoAtual)

  // Ao abrir ou trocar de finalidade, mostra o texto que está gravado.
  useEffect(() => {
    setTexto(registro?.texto || '')
  }, [tipoAtual, registro?.id, registro?.texto])

  const exemplo = useMemo(() => {
    if (pacienteExemplo && indice) {
      const dados = dadosMensagemDe(pacienteExemplo, indice, {
        clinica: config?.nome_clinica,
        dentista: config?.dentista_nome,
        dentistaCro: config?.dentista_cro,
        telefone: config?.telefone_clinica,
      })
      if (tipoAtual === 'faltas_recorrentes') dados.faltasTotal = 3
      return preencherMensagem(texto, dados)
    }
    const dadosFicticio: DadosMensagem = {
      pacienteNome: 'Maria Souza',
      clinica: config?.nome_clinica,
      dentista: config?.dentista_nome,
      telefone: config?.telefone_clinica,
    }
    if (tipoAtual === 'faltas_recorrentes') dadosFicticio.faltasTotal = 3
    return preencherMensagem(texto, dadosFicticio)
  }, [texto, pacienteExemplo, indice, config, tipoAtual])

  /** Insere a variável na posição do cursor do campo de texto. */
  const inserir = (tag: string) => {
    const campo = areaTexto.current
    const posicaoViva = campo && document.activeElement === campo ? campo.selectionStart : null
    setTexto((t) => {
      const posicao = posicaoViva ?? t.length
      return `${t.slice(0, posicao)}${tag}${t.slice(posicao)}`
    })
    const depois = (posicaoViva ?? texto.length) + tag.length
    requestAnimationFrame(() => {
      if (!campo) return
      campo.focus()
      campo.setSelectionRange(depois, depois)
    })
  }

  const salvar = async () => {
    const limpo = texto.trim()
    if (!limpo) {
      toast({
        title: 'Escreva o texto da mensagem',
        description: 'Sem texto, a lista não consegue abrir o WhatsApp.',
        variant: 'destructive',
      })
      return
    }
    setSalvando(true)
    try {
      const label = TIPOS_COM_MENSAGEM.find((t) => t.tipo === tipoAtual)?.label || tipoAtual
      if (registro) {
        await mensagensAutomaticasService.update(registro.id, { texto: limpo, ativo: true })
      } else {
        await mensagensAutomaticasService.create({
          nome:
            tipoAtual === 'faltas_recorrentes'
              ? `Contato — Faltas recorrentes`
              : `Contato — ${label}`,
          finalidade: tipoAtual,
          texto: limpo,
          ativo: true,
        })
      }
      await onSalvo()
      toast({ title: 'Mensagem salva', description: 'Vale na hora para esta lista.' })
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-marca-vermelho" />
            Mensagens das listas
          </DialogTitle>
          <DialogDescription className="text-xs">
            O texto que vai no WhatsApp de cada lista. É só o texto: o envio continua sendo manual,
            clicando no botão de cada paciente.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-[210px_1fr] gap-3 py-2">
          {/* Lista das finalidades */}
          <div className="space-y-1">
            {TIPOS_COM_MENSAGEM.map(({ tipo, label }) => {
              const m = registroDe.get(tipo)
              const ativo = tipo === tipoAtual
              return (
                <button
                  key={tipo}
                  type="button"
                  onClick={() => setTipoAtual(tipo)}
                  className={`w-full text-left rounded-lg border px-2.5 py-2 text-[12px] transition-colors ${
                    ativo
                      ? 'border-marca-vermelho bg-marca-vermelho-claro text-marca-vermelho-escuro font-semibold'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <span className="block leading-tight">{label}</span>
                  <span className="block text-[10px] font-normal text-slate-500 mt-0.5">
                    {m && (m.texto || '').trim() ? 'configurada' : 'sem mensagem'}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Editor da finalidade escolhida */}
          <div className="space-y-3 min-w-0">
            <div>
              <div className="flex items-center justify-between gap-2">
                <Label className="text-xs">Texto da mensagem</Label>
                <AjudaVariaveis aoInserir={inserir} />
              </div>
              <Textarea
                ref={areaTexto}
                rows={6}
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
                placeholder="Olá {primeiro_nome}. Aqui é do {clinica}..."
                className="mt-1 text-xs sm:text-sm"
              />
              <p className="text-[10px] text-slate-400 mt-1">
                {texto.length} caracteres. Toque no ? ao lado para ver as variáveis; texto entre
                chaves que não esteja na lista aparece literalmente.
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
              <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                Como chega no celular (exemplo)
              </p>
              <p className="text-xs text-slate-700 mt-1 whitespace-pre-wrap">{exemplo || '—'}</p>
              <p className="text-[10px] text-slate-400 mt-1">
                {pacienteExemplo
                  ? 'Prévia com dados do primeiro paciente da lista (sem dado, a variável fica em branco).'
                  : 'Paciente fictício: Maria Souza. Nome da clínica, dentista e telefone vêm de Configurações.'}
              </p>
            </div>

            {registro && (
              <Badge variant="outline" className="text-[10px] text-slate-600">
                {registro.nome}
                {registro.ativo ? ' · em uso' : ''}
              </Badge>
            )}
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            size="sm"
            className="text-xs"
            onClick={() => setTexto(registro?.texto || '')}
            title="Descartar o que foi digitado e voltar ao texto gravado"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1" />
            Descartar
          </Button>
          <Button
            size="sm"
            disabled={salvando}
            onClick={salvar}
            className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white text-xs"
          >
            <Save className="w-3.5 h-3.5 mr-1" />
            {salvando ? 'Salvando...' : 'Salvar mensagem'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
