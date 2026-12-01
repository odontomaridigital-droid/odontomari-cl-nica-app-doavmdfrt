import React from 'react'

interface IconeDenteProps {
  className?: string
}

/**
 * Ícone de dente (lucide-react não tem um "tooth"). Usado no atalho do
 * odontograma, ao lado do nome do paciente no cabeçalho do prontuário.
 */
export const IconeDente: React.FC<IconeDenteProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
    aria-hidden="true"
    focusable="false"
  >
    <path d="M12 2C8.2 2 5 4.4 5 8c0 2.1 1 3.4 1.6 5.4.5 1.7.3 7.6 2.4 7.6 1.6 0 1.9-2.1 2.1-3.6.2-1.5.4-2.4.9-2.4s.7.9.9 2.4c.2 1.5.5 3.6 2.1 3.6 2.1 0 1.9-5.9 2.4-7.6C17.9 11.4 19 10.1 19 8c0-3.6-3.2-6-7-6z" />
  </svg>
)
