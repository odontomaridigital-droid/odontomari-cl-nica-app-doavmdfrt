import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  FileDown,
  FileText,
  HelpCircle,
  ShieldCheck,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useToast } from '@/hooks/use-toast'
import { MODULOS_AUDITORIA } from '@/lib/auditoria/modulos'
import { baixarDocx, gerarDocx } from '@/lib/auditoria/docx'
import { VERSAO_APP } from '@/lib/versao'
import {
  LIMITE_VERSOES,
  PROXIMA_REVISAO_COMPLETA,
  VALIDADE_DESDE,
  resumoValidade,
  validadeDosModulos,
  type EstadoValidade,
} from '@/lib/auditoria/revisao'

/**
 * Auditoria funcional do sistema — documentos por módulo.
 *
 * Documento vivo com VALIDADE: cada módulo mostra em que versão do app foi
 * revisado pela última vez, e a tela compara isso com a versão real (lida do
 * package.json, a mesma do rodapé). Antes o documento só dizia "atualizado",
 * sem prova: medido em 09/12/2026, o Word saía com "versão 0.0.202" enquanto o
 * app estava na 0.0.289.
 *
 * Módulo sem registro de revisão aparece como "sem registro" — não inventamos
 * data para o painel ficar bonito.
 */
const ESTILO_ESTADO: Record<EstadoValidade, { rotulo: string; classe: string }> = {
  em_dia: {
    rotulo: 'Em dia',
    classe: 'bg-emerald-50 text-emerald-800 border-emerald-300',
  },
  a_verificar: {
    rotulo: 'A verificar',
    classe: 'bg-amber-50 text-amber-900 border-amber-300',
  },
  sem_registro: {
    rotulo: 'Sem registro',
    classe: 'bg-slate-100 text-slate-700 border-slate-300',
  },
}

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

  const validade = validadeDosModulos()
  const resumo = resumoValidade()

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

      {/* Painel de validade — o que diz se o documento pode ser entregue a um auditor */}
      <Card className="border-slate-300">
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-marca-vermelho shrink-0" />
            Validade desta auditoria
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="rounded-lg border bg-slate-50 p-3">
              <div className="text-[11px] uppercase tracking-wide text-slate-500">
                Versão do app
              </div>
              <div className="text-lg font-bold text-slate-800">{resumo.versaoAtual}</div>
            </div>
            <div className="rounded-lg border bg-emerald-50 p-3">
              <div className="text-[11px] uppercase tracking-wide text-emerald-700">Em dia</div>
              <div className="text-lg font-bold text-emerald-800">
                {resumo.emDia}
                <span className="text-xs font-normal text-emerald-700"> de {resumo.total}</span>
              </div>
            </div>
            <div className="rounded-lg border bg-amber-50 p-3">
              <div className="text-[11px] uppercase tracking-wide text-amber-700">A verificar</div>
              <div className="text-lg font-bold text-amber-900">{resumo.aVerificar}</div>
            </div>
            <div className="rounded-lg border bg-slate-100 p-3">
              <div className="text-[11px] uppercase tracking-wide text-slate-600">Sem registro</div>
              <div className="text-lg font-bold text-slate-700">{resumo.semRegistro}</div>
            </div>
          </div>

          <div className="space-y-1.5 text-slate-600">
            <p>
              <strong>Como ler:</strong> "Em dia" = o módulo foi revisado nas últimas{' '}
              {LIMITE_VERSOES} versões publicadas. "A verificar" = passou desse limite e precisa de
              releitura. "Sem registro" = ninguém anotou em que versão este módulo foi revisado por
              último — trate como não conferido.
            </p>
            <p className="flex items-start gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                Módulo mais desatualizado:{' '}
                {resumo.maisAtrasado ? (
                  <>
                    <strong>{resumo.maisAtrasado.titulo}</strong> — revisado na{' '}
                    {resumo.maisAtrasado.revisadoEm} ({resumo.maisAtrasado.versoesAtras} versões
                    atrás). É o primeiro a abrir.
                  </>
                ) : (
                  'nenhum módulo tem revisão registrada ainda.'
                )}
              </span>
            </p>
            <p className="flex items-start gap-1.5">
              <HelpCircle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              <span>
                Esta medição de validade vale desde a versão <strong>{VALIDADE_DESDE}</strong>.
                Revisão completa recomendada até{' '}
                <strong>
                  {new Date(`${PROXIMA_REVISAO_COMPLETA}T00:00:00`).toLocaleDateString('pt-BR')}
                </strong>{' '}
                (
                {resumo.diasParaProximaRevisao >= 0
                  ? `${resumo.diasParaProximaRevisao} dias`
                  : `venceu há ${Math.abs(resumo.diasParaProximaRevisao)} dias`}
                ).
              </span>
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {MODULOS_AUDITORIA.map((m) => {
          const v = validade.find((x) => x.id === m.id)
          const estilo = ESTILO_ESTADO[v?.estado ?? 'sem_registro']
          return (
            <Card key={m.id} className="flex flex-col">
              <CardHeader className="pb-2">
                <CardTitle className="text-base flex items-start gap-2">
                  <FileText className="w-5 h-5 text-marca-vermelho shrink-0 mt-0.5" />
                  <span className="flex-1">{m.doc.titulo}</span>
                </CardTitle>
                <div className="flex flex-wrap items-center gap-2 pl-7">
                  <span
                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${estilo.classe}`}
                  >
                    {estilo.rotulo}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {v?.revisadoEm
                      ? `revisado na v${v.revisadoEm} · ${v.versoesAtras} versões atrás`
                      : 'sem registro de revisão'}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col gap-3">
                <p className="text-sm text-slate-600">
                  {m.doc.secoes.length} seções de descrição funcional — como a tela funciona, o que
                  cada perfil pode fazer e as regras aplicadas.
                </p>
                {v?.nota && <p className="text-[11px] text-slate-500 italic">{v.nota}</p>}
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
          )
        })}
      </div>
    </div>
  )
}
