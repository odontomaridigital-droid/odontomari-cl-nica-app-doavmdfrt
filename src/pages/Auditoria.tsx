import { useEffect, useState } from 'react'
import { FileDown, FileText, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from '@/hooks/use-toast'
import { MODULOS_AUDITORIA } from '@/lib/auditoria/modulos'
import { baixarDocx, gerarDocx } from '@/lib/auditoria/docx'
import { VERSAO_APP } from '@/lib/versao'

/**
 * Auditoria funcional do sistema — documentos por módulo.
 * A auditoria é um documento vivo: a cada entrega nova do app, o módulo
 * correspondente é atualizado aqui e a clínica baixa novamente.
 */
export const AuditoriaPage: React.FC = () => {
  const { toast } = useToast()
  const [gerando, setGerando] = useState<string | null>(null)

  useEffect(() => {
    document.title = 'Auditoria do Sistema — Odontomari'
    return () => {
      document.title = 'Odontomari — Clínica Odontológica em Americana/SP'
    }
  }, [])

  const baixar = (id: string, nomeArquivo: string) => {
    const modulo = MODULOS_AUDITORIA.find((m) => m.id === id)
    if (!modulo) return
    setGerando(id)
    try {
      const blob = gerarDocx(modulo.doc)
      baixarDocx(blob, nomeArquivo)
      toast({
        title: 'Documento gerado',
        description: `${modulo.doc.titulo} — o download começou.`,
      })
    } catch (e) {
      toast({
        title: 'Erro ao gerar o documento',
        description: e instanceof Error ? e.message : 'Tente novamente',
        variant: 'destructive',
      })
    } finally {
      setGerando(null)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-marca-vermelho" />
          Auditoria do Sistema
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Documentos funcionais do sistema, um por módulo, em formato Word. Baixe, complemente com
          suas observações e guarde como registro. Documento vivo: cada entrega nova do sistema
          atualiza o módulo correspondente aqui. (Versão do sistema: {VERSAO_APP})
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {MODULOS_AUDITORIA.map((m) => (
          <Card key={m.id} className="flex flex-col">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-start gap-2">
                <FileText className="w-5 h-5 text-marca-vermelho shrink-0 mt-0.5" />
                {m.doc.titulo}
              </CardTitle>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col gap-3">
              <p className="text-sm text-slate-600">
                {m.doc.secoes.length} seções de descrição funcional — como a tela funciona, o que
                cada perfil pode fazer e as regras aplicadas.
              </p>
              <div className="mt-auto">
                <Button
                  onClick={() => baixar(m.id, m.nomeArquivo)}
                  disabled={gerando === m.id}
                  className="bg-marca-vermelho hover:bg-marca-vermelho/90 text-white"
                >
                  <FileDown className="w-4 h-4 mr-2" />
                  {gerando === m.id ? 'Gerando...' : 'Baixar documento Word'}
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
