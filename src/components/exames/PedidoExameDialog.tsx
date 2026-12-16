import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ScanLine, Plus, Trash2, Loader2, AlertCircle, Link2, ShieldCheck } from 'lucide-react'
import { CampoComIA } from '@/components/voz/CampoComIA'
import { OdontogramaMapa, type EstadoDente } from '@/components/odontograma/OdontogramaMapa'
import {
  ALCANCE_POR_EXAME,
  TIPOS_EXAME,
  validarExames,
  type ExamePedido,
  type TipoExame,
} from '@/lib/examesRadiografia'
import { descricaoExame } from '@/lib/exameMensagem'
import { AutocompleteProcedimento } from '@/components/busca/AutocompleteProcedimento'
import { camposObrigatoriosDoPaciente } from '@/lib/receitaDigital'
import { DadosReceitaDialog } from '@/components/receitas/DadosReceitaDialog'
import { pedidosExameService, type PedidoExame } from '@/services/pedidosExame'
import { gerarPdfExame } from '@/lib/examePdf'
import { useAssinaturaUsuario } from '@/hooks/useAssinaturaUsuario'
import type { ClinicaConfig, Paciente } from '@/types'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'

interface PedidoExameDialogProps {
  open: boolean
  pacienteId: string
  pacienteNome: string
  paciente?: Paciente
  autorId?: string
  config: ClinicaConfig
  /** Pedido em edição: preenche o formulário e salva via editar (mig 0098). */
  pedidoEditando?: PedidoExame | null
  onOpenChange: (open: boolean) => void
  onCriado: (pedido: PedidoExame) => void
  onError: (title: string, message: string) => void
}

/** Item da lista em edição: o tipo + os campos que aquele tipo aceita. */
interface ItemForm {
  exame: TipoExame
  dentes: string[]
  regiao: string
}

const TIPOS_DISPONIVEIS = Object.keys(TIPOS_EXAME) as TipoExame[]

/**
 * Diálogo "Novo pedido de exame" (dentista).
 *
 * Regra de ouro: cada item da lista mostra SÓ os campos que o tipo aceita,
 * lidos de ALCANCE_POR_EXAME — não existe campo livre que deixe o pedido sair
 * com dente onde não cabe (nem com região em branco onde é obrigatória).
 *
 * O odontograma aparece em todo exame que aceita dente e serve como SELETOR:
 * tocar o dente marca/desmarca. Um pedido pode ter panorâmica + periapical +
 * tomografia; por isso o tipo mora em cada item, nunca no pedido.
 *
 * Antes de gerar o PDF, os quatro dados que a receita já exige do paciente
 * (nome completo, CPF, nascimento e telefone) são conferidos pela MESMA regra
 * (camposObrigatoriosDoPaciente): a clínica de imagem precisa identificar o
 * paciente, e o link do whatsapp sai pelo telefone cadastrado.
 */
