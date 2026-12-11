import React, { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { FileText, Printer, Send, Eye, Download, PenLine, Loader2 } from 'lucide-react'
import { MenuAcoesRegistro } from '@/components/prontuario/MenuAcoesRegistro'
import { DialogConfirmarExclusao } from '@/components/prontuario/DialogConfirmarExclusao'
import { DocumentoEmitido, DocumentoModelo } from '@/types'
import { formatDateBr, createWhatsAppUrl } from '@/lib/formatters'
import { gerarPdfDocumento, renderizarModelo } from '@/lib/documentoPdf'
import { CampoComIA } from '@/components/voz/CampoComIA'
import { documentosEmitidosService, documentosModelosService } from '@/services/clinica'
import { useAuth } from '@/contexts/AuthContext'
import { DialogAssinatura } from '@/components/assinatura/DialogAssinatura'
import { AssinaturaView } from '@/components/assinatura/AssinaturaView'
import { montarAssinatura, salvarAssinatura } from '@/services/assinaturas'
import { useToast } from '@/hooks/use-toast'

interface DocumentosTabProps {
  documentos: DocumentoEmitido[]
  isAdmin: boolean
  pacienteId: string
  pacienteNome: string
  pacienteTelefone: string
  autorId?: string
  onSaved: () => void
  onError: (title: string, message: string) => void
}

const CATEGORIAS: Record<string, string> = {
  pos_cirurgico: 'Pós-cirúrgico',
  pos_operatorio: 'Pós-operatório',
  orientacao: 'Orientação',
  atestado: 'Atestado',
  declaracao: 'Declaração',
  termo: 'Termo',
  outro: 'Outro',
}

/** O que a ficha do paciente aciona na aba: a ação "novo" mora na barra fixa,
   ao lado do label — um único botão por seção (pedido da usuária). */
export interface DocumentosTabHandle {
  abrirNovo: () => void
}

/**
 * Aba "Documentos" da ficha do paciente: emite a partir de um modelo, imprime,
 * baixa em PDF e envia o texto pelo WhatsApp.
 */
export const DocumentosTab = React.forwardRef<DocumentosTabHandle, DocumentosTabProps>(
  (
    { documentos, isAdmin, pacienteId, pacienteNome, pacienteTelefone, autorId, onSaved, onError },
    ref,
  ) => {
    const { user } = useAuth()
    const [modelos, setModelos] = useState<DocumentoModelo[]>([])
    const [carregando, setCarregando] = useState<boolean>(true)
    const [dialogAberto, setDialogAberto] = useState<boolean>(false)
    const [modeloId, setModeloId] = useState<string>('')
    const [procedimento, setProcedimento] = useState<string>('')
    const [titulo, setTitulo] = useState<string>('')
    const [categoria, setCategoria] = useState<string>('pos_cirurgico')
    const [corpo, setCorpo] = useState<string>('')
    const [data, setData] = useState<string>(new Date().toISOString().split('T')[0])
    const [salvando, setSalvando] = useState<boolean>(false)
    const [visualizando, setVisualizando] = useState<DocumentoEmitido | null>(null)
    // Editar/excluir documento (menu ⋮ — só admin; exclusão lógica, mig 0098)
    const [editando, setEditando] = useState<DocumentoEmitido | null>(null)
    const [paraExcluir, setParaExcluir] = useState<DocumentoEmitido | null>(null)
    const [excluindo, setExcluindo] = useState<boolean>(false)
    // Assinatura do paciente no termo/documento (Item 1)
    const [assinando, setAssinando] = useState<DocumentoEmitido | null>(null)
    const [assinaturaSalvando, setAssinaturaSalvando] = useState<boolean>(false)
    const { toast } = useToast()

    const [config, setConfig] = useState<any>(null)

    useEffect(() => {
      let vivo = true
      const carregar = async () => {
        setCarregando(true)
        try {
          const [lista, cfg] = await Promise.all([
            documentosModelosService.getAll(),
            import('@/services/clinica').then((m) => m.configuracoesService.getConfigs()),
          ])
          if (!vivo) return
          setModelos(lista)
          setConfig(cfg)
        } catch (err: any) {
          onError('Erro ao carregar modelos', err?.message || 'Tente novamente.')
        } finally {
          if (vivo) setCarregando(false)
        }
      }
      carregar()
      return () => {
        vivo = false
      }
    }, [])

    const modelosAgrupados = useMemo(() => {
      const grupos: Record<string, DocumentoModelo[]> = {}
      for (const m of modelos) {
        const k = m.categoria || 'outro'
        grupos[k] = [...(grupos[k] || []), m]
      }
      return grupos
    }, [modelos])

    const aplicarModelo = (id: string) => {
      const modelo = modelos.find((m) => m.id === id)
      if (!modelo) return
      setModeloId(id)
      setTitulo(modelo.titulo)
      setCategoria(modelo.categoria)
      setCorpo(
        renderizarModelo(modelo.corpo, {
          pacienteNome,
          data,
          procedimento,
          config,
        }),
      )
    }

    const abrirNovo = () => {
      if (!isAdmin) {
        onError(
          'Acesso Restrito',
          'Apenas o dentista / administrador pode emitir documentos. A recepção pode visualizar, imprimir e enviar.',
        )
        return
      }
      setModeloId('')
      setTitulo('')
      setCorpo('')
      setProcedimento('')
      setData(new Date().toISOString().split('T')[0])
      setEditando(null)
      setDialogAberto(true)
    }

    /** Editar: reabre o editor preenchido com o documento atual (sem modelo). */
    const abrirEdicao = (d: DocumentoEmitido) => {
      setEditando(d)
      setModeloId('')
      setTitulo(d.titulo)
      setCorpo(d.corpo)
      setProcedimento('')
      setData(d.data ? d.data.split('T')[0] : new Date().toISOString().split('T')[0])
      setCategoria(d.categoria || 'outro')
      setDialogAberto(true)
    }

    // A barra de ação da ficha (ao lado do label da aba) abre o MESMO diálogo
    // deste botão interno — inclusive a checagem de admin.
    React.useImperativeHandle(ref, () => ({ abrirNovo: () => abrirNovo() }))

    const salvar = async () => {
      if (!titulo.trim() || !corpo.trim()) {
        onError('Campos obrigatórios', 'Informe o título e o conteúdo do documento.')
        return
      }
      setSalvando(true)
      try {
        if (editando) {
          // Edição (menu ⋮): grava com rastro editada_em/editada_por (mig 0098).
          // Categoria/data/procedimento ficam como estavam — só título e corpo mudam.
          await documentosEmitidosService.editar(editando.id, {
            titulo: titulo.trim(),
            corpo: corpo.trim(),
          })
          toast({ title: 'Documento atualizado' })
        } else {
          await documentosEmitidosService.create({
            paciente: pacienteId,
            modelo: modeloId || undefined,
            titulo: titulo.trim(),
            categoria,
            corpo: corpo.trim(),
            autor: autorId,
            data,
          })
        }
        setDialogAberto(false)
        setEditando(null)
        onSaved()
      } catch (err: any) {
        onError(
          editando ? 'Erro ao salvar alterações' : 'Erro ao emitir documento',
          err?.message || 'Tente novamente.',
        )
      } finally {
        setSalvando(false)
      }
    }

    /** Excluir documento — exclusão lógica pelo service (rastro mig 0098). */
    const confirmarExclusao = async () => {
      if (!paraExcluir) return
      setExcluindo(true)
      try {
        await documentosEmitidosService.excluir(paraExcluir.id)
        toast({ title: 'Documento excluído' })
        setParaExcluir(null)
        onSaved()
      } catch (err: any) {
        onError('Erro ao excluir documento', err?.message || 'Tente novamente.')
      } finally {
        setExcluindo(false)
      }
    }

    const baixarPdf = async (d: DocumentoEmitido) => {
      try {
        await gerarPdfDocumento(
          { titulo: d.titulo, corpo: d.corpo, data: d.data },
          pacienteNome,
          config,
        )
      } catch (err: any) {
        onError('Erro ao gerar PDF', err?.message || 'Tente novamente.')
      }
    }

    const imprimir = async (d: DocumentoEmitido) => {
      // Gera o PDF e abre na mesma aba para impressão; o próprio gesto do usuário
      // autoriza a janela, então geramos em memória e abrimos um blob.
      try {
        const janela = window.open('', '_blank')
        await gerarPdfDocumento(
          { titulo: d.titulo, corpo: d.corpo, data: d.data },
          pacienteNome,
          config,
        )
        // O jsPDF dispara o download; para impressão direta o usuário abre o PDF.
        janela?.close()
      } catch (err: any) {
        onError('Erro ao imprimir', err?.message || 'Tente novamente.')
      }
    }

    const enviarWhatsApp = async (d: DocumentoEmitido) => {
      if (!pacienteTelefone) {
        onError('Sem telefone', 'Paciente não possui número de WhatsApp cadastrado.')
        return
      }
      const mensagem = `*${d.titulo}*\n\n${d.corpo}\n\n_${config?.nome_clinica || 'Clínica Odontomari'}_`
      window.open(createWhatsAppUrl(pacienteTelefone, mensagem), '_blank')
      try {
        await documentosEmitidosService.marcarEnviado(d.id, 'whatsapp_texto')
        onSaved()
      } catch {
        // o envio em si já aconteceu; falha ao registrar não deve travar
      }
    }

    return (
      <div className="space-y-4">
        {/* O ÚNICO botão "Novo documento" fica no cabeçalho da aba, ao lado do
          label (barra fixa) — aqui fica só a contagem, como texto. */}
        <p className="text-xs text-slate-500">
          Orientações, atestados e declarações prontos para imprimir, baixar em PDF ou enviar pelo
          WhatsApp.
        </p>
        <p className="text-xs text-slate-500">
          {documentos.length} documento{documentos.length === 1 ? '' : 's'} deste paciente
        </p>

        {documentos.length === 0 ? (
          <Card className="border-dashed border-2 border-slate-200 shadow-none text-center p-8 bg-white">
            <FileText className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h3 className="font-medium text-slate-700 text-sm">Nenhum documento emitido</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              {isAdmin
                ? 'Emita orientações pós-cirúrgicas, atestados e declarações a partir dos modelos da clínica.'
                : 'Nenhum documento emitido pelo dentista até o momento.'}
            </p>
            {isAdmin && ' Use o botão "Novo documento" no topo da ficha para emitir o primeiro.'}
          </Card>
        ) : (
          <div className="space-y-2.5">
            {documentos.map((d) => (
              <Card key={d.id} className="border-slate-200 shadow-sm bg-white">
                <CardHeader className="p-3 pb-1.5 border-b border-slate-100 flex flex-row items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <Badge className="bg-marca-vermelho-claro text-marca-vermelho-escuro hover:bg-marca-vermelho-claro text-[11px] shrink-0">
                      {formatDateBr(d.data)}
                    </Badge>
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {d.titulo}
                    </span>
                  </div>
                  <Badge
                    variant="outline"
                    className="text-[10px] border-slate-300 text-slate-500 shrink-0"
                  >
                    {CATEGORIAS[d.categoria] || d.categoria}
                  </Badge>
                  {isAdmin && (
                    <MenuAcoesRegistro
                      editar
                      excluir
                      onEditar={() => abrirEdicao(d)}
                      onExcluir={() => setParaExcluir(d)}
                    />
                  )}
                </CardHeader>
                <CardContent className="p-3">
                  <p className="text-[11px] text-slate-500 line-clamp-2 mb-2.5 whitespace-pre-line">
                    {d.corpo.slice(0, 180)}
                    {d.corpo.length > 180 ? '…' : ''}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 text-[11px]"
                      onClick={() => setVisualizando(d)}
                    >
                      <Eye className="w-3.5 h-3.5 mr-1" />
                      Ver
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 text-[11px]"
                      onClick={() => baixarPdf(d)}
                    >
                      <Download className="w-3.5 h-3.5 mr-1" />
                      PDF
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-8 text-[11px]"
                      onClick={() => imprimir(d)}
                    >
                      <Printer className="w-3.5 h-3.5 mr-1" />
                      Imprimir
                    </Button>
                    <Button
                      size="sm"
                      className="h-8 text-[11px] bg-emerald-600 hover:bg-emerald-700 text-white"
                      onClick={() => enviarWhatsApp(d)}
                    >
                      <Send className="w-3.5 h-3.5 mr-1" />
                      WhatsApp
                    </Button>
                    {d.enviado_em && (
                      <span className="text-[10px] text-emerald-700 ml-1">
                        Enviado {formatDateBr(d.enviado_em)}
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Dialog de emissão */}
        <Dialog
          open={dialogAberto}
          onOpenChange={(o) => {
            setDialogAberto(o)
            if (!o) setEditando(null)
          }}
        >
          <DialogContent className="sm:max-w-2xl max-h-[88vh] flex flex-col p-0 gap-0">
            <DialogHeader className="p-4 pb-3 border-b border-slate-100">
              <DialogTitle className="flex items-center gap-2 text-base">
                <FileText className="w-5 h-5 text-marca-vermelho" />
                {editando ? 'Editar documento' : 'Emitir documento'}
              </DialogTitle>
              <DialogDescription className="text-xs">
                {editando
                  ? `Paciente: ${pacienteNome}. Ajuste o título e o conteúdo; a alteração fica com rastro de quem editou.`
                  : `Paciente: ${pacienteNome}. Escolha um modelo e ajuste o texto antes de salvar.`}
              </DialogDescription>
            </DialogHeader>

            <div className="flex-1 overflow-y-auto px-4 py-3 min-h-0 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Modelo</Label>
                  <Select
                    value={modeloId}
                    onValueChange={aplicarModelo}
                    disabled={Boolean(editando)}
                  >
                    <SelectTrigger className="mt-1 text-xs h-9" disabled={Boolean(editando)}>
                      <SelectValue
                        placeholder={carregando ? 'Carregando...' : 'Escolha um modelo'}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(modelosAgrupados).map(([cat, lista]) => (
                        <React.Fragment key={cat}>
                          <div className="px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                            {CATEGORIAS[cat] || cat}
                          </div>
                          {lista.map((m) => (
                            <SelectItem key={m.id} value={m.id} className="text-xs">
                              {m.titulo}
                            </SelectItem>
                          ))}
                        </React.Fragment>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="doc-data" className="text-xs">
                    Data
                  </Label>
                  <Input
                    id="doc-data"
                    type="date"
                    value={data}
                    onChange={(e) => setData(e.target.value)}
                    disabled={Boolean(editando)}
                    className="mt-1 text-xs sm:text-sm h-9"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="doc-titulo" className="text-xs">
                    Título *
                  </Label>
                  <Input
                    id="doc-titulo"
                    value={titulo}
                    onChange={(e) => setTitulo(e.target.value)}
                    placeholder="Ex.: Cuidados pós-extração"
                    className="mt-1 text-xs sm:text-sm h-9"
                  />
                </div>
                <div>
                  <Label className="text-xs">Categoria</Label>
                  <Select
                    value={categoria}
                    onValueChange={setCategoria}
                    disabled={Boolean(editando)}
                  >
                    <SelectTrigger className="mt-1 text-xs h-9" disabled={Boolean(editando)}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(CATEGORIAS).map(([k, v]) => (
                        <SelectItem key={k} value={k} className="text-xs">
                          {v}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="doc-proc" className="text-xs">
                  Procedimento{' '}
                  <span className="text-slate-400 font-normal">(usado no atestado)</span>
                </Label>
                <Input
                  id="doc-proc"
                  value={procedimento}
                  onChange={(e) => setProcedimento(e.target.value)}
                  disabled={Boolean(editando)}
                  placeholder="Ex.: exodontia do dente 38"
                  className="mt-1 text-xs sm:text-sm h-9"
                />
              </div>

              <div>
                <CampoComIA
                  label="Conteúdo"
                  obrigatorio
                  contexto="corpo de um documento odontológico formal (atestado, declaração ou orientação por escrito). Mantenha a linguagem formal e jurídica, não resuma e não invente dados clínicos"
                  rows={12}
                  value={corpo}
                  onChange={setCorpo}
                  onErro={(title, description) => onError(title, description)}
                  className="text-xs sm:text-sm font-sans"
                  placeholder="Escolha um modelo acima ou escreva o documento do zero."
                />
              </div>
            </div>

            <DialogFooter className="p-3 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDialogAberto(false)}
                disabled={salvando}
                className="text-xs"
              >
                Cancelar
              </Button>
              <Button
                size="sm"
                onClick={salvar}
                disabled={salvando}
                className="bg-marca-vermelho hover:bg-marca-vermelho-escuro text-white text-xs"
              >
                {salvando ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                    Salvando...
                  </>
                ) : editando ? (
                  'Salvar alterações'
                ) : (
                  'Emitir e salvar'
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ===== Confirmação de exclusão (exclusão lógica) ===== */}
        <DialogConfirmarExclusao
          open={Boolean(paraExcluir)}
          nomeRegistro={paraExcluir?.titulo}
          rotuloAcao="Excluir"
          descricaoRastro="O documento fica guardado com rastro de quem excluiu e quando, e some da lista do prontuário."
          carregando={excluindo}
          onConfirmar={confirmarExclusao}
          onCancelar={() => setParaExcluir(null)}
        />

        {/* Visualização */}
        <Dialog open={Boolean(visualizando)} onOpenChange={(o) => !o && setVisualizando(null)}>
          <DialogContent className="sm:max-w-2xl max-h-[85vh] flex flex-col p-0 gap-0">
            <DialogHeader className="p-4 pb-3 border-b border-slate-100">
              <DialogTitle className="text-base">{visualizando?.titulo}</DialogTitle>
              <DialogDescription className="text-xs">
                {pacienteNome} • {formatDateBr(visualizando?.data || '')}
              </DialogDescription>
            </DialogHeader>
            <div className="flex-1 overflow-y-auto px-5 py-4 min-h-0">
              <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                {visualizando?.corpo}
              </p>
              {/* Assinatura gravada no documento (termo/atestado/declaração) */}
              <AssinaturaView
                imagem={visualizando?.assinatura_imagem}
                data={visualizando?.assinatura_data}
                nomePaciente={visualizando?.assinatura_paciente}
                nomeRegistradoPor={visualizando?.expand?.assinatura_por?.name}
              />
            </div>
            <DialogFooter className="p-3 border-t border-slate-100 flex-wrap">
              {visualizando && !visualizando.assinatura_imagem && (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                  onClick={() => setAssinando(visualizando)}
                >
                  <PenLine className="w-3.5 h-3.5 mr-1" />
                  Assinatura do paciente
                </Button>
              )}
              {visualizando && (
                <Button
                  variant="outline"
                  size="sm"
                  className="text-xs"
                  onClick={() => baixarPdf(visualizando)}
                >
                  <Download className="w-3.5 h-3.5 mr-1" />
                  Baixar PDF
                </Button>
              )}
              {visualizando && (
                <Button
                  size="sm"
                  className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
                  onClick={() => enviarWhatsApp(visualizando)}
                >
                  <Send className="w-3.5 h-3.5 mr-1" />
                  Enviar por WhatsApp
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Assinatura em tela para o termo/documento já salvo */}
        <DialogAssinatura
          open={Boolean(assinando)}
          onOpenChange={(o) => {
            if (!o) setAssinando(null)
          }}
          tituloDocumento={assinando?.titulo || 'Documento'}
          pacienteNome={pacienteNome}
          salvando={assinaturaSalvando}
          onConfirmar={async (imagem) => {
            if (!assinando) return
            setAssinaturaSalvando(true)
            try {
              await salvarAssinatura(
                'documentos_emitidos',
                assinando.id,
                montarAssinatura(imagem, pacienteNome, user?.id),
                `Assinatura do paciente capturada no documento "${assinando.titulo}" (${pacienteNome})`,
              )
              toast({ title: 'Assinatura registrada no documento' })
              onSaved()
              setAssinando(null)
              setVisualizando((atual) =>
                atual && atual.id === assinando.id
                  ? {
                      ...atual,
                      ...montarAssinatura(imagem, pacienteNome, user?.id),
                    }
                  : atual,
              )
            } catch (err: any) {
              onError('Erro ao salvar assinatura', err?.message || 'Tente novamente.')
            } finally {
              setAssinaturaSalvando(false)
            }
          }}
        />
      </div>
    )
  },
)

DocumentosTab.displayName = 'DocumentosTab'
