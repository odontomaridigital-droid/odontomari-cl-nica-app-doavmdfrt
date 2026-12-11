import React from 'react'
import { Plus, FileText } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * BarraAcaoAba — a barra presa no topo da ficha do paciente.
 *
 * O PROBLEMA (medido em 11/12/2026, item 6 do pedido)
 * ---------------------------------------------------
 * A ficha tem 10 abas e cada aba é uma lista que cresce. Na aba
 * Planejamentos, com 5 planejamentos, o botão "Novo Planejamento" ficava a
 * 5.465 px de distância do topo: quem rolava até o fim da lista para conferir
 * o último planejamento não achava mais como criar outro sem voltar tudo.
 *
 * POR QUE `sticky` AQUI FUNCIONA E NO CABEÇALHO DA PÁGINA NÃO
 * -----------------------------------------------------------
 * Testado em 11/12/2026: o cabeçalho da página (logo abaixo do <main>) fica
 * preso a um contêiner que não rola — no desktop quem rola é o `<main>`
 * (`md:overflow-y-auto`) e no celular é a janela. Um `sticky` no cabeçalho
 * deslizava para fora. Esta barra fica DENTRO do fluxo de conteúdo, logo
 * antes das abas, com `top-0`: ela acompanha a rolagem de quem realmente
 * rola, em qualquer largura, e nunca sai da tela.
 *
 * O QUE ELA MOSTRA
 * ----------------
 * O nome da aba atual e A AÇÃO PRINCIPAL dela. Não é menu de tudo: é a ação
 * que a pessoa precisa ter à mão. Nas abas sem ação de escrita (Consultas,
 * Financeiro, Anexos) ela só mostra o nome — barra vazia de botão é ruído.
 */
export interface PropsBarraAcaoAba {
  aba: string
  totalPlanejamentos?: number
  podeCriarPlanejamento?: boolean
  onNovoPlanejamento?: () => void
  /** Só para o dentista/admin: evolução clínica é registro clínico */
  onNovaEvolucao?: () => void

  // --- ações internas de outras abas ---
  /** Odontograma: ver a análise geral da boca em tela própria */
  onAbrirOdontograma?: () => void
  /** Exames: o botão de novo pedido mora dentro da aba; a barra leva até ele */
  onNovoExame?: () => void
  /** Receitas: idem */
  onNovaReceita?: () => void
  /** Documentos: idem */
  onNovoDocumento?: () => void
  /** Anamnese: idem */
  onNovaAnamnese?: () => void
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
}) => {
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
    // Continua mostrando onde está, mesmo sem poder criar (perfil leitura).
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
        variant="outline"
        data-barra="nova-evolucao"
        className="h-8 text-xs"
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
        variant="outline"
        data-barra="novo-exame"
        className="h-8 text-xs"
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
        variant="outline"
        data-barra="nova-receita"
        className="h-8 text-xs"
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
        variant="outline"
        data-barra="novo-documento"
        className="h-8 text-xs"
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
        variant="outline"
        data-barra="nova-anamnese"
        className="h-8 text-xs"
        onClick={onNovaAnamnese}
      >
        <Plus className="mr-1 h-3.5 w-3.5" />
        Nova anamnese
      </Button>
    )
  }

  return (
    <div
      data-barra-aba={aba}
      className="sticky top-0 z-20 -mx-1 mb-2 flex h-11 items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white/95 px-3 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-white/80"
    >
      <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-slate-600">
        <FileText className="h-3.5 w-3.5 shrink-0 text-marca-vermelho" />
        <span className="truncate">{nome}</span>
      </span>
      <span className="shrink-0">{acao}</span>
    </div>
  )
}