export const PedidoExameDialog: React.FC<PedidoExameDialogProps> = ({
  open,
  pacienteId,
  pacienteNome,
  paciente,
  autorId,
  config,
  pedidoEditando,
  onOpenChange,
  onCriado,
  onError,
}) => {
  const { toast } = useToast()
  const { user } = useAuth()
  const assinaturaUrl = useAssinaturaUsuario(user)

  const [itens, setItens] = useState<ItemForm[]>([])
  const [tipoNovo, setTipoNovo] = useState<TipoExame>('panoramica')
  const [hipotese, setHipotese] = useState('')
  const [urgente, setUrgente] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  // Regra do dono: completa o que falta no cadastro antes de prosseguir
  const [pacienteAtual, setPacienteAtual] = useState<Paciente | undefined>(paciente)
  const [dadosOpen, setDadosOpen] = useState(false)
  const [seguirDepois, setSeguirDepois] = useState(false)

  // Busca flexível no campo de região (pedido da usuária, 12/2026): sugestões
  // que contenham o termo, sem acento/maiúscula. Catálogo fixo — região é
  // texto livre, a lista é ajuda, não limite.
  const SUGESTOES_REGIAO = [
    'Seio maxilar direito',
    'Seio maxilar esquerdo',
    'Mandíbula (maxilar inferior)',
    'Maxila (maxilar superior)',
    'ATM direita',
    'ATM esquerda',
    'Sínfise mentual',
    'Ramo da mandíbula direito',
    'Ramo da mandíbula esquerdo',
    'Palato',
  ]
  const sugestoesRegiaoRef = useRef(SUGESTOES_REGIAO)

  useEffect(() => {
    setPacienteAtual(paciente)
  }, [paciente])

  useEffect(() => {
    if (!open) return
    if (pedidoEditando) {
      // Edição (menu ⋮ da aba Exames): reabre preenchido com o pedido atual.
      setItens(
        (pedidoEditando.exames || []).map((e) => ({
          exame: e.exame,
          dentes: (e.dentes || []).map(String),
          regiao: e.regiao || '',
        })),
      )
      setHipotese(pedidoEditando.hipotese || '')
      setUrgente(pedidoEditando.urgencia === 'urgente')
    } else {
      setItens([])
      setHipotese('')
      setUrgente(false)
    }
    setTipoNovo('panoramica')
    setErro('')
    setSalvando(false)
    setSeguirDepois(false)
  }, [open, pedidoEditando])

  const faltando = useMemo(
    () =>
      pacienteAtual
        ? camposObrigatoriosDoPaciente({
            nome: pacienteAtual.nome,
            cpf: pacienteAtual.cpf,
            data_nascimento: pacienteAtual.data_nascimento,
            telefone: pacienteAtual.telefone,
            email: pacienteAtual.email,
          })
        : [],
    [pacienteAtual],
  )

  const adicionarItem = (tipo: TipoExame) => {
    // não repete o mesmo tipo com os mesmos alvos: panorâmica só entra uma vez
    const jaTemIgual = itens.some(
      (i) => i.exame === tipo && (ALCANCE_POR_EXAME[tipo] === 'nenhum' ? true : false),
    )
    if (jaTemIgual) {
      toast({
        title: `${TIPOS_EXAME[tipo]} já está no pedido`,
        description: 'Para pedir de novo com outros dentes, use o mesmo item e marque os dentes.',
      })
      return
    }
    setItens((prev) => [...prev, { exame: tipo, dentes: [], regiao: '' }])
    setErro('')
  }

  const removerItem = (idx: number) => setItens((prev) => prev.filter((_, i) => i !== idx))

  const alternarDente = (idx: number, dente: number) => {
    setItens((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item
        const d = String(dente)
        const existe = item.dentes.indexOf(d) >= 0
        return {
          ...item,
          dentes: existe ? item.dentes.filter((x) => x !== d) : [...item.dentes, d],
        }
      }),
    )
  }

  const definirRegiao = (idx: number, regiao: string) =>
    setItens((prev) => prev.map((item, i) => (i === idx ? { ...item, regiao } : item)))

  /** Estados para o odontograma: nenhum dente pintado — é seletor, não diagnóstico. */
  const estadosVazios: EstadoDente[] = []

  const salvar = async () => {
    if (salvando) return
    const exames: ExamePedido[] = itens.map((i) => ({
      exame: i.exame,
      dentes: i.dentes,
      regiao: i.regiao.trim(),
    }))

    const problemas = validarExames(exames)
    if (problemas.length > 0) {
      setErro(problemas.map((p) => p.mensagem).join(' '))
      return
    }

    // Dados obrigatórios do paciente ANTES do PDF e do link
    if (faltando.length > 0) {
      setSeguirDepois(true)
      setDadosOpen(true)
      return
    }

    await gravar(exames)
  }

  const gravar = async (exames: ExamePedido[]) => {
    setSalvando(true)
    setErro('')
    try {
      // Edição grava com rastro (editada_em/editada_por, mig 0098); criação
      // registra o pedido novo.
      const salvo = pedidoEditando
        ? await pedidosExameService.editar(pedidoEditando.id, {
            exames,
            hipotese,
            urgencia: urgente ? 'urgente' : 'rotina',
          })
        : await pedidosExameService.criar({
            paciente: pacienteId,
            dentista: autorId || user?.id || '',
            exames,
            hipotese,
            urgencia: urgente ? 'urgente' : 'rotina',
          })

      // PDF: gerado aqui, guardado no registro (arquivo protegido). Falhar no
      // arquivo NÃO desfaz o pedido — o PDF pode ser gerado de novo depois.
      // Na edição o PDF é regenerado para refletir o pedido alterado.
      let comPdf = salvo
      try {
        const arquivo = await gerarPdfExame({
          pedido: salvo,
          pacienteNome,
          config: {
            nome_clinica: config.nome_clinica,
            dentista_nome: config.dentista_nome,
            dentista_cro: config.dentista_cro,
            dentista_titulo: config.dentista_titulo,
            dentista_cro_uf: config.dentista_cro_uf,
          },
          assinatura_url: assinaturaUrl || undefined,
        })
        comPdf = await pedidosExameService.arquivarPdf(salvo.id, arquivo)
      } catch (errPdf: any) {
        onError(
          'Pedido salvo, mas o PDF não foi guardado',
          errPdf?.message ||
            'O pedido está no prontuário. Use "PDF" na lista para gerar o documento novamente.',
        )
      }

      toast({ title: pedidoEditando ? 'Pedido de exame atualizado' : 'Pedido de exame registrado' })
      onOpenChange(false)
      onCriado(comPdf)
    } catch (err: any) {
      setErro(err?.message || 'Não foi possível salvar o pedido.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={(o) => !o && !salvando && onOpenChange(false)}>
        <DialogContent className="w-[calc(100vw-1rem)] max-w-2xl p-0 gap-0 max-h-[92dvh] flex flex-col">
          <DialogHeader className="p-4 pb-3 border-b border-slate-100">
            <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
              <ScanLine className="w-5 h-5 text-marca-vermelho" />
              {pedidoEditando ? 'Editar pedido de exame' : 'Novo pedido de exame'} — {pacienteNome}
            </DialogTitle>
            <DialogDescription className="text-xs">
              Escolha um exame por vez. Cada exame pede só o que se aplica a ele: dentes no
              odontograma, região anatômica, ou nada.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-4 py-3 min-h-0 space-y-4">
            {/* ===== Adicionar exame ===== */}
            <div className="space-y-1.5">
              <Label className="text-xs">Adicionar exame</Label>
              <div className="flex flex-wrap gap-1.5">
                {TIPOS_DISPONIVEIS.map((tipo) => (
                  <button
                    key={tipo}
                    type="button"
                    onClick={() => adicionarItem(tipo)}
                    className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-marca-vermelho hover:text-marca-vermelho"
                  >
                    <Plus className="w-3 h-3" />
                    {TIPOS_EXAME[tipo]}
                  </button>
                ))}
              </div>
            </div>

            {/* ===== Lista de exames do pedido ===== */}
            {itens.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
                Nenhum exame no pedido ainda. Toque em um exame acima para começar.
              </div>
            ) : (
              <div className="space-y-3">
                {itens.map((item, idx) => {
                  const alcance = ALCANCE_POR_EXAME[item.exame]
                  const aceitaDente = alcance === 'dentes' || alcance === 'dentes_ou_regiao'
                  const aceitaRegiao = alcance === 'regiao' || alcance === 'dentes_ou_regiao'
                  return (
                    <div
                      key={`${item.exame}-${idx}`}
                      className="rounded-lg border border-slate-200 bg-slate-50/60 p-3 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Badge className="bg-marca-vermelho text-white hover:bg-marca-vermelho text-[10px]">
                              {idx + 1}
                            </Badge>
                            <span className="text-sm font-semibold text-slate-900">
                              {TIPOS_EXAME[item.exame]}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {alcance === 'nenhum'
                              ? 'Imagem da boca inteira — não precisa indicar dente nem região.'
                              : aceitaDente && aceitaRegiao
                                ? 'Marque os dentes no odontograma ou descreva a região.'
                                : aceitaDente
                                  ? 'Marque os dentes no odontograma.'
                                  : 'Descreva a região anatômica.'}
                          </p>
                        </div>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-slate-400 hover:text-red-600 shrink-0"
                          onClick={() => removerItem(idx)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>

                      {/* Dentes: odontograma seletor (todo exame que aceita dente) */}
                      {aceitaDente && (
                        <div className="rounded-md border border-slate-200 bg-white p-2">
                          <OdontogramaMapa
                            estados={estadosVazios}
                            selecionados={item.dentes.map(Number)}
                            onSelecionar={(d) => alternarDente(idx, d)}
                            mostrarLegenda={false}
                          />
                          <p className="text-[11px] text-slate-600 mt-1">
                            {item.dentes.length > 0
                              ? `Dentes marcados: ${[...item.dentes]
                                  .sort((a, b) => Number(a) - Number(b))
                                  .join(', ')}`
                              : 'Toque nos dentes para marcar.'}
                          </p>
                        </div>
                      )}

                      {/* Região: campo de texto só quando o tipo aceita */}
                      {aceitaRegiao && (
                        <div className="space-y-1">
                          <Label className="text-[11px]">
                            Região anatômica{aceitaDente ? ' (opcional se marcou dentes)' : ''}
                          </Label>
                          <AutocompleteProcedimento
                            id={`exame-regiao-${idx}`}
                            valor={item.regiao}
                            onChange={(texto) => definirRegiao(idx, texto)}
                            opcoes={sugestoesRegiaoRef.current.map((nome) => ({ id: nome, nome }))}
                            placeholder="Ex.: seio maxilar direito"
                            className="text-xs"
                          />
                        </div>
                      )}

                      {/* Prévia do que vai para o PDF e para o WhatsApp */}
                      <p className="text-[11px] text-slate-500 italic break-words">
                        {descricaoExame({
                          exame: item.exame,
                          dentes: item.dentes,
                          regiao: item.regiao,
                        })}
                      </p>
                    </div>
                  )
                })}
              </div>
            )}

            {/* ===== Hipótese clínica ===== */}
            <CampoComIA
              label="Hipótese clínica / indicação (opcional)"
              contexto="hipótese diagnóstica e indicação clínica de um pedido de exame radiográfico odontológico"
              rows={2}
              placeholder="Ex.: investigar lesão periapical no dente 26."
              value={hipotese}
              onChange={setHipotese}
              maxLength={2000}
              onErro={(title, description) => onError(title, description)}
            />

            {/* ===== Urgência ===== */}
            <div className="flex items-start gap-2 rounded-md border border-slate-200 bg-white p-2.5">
              <input
                id="exame-urgente"
                type="checkbox"
                checked={urgente}
                onChange={(e) => setUrgente(e.target.checked)}
                className="mt-0.5 w-4 h-4 text-marca-vermelho rounded cursor-pointer shrink-0"
              />
              <label htmlFor="exame-urgente" className="text-xs text-slate-700 cursor-pointer">
                <span className="font-semibold">Urgente</span> — o pedido sai destacado no PDF e a
                mensagem do paciente usa o texto de urgência.
              </label>
            </div>

            {faltando.length > 0 && (
              <div className="flex gap-1.5 rounded-md border border-amber-200 bg-amber-50/70 p-2.5 text-xs text-amber-900">
                <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                <span>
                  Antes de gerar o PDF, o app vai pedir o que falta no cadastro:{' '}
                  {faltando.map((f) => f.rotulo).join(', ')}. É o que a clínica de imagem usa para
                  identificar o paciente.
                </span>
              </div>
            )}

            {erro && (
              <p className="rounded-md bg-rose-50 p-2 text-xs text-rose-800 break-words">{erro}</p>
            )}

            <div className="flex gap-1.5 rounded-md border border-slate-200 bg-slate-50 p-2.5 text-[11px] text-slate-600">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 mt-0.5 text-emerald-600" />
              <span>
                O PDF é guardado no prontuário (arquivo protegido: só abre com login). O paciente
                recebe um link que vale 90 dias e é renovado a cada novo envio.
              </span>
            </div>
          </div>

          <div className="p-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="w-full sm:w-auto"
              onClick={() => onOpenChange(false)}
              disabled={salvando}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              className="w-full sm:w-auto bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white"
              onClick={salvar}
              disabled={salvando || itens.length === 0}
            >
              {salvando ? (
                <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />
              ) : (
                <Link2 className="w-4 h-4 mr-1.5" />
              )}
              {salvando
                ? pedidoEditando
                  ? 'Salvando...'
                  : 'Gerando o pedido...'
                : pedidoEditando
                  ? 'Salvar alterações'
                  : 'Gerar pedido e PDF'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Completa o que falta no cadastro e volta direto para o pedido */}
      <DadosReceitaDialog
        open={dadosOpen}
        paciente={pacienteAtual || null}
        onOpenChange={(o) => {
          setDadosOpen(o)
          if (!o && seguirDepois && faltando.length === 0) {
            setSeguirDepois(false)
          }
        }}
        onPronto={(atualizado) => {
          setPacienteAtual(atualizado)
          setSeguirDepois(false)
          // Já com os dados completos: gera o pedido sem pedir de novo
          const exames: ExamePedido[] = itens.map((i) => ({
            exame: i.exame,
            dentes: i.dentes,
            regiao: i.regiao.trim(),
          }))
          if (validarExames(exames).length === 0) {
            gravar(exames)
          }
        }}
      />
    </>
  )
}

export default PedidoExameDialog
