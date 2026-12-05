// Tipos do documento de auditoria funcional do Odontomari.
// Nível funcional somente: nada de nomes de arquivos, coleções ou código.

export interface SecaoAuditoria {
  titulo: string
  paragrafos: string[]
  listas?: {
    titulo: string
    itens: string[]
  }[]
}

export interface ModuloAuditoria {
  titulo: string
  mod: string
  secoes: SecaoAuditoria[]
}
