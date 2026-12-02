import React from 'react'

interface IconeDenteProps {
  className?: string
  strokeWidth?: number
}

/**
 * Ícone de dente da marca Odontomari (lucide-react não tem um "tooth").
 * Desenho vetorial próprio em traço limpo, no mesmo idioma visual dos ícones
 * lucide (strokeWidth 2, cantos arredondados, currentColor): coroa larga com
 * o topo em "M" (dois lóbulos) e duas raízes arredondadas separadas por um
 * sulco central profundo. Simétrico no eixo vertical e legível de 16px a
 * tamanhos grandes.
 * Usado no atalho do odontograma (cabeçalho do prontuário), na tela de
 * análise e na aba de registro — sempre herda a cor do contexto.
 */
export const IconeDente: React.FC<IconeDenteProps> = ({
  className = 'w-4 h-4',
  strokeWidth = 2,
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    focusable="false"
  >
    {/* Coroa + raízes num traço só, simétrico em x = 12: vale central do
        topo (12,6) → lóbulo da coroa → ombro (3,8) → lateral → raiz
        esquerda → sulco central (12,13.5) → espelhado à direita. */}
    <path d="M12 6C11 4.6 9.4 3.6 7.6 3.6C5.2 3.6 3 5.2 3 8C3 10 3.6 11.6 4.1 13.4C4.7 16 4.5 19 5.6 20.2C6.2 20.9 7.1 20.6 7.4 19.6C7.8 17.6 8.6 15.2 9.6 14.3C10.4 13.6 11 13.5 12 13.5C13 13.5 13.6 13.6 14.4 14.3C15.4 15.2 16.2 17.6 16.6 19.6C16.9 20.6 17.8 20.9 18.4 20.2C19.5 19 19.3 16 19.9 13.4C20.4 11.6 21 10 21 8C21 5.2 18.8 3.6 16.4 3.6C14.6 3.6 13 4.6 12 6Z" />
  </svg>
)
