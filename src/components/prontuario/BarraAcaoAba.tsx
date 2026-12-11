import React, { useEffect, useRef, useState } from 'react'
import { Plus, FileText, Upload, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * BarraAcaoAba — a barra da ficha do paciente que NÃO sai da tela.
 *
 * PADRÃO (12/12/2026): um único botão vermelho por aba, aqui; o conteúdo da
 * aba não repete o botão — só contagem/texto.
 *
 * O PROBLEMA (medido em 11/12/2026, item 6 do pedido)
 * ---------------------------------------------------
 * A ficha tem 10 abas e cada aba é uma lista que cresce. Na aba
 * Planejamentos, com 5 planejamentos, o botão "Novo Planejamento" ficava a
 * 5.465 px do topo: quem rolava até o fim da lista não achava mais como criar
 * outro sem voltar tudo.
 *
 * POR QUE NÃO É `position: sticky`
 * --------------------------------
 * Medido no preview em 11/12/2026: `sticky` só funciona dentro do contêiner
 * que ROLA. No celular quem rola é a janela; no desktop é o `<main>`
 * (`md:overflow-y-auto`). Com `sticky`, a barra sumia na rolagem do desktop
 * (topo ia para −327 px e −1004 px). Trocar o Layout mexeria na rolagem da
 * agenda, que tem regra própria.
 *
 * Então a barra se mede sozinha: um reserva de altura fixa (h-11) mantém o
 * espaço no fluxo, e a barra visível vira `position: fixed` quando o topo
 * dela passa do topo da tela. O `left`/`width` vêm do espaço reservado, então
 * ela fica alinhada com a coluna de conteúdo em qualquer largura. Pega
 * rolagem de QUALQUER contêiner (listener com capture), então funciona igual
 * com janela ou `<main>` rolando.
 *
 * O QUE ELA MOSTRA
 * ----------------
 * O nome da aba atual e A AÇÃO PRINCIPAL dela. Não é menu de tudo: é a ação
 * que a pessoa precisa ter à mão. Nas abas sem ação de escrita, ela só mostra
 * onde a pessoa está — barra cheia de botão é ruído.
 *
 * PADRÃO APROVADO (usuária, 12/12/2026): NO MÁXIMO UM botão de ação por aba,
 * aqui no cabeçalho ao lado do label, VERMELHO com TEXTO BRANCO (igual ao
 * "Novo Planejamento"). Nada de botão dentro do conteúdo da aba.
 */
export interface PropsBarraAcaoAba {
  aba: string
  totalPlanejamentos?: number
  podeCriarPlanejamento?: boolean
  onNovoPlanejamento?: () => void
  /** Só para o dentista/admin: evolução clínica é registro clínico */
  onNovaEvolucao?: () => void
  onAbrirOdontograma?: () => void
  onNovoExame?: () => void
  onNovaReceita?: () => void
  onNovoDocumento?: () => void
  onNovaAnamnese?: () => void
  /** Só quem pode lançar no financeiro (flag por usuário); undefined esconde */
  onNovoRecebimento?: () => void
  /** Só admin: anexo é arquivo clínico protegido */
  onAnexarArquivo?: () => void
}

/** Nome curto e legível da aba — o mesmo que está no botão da aba. */
const NOMES: Record<string, string> = {
  prontuario: 'Evolução Clínica',
  odontograma: 'Odontograma',
  consultas: 'Histórico de Consultas',
  orcamentos: 'Planejamentos de Tratamento',
  anamnese: 'Anamnese',
  receitas: 'Receitas',
  exames: 'Exames',
  documentos: 'Documentos',
  financeiro: 'Financeiro',
  anexos: 'Anexos',
}

export const BarraAcaoAba: React.FC<PropsBarraAcaoAba> = ({
  aba,
  totalPlanejamentos = 0,
  podeCriarPlanejamento = false,
  onNovoPlanejamento,
  onNovaEvolucao,
  onAbrirOdontograma,
  onNovoExame,
  onNovaReceita,
  onNovoDocumento,
  onNovaAnamnese,
  onNovoRecebimento,
  onAnexarArquivo,
}) => {
  const reservaRef = useRef<HTMLDivElement | null>(null)
  const [caixa, setCaixa] = useState<{ top: number; left: number; width: number } | null>(null)

  useEffect(() => {
    const medir = () => {
      const el = reservaRef.current
      if (!el) return
      const r = el.getBoundingClientRect()
      // Topo onde ela deve colar: abaixo do cabeçalho do celular, quando ele
      // está preso na tela (cabeçalho fixo de 57 px). No desktop, 0.
      let topoCola = 0
      const header = document.querySelector('header')
      if (header) {
        const rh = header.getBoundingClientRect()
        if (rh.top <= 0 && rh.bottom > 0) topoCola = Math.round(rh.bottom)
      }
      if (r.top <= topoCola + 1) {
        setCaixa({ top: topoCola, left: Math.round(r.left), width: Math.round(r.width) })
      } else {
        setCaixa(null)
      }
    }
    // capture: pega a rolagem de qualquer conteiner (janela ou <main>)
    document.addEventListener('scroll', medir, true)
    window.addEventListener('resize', medir)
    medir()
    return () => {
      document.removeEventListener('scroll', medir, true)
      window.removeEventListener('resize', medir)
    }
  }, [aba])

  const nome = NOMES[aba] || ''

  // A ação principal de cada aba. Quando não há, a barra só informa onde a
  // pessoa está — o que já resolve o "me perdi na ficha".
  let acao: React.ReactNode = null
  if (aba === 'orcamentos' && podeCriarPlanejamento && onNovoPlanejamento) {
    acao = (
      <Button
        type="button"
        size="sm"
        data-barra="novo-planejamento"
        className="h-8 bg-marca-vermelho text-xs text-white hover:bg-marca-vermelho-escuro"
        onClick={onNovoPlanejamento}
      >
        <Plus className="mr-1 h-3.5 w-3.5" />
        Novo Planejamento
      </Button>
    )
  } else if (aba === 'orcamentos') {
    acao = (
      <span className="text-[11px] text-slate-500">
        {totalPlanejamentos} planejamento{totalPlanejamentos === 1 ? '' : 's'}
      </span>
    )
  } else if (aba === 'prontuario' && onNovaEvolucao) {
    acao = (
      <Button
        type="button"
        size="sm"
        data-barra="nova-evolucao"
        className="h-8 bg-marca-vermelho text-xs text-white hover:bg-marca-vermelho-escuro"
        onClick={onNovaEvolucao}
      >
        <Plus className="mr-1 h-3.5 w-3.5" />
        Nova Evolução
      </Button>
    )
  } else if (aba === 'odontograma' && onAbrirOdontograma) {
    acao = (
      <Button
        type="button"
        size="sm"
        variant="outline"
        data-barra="analise-geral"
        className="h-8 text-xs"
        onClick={onAbrirOdontograma}
      >
        Análise geral da boca
      </Button>
    )
  } else if (aba === 'exames' && onNovoExame) {
    acao = (
      <Button
        type="button"
        size="sm"
        data-barra="novo-exame"
        className="h-8 bg-marca-vermelho text-xs text-white hover:bg-marca-vermelho-escuro"
        onClick={onNovoExame}
      >
        <Plus className="mr-1 h-3.5 w-3.5" />
        Novo pedido
      </Button>
    )
  } else if (aba === 'receitas' && onNovaReceita) {
    acao = (
      <Button
        type="button"
        size="sm"
        data-barra="nova-receita"
        className="h-8 bg-marca-vermelho text-xs text-white hover:bg-marca-vermelho-escuro"
        onClick={onNovaReceita}
      >
        <Plus className="mr-1 h-3.5 w-3.5" />
        Nova receita
      </Button>
    )
  } else if (aba === 'documentos' && onNovoDocumento) {
    acao = (
      <Button
        type="button"
        size="sm"
        data-barra="novo-documento"
        className="h-8 bg-marca-vermelho text-xs text-white hover:bg-marca-vermelho-escuro"
        onClick={onNovoDocumento}
      >
        <Plus className="mr-1 h-3.5 w-3.5" />
        Novo documento
      </Button>
    )
  } else if (aba === 'anamnese' && onNovaAnamnese) {
    acao = (
      <Button
        type="button"
        size="sm"
        data-barra="nova-anamnese"
        className="h-8 bg-marca-vermelho text-xs text-white hover:bg-marca-vermelho-escuro"
        onClick={onNovaAnamnese}
      >
        <Plus className="mr-1 h-3.5 w-3.5" />
        Nova anamnese
      </Button>
    )
  } else if (aba === 'financeiro' && onNovoRecebimento) {
    acao = (
      <Button
        type="button"
        size="sm"
        data-barra="novo-recebimento"
        className="h-8 bg-marca-vermelho text-xs text-white hover:bg-marca-vermelho-escuro"
        onClick={onNovoRecebimento}
      >
        <Plus className="mr-1 h-3.5 w-3.5" />
        Novo Recebimento
      </Button>
    )
  } else if (aba === 'anexos' && onAnexarArquivo) {
    acao = (
      <Button
        type="button"
        size="sm"
        data-barra="anexar-arquivo"
        className="h-8 bg-marca-vermelho text-xs text-white hover:bg-marca-vermelho-escuro"
        onClick={onAnexarArquivo}
      >
        <Upload className="mr-1 h-3.5 w-3.5" />
        Anexar arquivo
      </Button>
    )
  }

  return (
    <div ref={reservaRef} className="relative mb-2 h-11 w-full">
      <div
        data-barra-aba={aba}
        data-barra-fixa={caixa ? 'sim' : 'nao'}
        className="flex h-11 items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 shadow-sm"
        style={
          caixa
            ? {
                position: 'fixed',
                top: caixa.top,
                left: caixa.left,
                width: caixa.width,
                zIndex: 30,
              }
            : { position: 'absolute', inset: 0 }
        }
      >
        <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-600">
          <FileText className="h-3.5 w-3.5 shrink-0 text-marca-vermelho" />
          <span className="truncate">{nome}</span>
        </span>
        <span className="shrink-0">{acao}</span>
      </div>
    </div>
  )
}
