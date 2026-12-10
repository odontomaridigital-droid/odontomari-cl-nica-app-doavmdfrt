import React, { useEffect, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Loader2 } from 'lucide-react'
import { prontuariosService, orcamentosService, procedimentosService } from '@/services/clinica'
import type { StatusEventoDente } from '@/lib/odontogramaHistorico'
import {
  inferirEstadoDoTexto,
  ROTULO_STATUS_EVENTO,
  STATUS_EVENTO_EDITAVEIS,
} from '@/lib/odontogramaHistorico'
import { registrarLog } from '@/services/logsAuditoria'
import { useToast } from '@/hooks/use-toast'
import { hojeIso } from '@/lib/datas'
import { formatCurrency, formatValorInput, parseValorInput } from '@/lib/formatters'
import type { Procedimento } from '@/types'
import { CampoComIA } from '@/components/voz/CampoComIA'

/**
 * RegistrarDenteDialog — ação EXPLÍCITA de admin sobre um dente.
 * Dois caminhos, escolhidos antes:
 *  1. "Registrar"  → evolução no prontuário com o dente preenchido (aparece no histórico como concluído)
 *  2. "Planejar"   → item novo num Planejamento de Tratamento aberto (aparece como pendente)
 */
export interface RegistrarDenteAbertura {
  dente: string
  modo: 'registrar' | 'planejar'
}

interface Props {
  abertura: RegistrarDenteAbertura | null
  pacienteId: string
  pacienteNome: string
  onFechar: () => void
  onSalvo: () => void
}

