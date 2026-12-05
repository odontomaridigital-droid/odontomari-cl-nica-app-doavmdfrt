// Conteúdo dos 4 primeiros módulos da auditoria funcional do Odontomari.
// Nível funcional somente: nada de nomes de arquivos, coleções ou código.
import type { ModuloAuditoria } from './tipos'
import { doc as modulo1 } from './modulo1'
import { doc as modulo2 } from './modulo2'
import { doc as modulo3 } from './modulo3'
import { doc as modulo4 } from './modulo4'

export interface DocumentoAuditoria {
  /** Identificador estável do módulo (sem espaços, sem acento). */
  id: string
  /** Nome do arquivo baixado, sem a extensão. */
  nomeArquivo: string
  /** O conteúdo do módulo, nível funcional. */
  doc: ModuloAuditoria
}

export const MODULOS_AUDITORIA: DocumentoAuditoria[] = [
  {
    id: modulo1.mod,
    nomeArquivo: 'Auditoria Odontomari - Modulo 1 - Acesso e Seguranca',
    doc: modulo1,
  },
  { id: modulo2.mod, nomeArquivo: 'Auditoria Odontomari - Modulo 2 - Agenda', doc: modulo2 },
  { id: modulo3.mod, nomeArquivo: 'Auditoria Odontomari - Modulo 3 - Pacientes', doc: modulo3 },
  {
    id: modulo4.mod,
    nomeArquivo: 'Auditoria Odontomari - Modulo 4 - Prontuario do Paciente',
    doc: modulo4,
  },
]
