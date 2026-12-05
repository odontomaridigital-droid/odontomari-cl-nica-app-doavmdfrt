// Conteúdo dos 4 primeiros módulos da auditoria funcional do Odontomari.
// Nível funcional somente: nada de nomes de arquivos, coleções ou código.
import type { ModuloAuditoria } from './tipos'
import { doc as modulo1 } from './modulo1'
import { doc as modulo2 } from './modulo2'
import { doc as modulo3 } from './modulo3'
import { doc as modulo4 } from './modulo4'
import { doc as modulo5 } from './modulo5'
import { doc as modulo6 } from './modulo6'
import { doc as modulo7 } from './modulo7'
import { doc as modulo8 } from './modulo8'
import { doc as modulo9 } from './modulo9'
import { doc as modulo10 } from './modulo10'
import { doc as modulo11 } from './modulo11'
import { doc as modulo12 } from './modulo12'
import { doc as modulo13 } from './modulo13'
import { doc as modulo14 } from './modulo14'
import { doc as modulo15 } from './modulo15'
import { doc as modulo16 } from './modulo16'
import { doc as modulo17 } from './modulo17'
import { doc as planoCorrecoesRevisado } from './planoCorrecoesRevisado'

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
  {
    id: modulo5.mod,
    nomeArquivo: 'Auditoria Odontomari - Modulo 5 - Odontograma',
    doc: modulo5,
  },
  {
    id: modulo6.mod,
    nomeArquivo: 'Auditoria Odontomari - Modulo 6 - Planejamento de Tratamento',
    doc: modulo6,
  },
  {
    id: modulo7.mod,
    nomeArquivo: 'Auditoria Odontomari - Modulo 7 - Financeiro',
    doc: modulo7,
  },
  {
    id: modulo8.mod,
    nomeArquivo: 'Auditoria Odontomari - Modulo 8 - Oportunidades',
    doc: modulo8,
  },
  {
    id: modulo9.mod,
    nomeArquivo: 'Auditoria Odontomari - Modulo 9 - Anamnese',
    doc: modulo9,
  },
  {
    id: modulo10.mod,
    nomeArquivo: 'Auditoria Odontomari - Modulo 10 - Mensagens e WhatsApp',
    doc: modulo10,
  },
  {
    id: modulo11.mod,
    nomeArquivo: 'Auditoria Odontomari - Modulo 11 - Assinatura do Paciente',
    doc: modulo11,
  },
  {
    id: modulo12.mod,
    nomeArquivo: 'Auditoria Odontomari - Modulo 12 - Configuracoes',
    doc: modulo12,
  },
  {
    id: modulo13.mod,
    nomeArquivo: 'Auditoria Odontomari - Modulo 13 - Importacao',
    doc: modulo13,
  },
  {
    id: modulo14.mod,
    nomeArquivo: 'Auditoria Odontomari - Modulo 14 - Esterilizacao',
    doc: modulo14,
  },
  {
    id: modulo15.mod,
    nomeArquivo: 'Auditoria Odontomari - Modulo 15 - Recibos e IR',
    doc: modulo15,
  },
  {
    id: modulo16.mod,
    nomeArquivo: 'Auditoria Odontomari - Modulo 16 - Logs de Auditoria',
    doc: modulo16,
  },
  {
    id: modulo17.mod,
    nomeArquivo: 'Auditoria Odontomari - Modulo 17 - Mobile PWA',
    doc: modulo17,
  },
  {
    id: planoCorrecoesRevisado.mod,
    nomeArquivo: 'Auditoria Odontomari - Plano de Correcoes Revisado',
    doc: planoCorrecoesRevisado,
  },
]