export const RegistrarDenteDialog: React.FC<Props> = ({
  abertura,
  pacienteId,
  pacienteNome,
  onFechar,
  onSalvo,
}) => {
  const { toast } = useToast()
  const [procedimento, setProcedimento] = useState('')
  const [data, setData] = useState(hojeIso())
  const [observacao, setObservacao] = useState('')
  const [valorTexto, setValorTexto] = useState('')
  const [procedimentos, setProcedimentos] = useState<Procedimento[]>([])
  const [salvando, setSalvando] = useState(false)
  // Estado do dente neste registro: inferido do texto (provisório/preparo) e
  // ajustável à mão; em "Planejar" o item nasce pendente, então não se pergunta.
  const [estadoEscolhido, setEstadoEscolhido] = useState<StatusEventoDente>('concluido')
  const [estadoAjustado, setEstadoAjustado] = useState(false)

  const modo = abertura?.modo || 'registrar'
  const dente = abertura?.dente || ''

  useEffect(() => {
    if (!abertura) return
    setProcedimento('')
    setData(hojeIso())
    setObservacao('')
    setValorTexto('')
    setEstadoEscolhido('concluido')
    setEstadoAjustado(false)
    let ativo = true
    procedimentosService
      .getAll()
      .then((lista) => {
        if (ativo) setProcedimentos(lista)
      })
      .catch(() => {})
    return () => {
      ativo = false
    }
  }, [abertura])

  const salvar = async () => {
    if (!procedimento.trim()) {
      toast({ title: 'Informe o procedimento', variant: 'destructive' })
      return
    }
    const infere = inferirEstadoDoTexto(`${procedimento} ${observacao}`)
    const estadoFinal = estadoAjustado ? estadoEscolhido : infere || 'concluido'
    const sufixo =
      estadoFinal === 'concluido'
        ? ''
        : ` [estado: ${ROTULO_STATUS_EVENTO[estadoFinal].toLowerCase()}]`
    setSalvando(true)
    try {
      if (modo === 'registrar') {
        const criado = await prontuariosService.create({
          paciente: pacienteId,
          data,
          dente_regiao: dente,
          procedimentos: (procedimento.trim() + sufixo).trim(),
          anotacoes: observacao.trim(),
        } as never)
        await registrarLog(
          'criou',
          'prontuario',
          `Registro no dente ${dente} (${procedimento.trim()}) — ${pacienteNome}`,
          criado?.id || '',
        )
        toast({ title: `Registrado no dente ${dente}` })
      } else {
        const valor = parseValorInput(valorTexto)
        await orcamentosService.adicionarItemEmAberto(pacienteId, {
          dente,
          procedimento: procedimento.trim(),
          valor,
          observacao: observacao.trim(),
        })
        await registrarLog(
          'criou',
          'planejamento',
          `Item planejado no dente ${dente} (${procedimento.trim()}) — ${pacienteNome}`,
        )
        toast({ title: `Procedimento planejado no dente ${dente}` })
      }
      onSalvo()
      onFechar()
    } catch {
      toast({ title: 'Não foi possível salvar', variant: 'destructive' })
    } finally {
      setSalvando(false)
    }
  }

  return (
    <Dialog open={!!abertura} onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {modo === 'registrar' ? `Registrar no dente ${dente}` : `Planejar no dente ${dente}`}
          </DialogTitle>
          <DialogDescription>
            {modo === 'registrar'
              ? 'Cria um registro de evolução no prontuário, vinculado ao dente.'
              : 'Cria um item pendente num Planejamento de Tratamento aberto do paciente.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="dente-procedimento">Procedimento *</Label>
            <Input
              id="dente-procedimento"
              value={procedimento}
              onChange={(e) => setProcedimento(e.target.value)}
              placeholder="Ex.: Restauração em resina"
              list="lista-procedimentos"
              autoComplete="off"
            />
            <datalist id="lista-procedimentos">
              {procedimentos.map((p) => (
                <option key={p.id} value={p.nome} />
              ))}
            </datalist>
          </div>

          {modo === 'registrar' && (
            <div className="space-y-1.5">
              <Label htmlFor="dente-estado">Estado do dente neste registro</Label>
              <Select
                value={estadoAjustado ? estadoEscolhido : 'auto'}
                onValueChange={(v) => {
                  if (v === 'auto') {
                    setEstadoAjustado(false)
                    setEstadoEscolhido('concluido')
                  } else {
                    setEstadoAjustado(true)
                    setEstadoEscolhido(v as StatusEventoDente)
                  }
                }}
              >
                <SelectTrigger id="dente-estado">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="auto">
                    {inferirEstadoDoTexto(`${procedimento} ${observacao}`) || 'Concluído'}{' '}
                    (automático pelo texto)
                  </SelectItem>
                  {STATUS_EVENTO_EDITAVEIS.map((s) => (
                    <SelectItem key={s} value={s}>
                      {ROTULO_STATUS_EVENTO[s]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-[11px] text-muted-foreground">
                O odontograma usa este estado na cor do dente (ex.: provisório, preparo).
              </p>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="dente-data">
              {modo === 'registrar' ? 'Data do procedimento' : 'Data do planejamento'}
            </Label>
            <Input
              id="dente-data"
              type="date"
              value={data}
              onChange={(e) => setData(e.target.value)}
            />
          </div>

          {modo === 'planejar' && (
            <div className="space-y-1.5">
              <Label htmlFor="dente-valor">Valor</Label>
              <Input
                id="dente-valor"
                inputMode="decimal"
                value={valorTexto}
                onChange={(e) => setValorTexto(e.target.value)}
                placeholder="0,00"
                autoComplete="off"
              />
              {valorTexto && (
                <p className="text-[11px] text-muted-foreground">
                  {formatCurrency(parseValorInput(valorTexto))}
                </p>
              )}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="dente-obs">Observação</Label>
            <CampoComIA
              contexto="observação registrada no dente durante o atendimento odontológico, sobre o que foi encontrado ou realizado"
              rows={3}
              placeholder="Opcional"
              maxLength={600}
              value={observacao}
              onChange={setObservacao}
              onErro={(titulo, mensagem) =>
                toast({ title: titulo, description: mensagem, variant: 'destructive' })
              }
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button variant="outline" size="sm" onClick={onFechar} disabled={salvando}>
              Cancelar
            </Button>
            <Button size="sm" onClick={salvar} disabled={salvando}>
              {salvando && <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />}
              Salvar
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
