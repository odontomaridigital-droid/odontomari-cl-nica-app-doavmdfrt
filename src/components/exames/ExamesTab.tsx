import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  FileText,
  Download,
  MessageCircle,
  Link2,
  Upload,
  Loader2,
  ScanLine,
  CalendarClock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { useAuth } from '@/contexts/AuthContext'
import { formatDateBr, createWhatsAppUrl } from '@/lib/formatters'
import { descricaoExame, mensagemWhatsAppPedido } from '@/lib/exameMensagem'
import { urlPublicaPedidoExame } from '@/lib/exameLinkPublico'
import {
  pedidosExameService,
  ROTULO_STATUS_PEDIDO,
  type PedidoExame,
} from '@/services/pedidosExame'
import {
  configuracoesService,
  mensagensAutomaticasService,
  DEFAULT_CONFIGS,
} from '@/services/clinica'
import type { ClinicaConfig, MensagemAutomatica, Paciente } from '@/types'
import { PedidoExameDialog } from '@/components/exames/PedidoExameDialog'
import { MenuAcoesRegistro } from '@/components/prontuario/MenuAcoesRegistro'
import { DialogConfirmarExclusao } from '@/components/prontuario/DialogConfirmarExclusao'

interface ExamesTabProps {
  pacienteId: string
  pacienteNome: string
  pacienteTelefone?: string
  /** Paciente completo: checagem dos obrigatórios antes do PDF */
  paciente?: Paciente
  autorId?: string
  isAdmin: boolean
  onSaved?: () => void
  /** Quantos pedidos existem — o rótulo da aba mostra o número */
  onTotalChange?: (total: number) => void
  onError: (title: string, message: string) => void
}

/**
 * Aba "Exames" da ficha do paciente — pedidos de exame radiográfico.
 *
 * O motor (coleção pedidos_exame, PDF protegido, link público /p/{codigo} com
 * limite de tentativas) já existia. Esta aba é a superfície: lista o que foi
 * pedido, com data, exames, urgência e situação, e dá as quatro ações do dia a
 * dia — baixar o PDF, enviar no WhatsApp, copiar o link e anexar o resultado.
 *
 * Detalhes que valem dinheiro:
 *  - "Enviar no WhatsApp" pede ao SERVIDOR para renovar o link (agora + 90
 *    dias, mesmo código) antes de abrir a conversa. Link vencido enviado por
 *    WhatsApp é paciente na clínica de imagem sem poder abrir o pedido.
 *  - O PDF é arquivo PROTEGIDO: a URL sai com token de sessão, nunca o endereço
 *    cru do armazenamento.
 *  - Só o administrador (dentista) cria pedido; recepção baixa, envia e anexa
 *    o resultado; a conta de leitura só consulta.
 */
export interface ExamesTabHandle {
  abrirNovo: () => void
}

/** A ação "novo pedido" mora na barra fixa, ao lado do label — um único botão
    por seção (pedido da usuária); a aba expõe abrirNovo por ref. */
