import React, { forwardRef, useImperativeHandle } from 'react'
import { useState, useEffect, useRef, useCallback } from 'react'
import { AnexoPaciente } from '@/types'
import { anexosService } from '@/services/clinica'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { DialogConfirmarExclusao } from '@/components/prontuario/DialogConfirmarExclusao'
import { formatDateBr } from '@/lib/formatters'
import { hojeIso } from '@/lib/datas'
import { cn } from '@/lib/utils'
import { Upload, FileText, Trash2, X, Loader2 } from 'lucide-react'

export interface AnexosTabHandle {
  abrirNovo: () => void
}

interface AnexosTabProps {
  pacienteId: string
}

/**
 * AnexosTab — RX/fotos (JPG/PNG) e PDFs do prontuário.
 * Upload só para admin; recepção vê a grade e abre em tela cheia, sem botões de edição.
 * Mesmo padrão de upload da foto do paciente (PocketBase files + pb.files.getURL).
 *
 * A ação "Anexar arquivo" mora na barra fixa, ao lado do label da aba — um único
 * botão por seção (pedido da usuária); a aba expõe abrirNovo por ref.
 */
export const AnexosTab = forwardRef<AnexosTabHandle, AnexosTabProps>(({ pacienteId }, ref) => {
  const { isAdmin } = useAuth()
  const { toast } = useToast()
  const [itens, setItens] = useState<AnexoPaciente[]>([])
  const [carregando, setCarregando] = useState(true)
  const [dialogoAberto, setDialogoAberto] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [visualizado, setVisualizado] = useState<AnexoPaciente | null>(null)
  /** Anexo aguardando confirmação de exclusão (exclusão lógica, mig 0098). */
  const [paraExcluir, setParaExcluir] = useState<AnexoPaciente | null>(null)
  const [excluindo, setExcluindo] = useState(false)
  /** URL protegida de cada anexo, com token — preenchida assim que carrega. */
  const [urls, setUrls] = useState<Record<string, string>>({})
  const inputArquivo = useRef<HTMLInputElement>(null)

  const [titulo, setTitulo] = useState('')
  const [data, setData] = useState(hojeIso())
  const [observacao, setObservacao] = useState('')
  const [arquivo, setArquivo] = useState<File | null>(null)

  const carregar = useCallback(async () => {
    setCarregando(true)
    try {
      const lista = await anexosService.listar(pacienteId)
      setItens(lista)
    } catch {
      toast({ title: 'Não foi possível carregar os anexos', variant: 'destructive' })
    } finally {
      setCarregando(false)
    }
  }, [pacienteId, toast])

  useEffect(() => {
    carregar()
  }, [carregar])

  const resetForm = () => {
    setTitulo('')
    setData(hojeIso())
    setObservacao('')
    setArquivo(null)
    if (inputArquivo.current) inputArquivo.current.value = ''
  }

  const abrirNovo = () => {
    if (!isAdmin) return
    setDialogoAberto(true)
  }

  useImperativeHandle(ref, () => ({ abrirNovo }), [abrirNovo])

  const escolherArquivo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    const ok = /^image\/(jpe?g|png)$/i.test(f.type) || f.type === 'application/pdf'
    if (!ok) {
      toast({
        title: 'Arquivo não suportado',
        description: 'Use JPG, PNG ou PDF.',
        variant: 'destructive',
      })
      return
    }
    setArquivo(f)
    if (!titulo) setTitulo(f.name.replace(/\.[^.]+$/, ''))
  }

  const enviar = async () => {
    if (!arquivo) {
      toast({ title: 'Escolha um arquivo (JPG, PNG ou PDF)', variant: 'destructive' })
      return
    }
    if (arquivo.size > 10 * 1024 * 1024) {
      toast({ title: 'Arquivo maior que 10 MB', variant: 'destructive' })
      return
    }
    setEnviando(true)
    try {
      await anexosService.criar({ paciente: pacienteId, titulo, data, observacao }, arquivo)
      toast({ title: 'Anexo salvo' })
      resetForm()
      setDialogoAberto(false)
      await carregar()
    } catch {
      toast({ title: 'Não foi possível salvar o anexo', variant: 'destructive' })
    } finally {
      setEnviando(false)
    }
  }

  const excluir = async (item: AnexoPaciente) => {
    setParaExcluir(item)
  }

  /** Exclusão confirmada: lógica pelo service, com rastro de quem/quando (mig 0098). */
  const confirmarExclusao = async () => {
    if (!paraExcluir) return
    setExcluindo(true)
    try {
      await anexosService.excluir(paraExcluir.id, paraExcluir.titulo)
      setVisualizado(null)
      setParaExcluir(null)
      await carregar()
      toast({ title: 'Anexo excluído (registro mantido com rastro)' })
    } catch {
      toast({ title: 'Não foi possível excluir o anexo', variant: 'destructive' })
    } finally {
      setExcluindo(false)
    }
  }

  const urlDe = (item: AnexoPaciente) => urls[item.id] || ''
  const ehPdf = (item: AnexoPaciente) => item.arquivo?.endsWith('.pdf') === true

  // Arquivos são PROTEGIDOS (migração 0058): cada URL é montada com o token
  // da sessão, buscado no servidor. Vazio = ainda carregando.
  useEffect(() => {
    let ativo = true
    setUrls({})
    Promise.all(
      itens.map(async (item) => [item.id, await anexosService.urlArquivo(item)] as const),
    ).then((pares) => {
      if (ativo) setUrls(Object.fromEntries(pares))
    })
    return () => {
      ativo = false
    }
  }, [itens])

  return (
    <div className="space-y-3">
      {carregando ? (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="aspect-square rounded-lg" />
          ))}
        </div>
      ) : itens.length === 0 ? (
        <p className="text-sm text-muted-foreground py-6 text-center">
          Nenhum anexo neste prontuário.
          {isAdmin &&
            ' Use o botão "Anexar arquivo" no topo da ficha para adicionar RX, fotos ou PDFs.'}
        </p>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
          {itens.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setVisualizado(item)}
              className={cn(
                'group relative aspect-square rounded-lg overflow-hidden border bg-slate-50',
                'focus-visible:outline-2 focus-visible:outline-marca-vermelho',
                'hover:border-marca-vermelho/50 transition-colors',
              )}
              aria-label={`Abrir anexo ${item.titulo}${item.data ? `, de ${formatDateBr(item.data)}` : ''}`}
            >
              {ehPdf(item) ? (
                <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-slate-500">
                  <FileText className="h-7 w-7" />
                  <span className="text-[10px] font-medium">PDF</span>
                </span>
              ) : urlDe(item) ? (
                <img
                  src={urlDe(item)}
                  alt={item.titulo || 'Anexo do prontuário'}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              ) : (
                <span
                  className="absolute inset-0 flex items-center justify-center"
                  aria-label={`Carregando anexo ${item.titulo}`}
                >
                  <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
                </span>
              )}
              <span className="absolute inset-x-0 bottom-0 bg-black/55 text-white text-[9.5px] leading-tight px-1 py-0.5 truncate">
                {item.titulo}
                {item.data ? ` • ${formatDateBr(item.data)}` : ''}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* ============ Diálogo de upload (admin) ============ */}
      <Dialog
        open={dialogoAberto}
        onOpenChange={(v) => {
          setDialogoAberto(v)
          if (!v) resetForm()
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Anexar ao prontuário</DialogTitle>
            <DialogDescription>
              JPG, PNG ou PDF até 10 MB. No celular, a câmera é oferecida para fotos.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="anexo-arquivo">Arquivo *</Label>
              <Input
                id="anexo-arquivo"
                ref={inputArquivo}
                type="file"
                accept="image/jpeg,image/png,application/pdf"
                onChange={escolherArquivo}
                className="file:mr-2 file:text-xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="anexo-titulo">Título</Label>
              <Input
                id="anexo-titulo"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ex.: Panorâmica inicial"
                maxLength={120}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="anexo-data">Data do exame/foto</Label>
              <Input
                id="anexo-data"
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="anexo-obs">Observação</Label>
              <Textarea
                id="anexo-obs"
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                placeholder="Opcional"
                rows={2}
                maxLength={500}
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setDialogoAberto(false)
                  resetForm()
                }}
                disabled={enviando}
              >
                Cancelar
              </Button>
              <Button size="sm" onClick={enviar} disabled={enviando || !arquivo}>
                {enviando ? (
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4 mr-1.5" />
                )}
                Salvar anexo
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* ============ Visualização em tela cheia ============ */}
      <Dialog open={!!visualizado} onOpenChange={(v) => !v && setVisualizado(null)}>
        <DialogContent className="max-w-4xl p-3 sm:p-4">
          {visualizado && (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{visualizado.titulo || 'Anexo'}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {visualizado.data ? formatDateBr(visualizado.data) : 'Sem data'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {isAdmin && (
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      aria-label={`Excluir anexo ${visualizado.titulo}`}
                      onClick={() => excluir(visualizado)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    aria-label="Fechar visualização"
                    onClick={() => setVisualizado(null)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {visualizado.observacao && (
                <p className="text-xs text-muted-foreground whitespace-pre-wrap break-words">
                  {visualizado.observacao}
                </p>
              )}

              <div className="rounded-lg overflow-hidden bg-slate-900 flex items-center justify-center min-h-[46vh] max-h-[70vh]">
                {urlDe(visualizado) === '' ? (
                  <span className="flex items-center text-white/70 text-sm">
                    <Loader2 className="h-5 w-5 animate-spin mr-2" />
                    Carregando...
                  </span>
                ) : ehPdf(visualizado) ? (
                  <object
                    data={urlDe(visualizado)}
                    type="application/pdf"
                    className="w-full h-[66vh]"
                    aria-label={`Visualizar PDF ${visualizado.titulo}`}
                  >
                    <div className="p-6 text-center text-sm text-white/80">
                      Não foi possível exibir o PDF aqui.{' '}
                      <a
                        href={urlDe(visualizado)}
                        target="_blank"
                        rel="noreferrer"
                        className="underline font-medium"
                      >
                        Abrir em nova aba
                      </a>
                    </div>
                  </object>
                ) : urlDe(visualizado) ? (
                  <img
                    src={urlDe(visualizado)}
                    alt={`Imagem ampliada: ${visualizado.titulo || 'anexo do prontuário'}`}
                    className="max-h-[70vh] w-auto max-w-full object-contain"
                  />
                ) : (
                  <span className="flex items-center text-white/70 text-sm">
                    <Loader2 className="h-5 w-5 animate-spin mr-2" />
                    Carregando imagem...
                  </span>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ============ Confirmação de exclusão (exclusão lógica) ============ */}
      <DialogConfirmarExclusao
        open={Boolean(paraExcluir)}
        nomeRegistro={paraExcluir?.titulo || undefined}
        rotuloAcao="Excluir"
        descricaoRastro="O anexo fica guardado com rastro de quem excluiu e quando, e some da grade do prontuário."
        carregando={excluindo}
        onConfirmar={confirmarExclusao}
        onCancelar={() => setParaExcluir(null)}
      />
    </div>
  )
})
