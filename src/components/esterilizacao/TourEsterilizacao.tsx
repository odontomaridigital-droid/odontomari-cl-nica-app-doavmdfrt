/**
 * Tour da tela de Esterilização (RDC Anvisa 1002/2025).
 *
 * Este arquivo é só a LISTA DE PASSOS da tela: toda a mecânica (recorte por
 * `data-tour`, localStorage, "?" fixo, Pular, elemento ausente, 393 px,
 * perfil `leitura`) vive no componente genérico `src/components/tour/TourGuiado`
 * — usado por todas as telas, para não existir uma cópia por tela.
 *
 * Regras do dono que valem aqui:
 * - Abre sozinho só na PRIMEIRA visita (`odontomari_tour_esterilizacao_v1`).
 * - Conta `leitura` não abre o diálogo Nova Carga: os passos de dentro dele
 *   são marcados `somenteEquipe` e ficam fora da lista dela.
 */
import React from 'react'
import { TourGuiado, PassoTour } from '@/components/tour/TourGuiado'

type AbaEsterilizacao = 'cargas' | 'monitoramento' | 'busca'

/** Chave da "primeira visita" — mantida para quem já referencia este nome. */
export const CHAVE_TOUR_ESTERILIZACAO = 'odontomari_tour_esterilizacao_v1'

const PASSOS: PassoTour[] = [
  {
    alvo: 'aba-cargas',
    texto: "Comece aqui. Cada ciclo da autoclave vira uma 'carga' com um lote próprio.",
  },
  {
    alvo: 'alerta-biologico',
    texto:
      'Se ela está acesa, falta registrar o indicador biológico da semana. É o primeiro a resolver.',
  },
  {
    alvo: 'nova-carga',
    texto: 'Toque para registrar o ciclo que acabou de rodar.',
    somenteEquipe: true,
  },
  {
    alvo: 'campo-responsavel',
    texto:
      'Quem montou e operou a autoclave. É o nome que a fiscalização pede — e o seu nome protege você.',
    somenteEquipe: true,
    dentroDoDialogo: true,
  },
  {
    alvo: 'campo-pacotes',
    texto: 'Um pacote por linha. Cada linha vira uma etiqueta com lote e validade.',
    somenteEquipe: true,
    dentroDoDialogo: true,
  },
  {
    alvo: 'aba-monitoramento',
    texto: 'Aqui entra o biológico semanal e o integrador de cada carga. Fita zebrada não conta.',
  },
]

export const TourEsterilizacao: React.FC<{
  /** A tela já carregou os dados (o tour espera por isso na 1ª visita). */
  pronto: boolean
  abrirNovaCarga: () => void
  fecharNovaCarga: () => void
  irParaAba: (aba: AbaEsterilizacao) => void
  /** Trava o diálogo Nova Carga enquanto um passo acontece dentro dele. */
  aoPrenderDialogo: (preso: boolean) => void
}> = ({ pronto, abrirNovaCarga, fecharNovaCarga, irParaAba, aoPrenderDialogo }) => (
  <TourGuiado
    tela="esterilizacao"
    rotulo="da esterilização"
    passos={PASSOS}
    pronto={pronto}
    dialogo={{ abrir: abrirNovaCarga, fechar: fecharNovaCarga, prender: aoPrenderDialogo }}
    aoEntrarNoPasso={(_i, passo) => {
      // Os dois primeiros passos acontecem na aba de cargas; o último, no
      // monitoramento. Trocar de aba é ação do passo, não do usuário.
      if (passo.alvo === 'aba-cargas' || passo.alvo === 'alerta-biologico') irParaAba('cargas')
      if (passo.alvo === 'aba-monitoramento') irParaAba('monitoramento')
    }}
  />
)