export const ExamesTab = forwardRef<ExamesTabHandle, ExamesTabProps>(
  (
    {
      pacienteId,
      pacienteNome,
      pacienteTelefone,
      paciente,
      autorId,
      isAdmin,
      onSaved,
      onTotalChange,
      onError,
    },
    ref,
  ) => {
    const { toast } = useToast()
    const { isLeitura } = useAuth()
    const podeAgir = !isLeitura

    const [pedidos, setPedidos] = useState<PedidoExame[]>([])
    const [carregando, setCarregando] = useState(true)
    const [config, setConfig] = useState<ClinicaConfig>(DEFAULT_CONFIGS)
    const [modeloNormal, setModeloNormal] = useState<MensagemAutomatica | null>(null)
    const [modeloUrgente, setModeloUrgente] = useState<MensagemAutomatica | null>(null)

    const [dialogoNovo, setDialogoNovo] = useState(false)
    const [enviando, setEnviando] = useState<string | null>(null)
    const [baixando, setBaixando] = useState<string | null>(null)
    const [anexando, setAnexando] = useState<string | null>(null)
    const inputAnexo = useRef<HTMLInputElement | null>(null)
    const pedidoAnexo = useRef<string | null>(null)

    // Diálogo de envio que abre logo depois de salvar um pedido
    const [enviarAgora, setEnviarAgora] = useState<PedidoExame | null>(null)

    // Editar/excluir pedido (menu ⋮ — só admin; exclusão lógica, mig 0098)
    const [pedidoEditando, setPedidoEditando] = useState<PedidoExame | null>(null)
    const [paraExcluir, setParaExcluir] = useState<PedidoExame | null>(null)
    const [excluindo, setExcluindo] = useState(false)
    // Ref para o onCriado saber se foi edição (o estado já pode ter sido limpo)
    const editandoRef = useRef<PedidoExame | null>(null)

    const carregar = useCallback(async () => {
      setCarregando(true)
      try {
        const lista = await pedidosExameService.listar(pacienteId)
        setPedidos(lista)
        onTotalChange?.(lista.length)
      } catch (err: any) {
        onError('Não foi possível carregar os pedidos de exame', err?.message || 'Tente novamente.')
      } finally {
        setCarregando(false)
      }
    }, [pacienteId, onError])

    useEffect(() => {
      carregar()
    }, [carregar])

    // Configurações + modelos de mensagem (o texto vive em Configurações → Mensagens)
    useEffect(() => {
      let ativo = true
      configuracoesService
        .getConfigs()
        .then((c) => ativo && setConfig(c))
        .catch(() => {})
      mensagensAutomaticasService
        .getAtiva('pedido_exame')
        .then((m) => ativo && setModeloNormal(m))
        .catch(() => {})
      mensagensAutomaticasService
        .getAtiva('pedido_exame_urgente')
        .then((m) => ativo && setModeloUrgente(m))
        .catch(() => {})
      return () => {
        ativo = false
      }
    }, [])

    const total = pedidos.length

    /** Resumo curto dos exames de um pedido: "Panorâmica + Periapical (26, 27)" */
    const resumo = (p: PedidoExame): string =>
      (Array.isArray(p.exames) ? p.exames : []).map((e) => descricaoExame(e)).join(' • ')

    const baixarPdf = async (pedido: PedidoExame) => {
      setBaixando(pedido.id)
      try {
        if (!pedido.pdf) {
          throw new Error(
            'Este pedido não tem PDF guardado. Abra o pedido e salve de novo para gerar o arquivo.',
          )
        }
        const url = await pedidosExameService.urlPdf(pedido)
        if (!url)
          throw new Error('Não foi possível abrir o arquivo. Entre novamente e tente de novo.')
        window.open(url, '_blank')
      } catch (err: any) {
        onError('Erro ao abrir o PDF do pedido', err?.message || 'Tente novamente.')
      } finally {
        setBaixando(null)
      }
    }

    /**
     * Envia no WhatsApp: pede o link ao servidor (que RENOVA a validade e conta o
     * envio), abre a conversa com o texto do catálogo e depois garante o registro
     * no pedido quando o servidor não contou sozinho.
     */
    const enviarWhatsApp = async (pedido: PedidoExame) => {
      setEnviando(pedido.id)
      try {
        const link = await pedidosExameService.gerarLink(pedido.id)
        // O link público mora no BACKEND (rota /p/{codigo} do hook
        // pedido_exame_link.js): os hosts de frontend são estáticos e nunca
        // entregam /p — abrir o caminho no próprio host caía no 404 do app.
        const url = urlPublicaPedidoExame(link)

        // Texto: catálogo (Configurações → Mensagens); fallback no lib
        const modelo = pedido.urgencia === 'urgente' ? modeloUrgente : modeloNormal
        const mensagem = mensagemWhatsAppPedido(
          pacienteNome,
          {
            nome_clinica: config.nome_clinica,
            dentista_nome: config.dentista_nome,
            dentista_titulo: config.dentista_titulo,
          },
          Array.isArray(pedido.exames) ? pedido.exames : [],
          url,
          pedido.urgencia === 'urgente',
          modelo?.texto || '',
        )

        if (!pacienteTelefone) {
          // Sem telefone: entrega o link para a recepção copiar e avisa
          try {
            await navigator.clipboard.writeText(url)
          } catch {
            /* clipboard bloqueado: a mensagem abaixo já explica */
          }
          onError(
            'Paciente sem telefone',
            'O link do pedido foi copiado. Cadastre o telefone do paciente para enviar pelo WhatsApp.',
          )
        } else {
          window.open(createWhatsAppUrl(pacienteTelefone, mensagem), '_blank')
        }

        // Servidor novo já grava enviado_em/envios (item c da correção). Se a
        // resposta não trouxer o contador — backend ainda sem a correção — o
        // registro é feito aqui, para o pedido não ficar "emitido" para sempre.
        if (typeof link?.envios !== 'number') {
          await pedidosExameService.marcarEnviado(pedido.id, pedido.envios)
        }
        await carregar()
      } catch (err: any) {
        onError('Não foi possível enviar o pedido', err?.message || 'Tente novamente.')
      } finally {
        setEnviando(null)
      }
    }

    /** Copia o link renovado — para colar em outro canal (e-mail, outro celular). */
    const copiarLink = async (pedido: PedidoExame) => {
      setEnviando(pedido.id)
      try {
        const link = await pedidosExameService.gerarLink(pedido.id)
        const url = urlPublicaPedidoExame(link)
        await navigator.clipboard.writeText(url)
        if (typeof link?.envios !== 'number') {
          await pedidosExameService.marcarEnviado(pedido.id, pedido.envios)
          await carregar()
        }
        toast({
          title: 'Link do pedido copiado',
          description: 'O link vale por 90 dias a partir de agora.',
        })
      } catch (err: any) {
        onError(
          'Não foi possível copiar o link',
          err?.message || 'O navegador pode estar bloqueando a cópia. Tente pelo celular.',
        )
      } finally {
        setEnviando(null)
      }
    }

    /** Anexar resultado: abre o seletor de arquivo; o upload segue no onChange. */
    const escolherAnexo = (pedido: PedidoExame) => {
      pedidoAnexo.current = pedido.id
      inputAnexo.current?.click()
    }

    const subirAnexo = async (e: React.ChangeEvent<HTMLInputElement>) => {
      const arquivo = e.target.files?.[0]
      const id = pedidoAnexo.current
      e.target.value = ''
      if (!arquivo || !id) return
      const aceito =
        arquivo.type === 'application/pdf' || /^image\/(jpe?g|png|webp)$/i.test(arquivo.type)
      if (!aceito) {
        onError('Arquivo não suportado', 'Use PDF, JPG, PNG ou WEBP.')
        return
      }
      if (arquivo.size > 20 * 1024 * 1024) {
        onError('Arquivo maior que 20 MB', 'Reduza o arquivo e tente de novo.')
        return
      }
      setAnexando(id)
      try {
        await pedidosExameService.anexarResultado(id, arquivo)
        toast({ title: 'Resultado anexado ao pedido' })
        await carregar()
        onSaved?.()
      } catch (err: any) {
        onError('Não foi possível anexar o resultado', err?.message || 'Tente novamente.')
      } finally {
        setAnexando(null)
        pedidoAnexo.current = null
      }
    }

    const abrirResultado = async (pedido: PedidoExame) => {
      const url = await pedidosExameService.urlAnexoResultado(pedido)
      if (!url) {
        onError('Resultado sem arquivo', 'O anexo não foi encontrado. Anexe de novo.')
        return
      }
      window.open(url, '_blank')
    }

    const abrirNovo = useCallback(() => setDialogoNovo(true), [])
    useImperativeHandle(ref, () => ({ abrirNovo }), [abrirNovo])

    /** Excluir pedido — exclusão lógica pelo service (rastro mig 0098); some da lista. */
    const confirmarExclusao = async () => {
      if (!paraExcluir) return
      setExcluindo(true)
      try {
        await pedidosExameService.excluir(paraExcluir.id)
        toast({ title: 'Pedido de exame excluído' })
        setParaExcluir(null)
        await carregar()
        onSaved?.()
      } catch (err: any) {
        onError('Não foi possível excluir o pedido', err?.message || 'Tente novamente.')
      } finally {
        setExcluindo(false)
      }
    }

    /** Editar pedido: reabre o diálogo de emissão preenchido (o PDF atual é mantido). */
    const abrirEdicao = (pedido: PedidoExame) => {
      editandoRef.current = pedido
      setPedidoEditando(pedido)
      setDialogoNovo(true)
    }

    const corStatus: Record<string, string> = useMemo(
      () => ({
        emitido: 'bg-slate-100 text-slate-700 border-slate-300',
        enviado: 'bg-sky-50 text-sky-800 border-sky-300',
        resultado_anexado: 'bg-emerald-50 text-emerald-800 border-emerald-300',
      }),
      [],
    )

    return (
      <div className="space-y-4">
        <input
          ref={inputAnexo}
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={subirAnexo}
        />

        {carregando ? (
          <Card className="border-slate-200 shadow-sm bg-white">
            <CardContent className="p-6 text-center text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin inline mr-1.5" />
              Carregando pedidos de exame...
            </CardContent>
          </Card>
        ) : total === 0 ? (
          <Card className="border-dashed border-2 border-slate-200 shadow-none text-center p-8 bg-white">
            <ScanLine className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h3 className="font-medium text-slate-700 text-sm">Nenhum pedido de exame</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              {isAdmin
                ? 'Emita o primeiro pedido: escolha os exames, marque os dentes no odontograma e o paciente recebe o link no WhatsApp.'
                : 'Nenhum exame solicitado pelo dentista até o momento.'}
            </p>
          </Card>
        ) : (
          <>
            <p className="text-xs text-slate-500">
              {total} pedido{total > 1 ? 's' : ''} de exame neste paciente
            </p>

            <div className="space-y-3">
              {pedidos.map((pedido) => {
                const urgente = pedido.urgencia === 'urgente'
                const status = pedido.status || 'emitido'
                return (
                  <Card key={pedido.id} className="border-slate-200 shadow-sm bg-white">
                    <CardHeader className="p-4 pb-2 border-b border-slate-100">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="bg-marca-vermelho-claro text-marca-vermelho-escuro hover:bg-marca-vermelho-claro text-xs">
                          {formatDateBr(pedido.created)}
                        </Badge>
                        {urgente && (
                          <Badge className="bg-rose-600 text-white hover:bg-rose-600 text-[11px] gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            Urgente
                          </Badge>
                        )}
                        <Badge
                          variant="outline"
                          className={`text-[11px] ${corStatus[status] || corStatus.emitido}`}
                        >
                          {status === 'resultado_anexado' && (
                            <CheckCircle2 className="w-3 h-3 mr-1" />
                          )}
                          {ROTULO_STATUS_PEDIDO[status] || status}
                        </Badge>
                        {Number(pedido.envios) > 0 && (
                          <span className="text-[11px] text-slate-400">
                            enviado {Number(pedido.envios)}x
                            {pedido.enviado_em
                              ? ` • último em ${formatDateBr(pedido.enviado_em)}`
                              : ''}
                          </span>
                        )}
                        {isAdmin && (
                          <div className="ml-auto">
                            <MenuAcoesRegistro
                              editar
                              excluir
                              onEditar={() => abrirEdicao(pedido)}
                              onExcluir={() => setParaExcluir(pedido)}
                            />
                          </div>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="p-4 space-y-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 break-words">
                          {resumo(pedido) || 'Pedido sem exames'}
                        </p>
                        {pedido.hipotese?.trim() && (
                          <p className="text-xs text-slate-500 mt-1 break-words">
                            Hipótese: {pedido.hipotese.trim()}
                          </p>
                        )}
                        {pedido.resultado_em && (
                          <button
                            type="button"
                            className="text-[11px] text-marca-vermelho hover:underline mt-1"
                            onClick={() => abrirResultado(pedido)}
                          >
                            Ver resultado anexado em {formatDateBr(pedido.resultado_em)}
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-xs h-8"
                          disabled={baixando === pedido.id}
                          onClick={() => baixarPdf(pedido)}
                        >
                          {baixando === pedido.id ? (
                            <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                          ) : (
                            <Download className="w-3.5 h-3.5 mr-1" />
                          )}
                          PDF
                        </Button>
                        {podeAgir && (
                          <>
                            <Button
                              size="sm"
                              className="bg-green-600 hover:bg-green-700 text-white text-xs h-8"
                              disabled={enviando === pedido.id}
                              onClick={() => enviarWhatsApp(pedido)}
                            >
                              {enviando === pedido.id ? (
                                <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                              ) : (
                                <MessageCircle className="w-3.5 h-3.5 mr-1" />
                              )}
                              WhatsApp
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-xs h-8"
                              disabled={enviando === pedido.id}
                              onClick={() => copiarLink(pedido)}
                            >
                              <Link2 className="w-3.5 h-3.5 mr-1" />
                              Copiar link
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              className="text-xs h-8"
                              disabled={anexando === pedido.id}
                              onClick={() => escolherAnexo(pedido)}
                            >
                              {anexando === pedido.id ? (
                                <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" />
                              ) : (
                                <Upload className="w-3.5 h-3.5 mr-1" />
                              )}
                              Anexar resultado
                            </Button>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )
              })}
            </div>
          </>
        )}

        {/* ===== Diálogo de novo pedido (dentista) ===== */}
        <PedidoExameDialog
          open={dialogoNovo}
          pacienteId={pacienteId}
          pacienteNome={pacienteNome}
          paciente={paciente}
          autorId={autorId}
          config={config}
          pedidoEditando={pedidoEditando}
          onOpenChange={(o) => {
            setDialogoNovo(o)
            if (!o) {
              editandoRef.current = null
              setPedidoEditando(null)
            }
          }}
          onError={onError}
          onCriado={async (pedido) => {
            await carregar()
            onSaved?.()
            // Diálogo de envio só na CRIAÇÃO: na edição o PDF atual é mantido
            if (!editandoRef.current) setEnviarAgora(pedido)
            editandoRef.current = null
          }}
        />

        {/* ===== Confirmação de exclusão do pedido (exclusão lógica) ===== */}
        <DialogConfirmarExclusao
          open={Boolean(paraExcluir)}
          nomeRegistro={
            paraExcluir ? `pedido de exame de ${formatDateBr(paraExcluir.created)}` : undefined
          }
          rotuloAcao="Excluir"
          descricaoRastro="O pedido fica guardado com rastro de quem excluiu e quando, e some da lista do prontuário."
          carregando={excluindo}
          onConfirmar={confirmarExclusao}
          onCancelar={() => setParaExcluir(null)}
        />

        {/* ===== Diálogo de envio, logo após criar (só na criação) ===== */}
        <Dialog open={Boolean(enviarAgora)} onOpenChange={(o) => !o && setEnviarAgora(null)}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
                <CheckCircle2 className="w-5 h-5 text-green-600" />
                Pedido de exame registrado
              </DialogTitle>
              <DialogDescription className="text-xs">
                O PDF de {pacienteNome} está guardado no prontuário. Como o paciente recebe?
              </DialogDescription>
            </DialogHeader>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2">
              <Button
                type="button"
                className="bg-green-600 hover:bg-green-700 text-white text-xs h-10"
                onClick={() => {
                  const p = enviarAgora
                  setEnviarAgora(null)
                  if (p) enviarWhatsApp(p)
                }}
              >
                <MessageCircle className="w-4 h-4 mr-1.5" />
                Enviar no WhatsApp
              </Button>
              <Button
                type="button"
                variant="outline"
                className="text-xs h-10"
                onClick={() => {
                  const p = enviarAgora
                  setEnviarAgora(null)
                  if (p) copiarLink(p)
                }}
              >
                <Link2 className="w-4 h-4 mr-1.5" />
                Copiar link
              </Button>
              <Button
                type="button"
                variant="outline"
                className="text-xs h-10 sm:col-span-2"
                onClick={() => {
                  const p = enviarAgora
                  setEnviarAgora(null)
                  if (p) baixarPdf(p)
                }}
              >
                <Download className="w-4 h-4 mr-1.5" />
                Baixar o PDF
              </Button>
            </div>

            <p className="text-[11px] text-slate-500">
              O link vale 90 dias. Enviar de novo renova o prazo e mantém o mesmo endereço — o
              paciente pode abrir o que recebeu antes.
            </p>
            <div className="flex justify-end pt-1">
              <Button variant="ghost" className="text-xs" onClick={() => setEnviarAgora(null)}>
                Agora não
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    )
  },
)

export default ExamesTab
