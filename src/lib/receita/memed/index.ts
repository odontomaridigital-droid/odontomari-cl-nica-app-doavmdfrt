/**
 * Módulo da MEMED — façade do diretório.
 *
 * O app NÃO importa este módulo direto: importa a camada genérica
 * (src/lib/receita/provedor.ts), que escolhe o provedor. A Memed fica toda
 * aqui dentro — regras puras (regras.ts), acesso ao banco da integração
 * (provedorMemed.ts) e, no Passo 3, a chamada HTTP à plataforma.
 */
export { provedorMemed } from './provedorMemed'
export {
  idExternoDoPaciente,
  externalIdDaDentista,
  normalizarParaId,
  validarDadosPrescritor,
  prescritorCompleto,
  dadosParaSetPaciente,
  statusPrescritor,
} from './regras'
export type {
  DadosPrescritor,
  FaltaPrescritor,
  DadosPacienteMemed,
  PacienteParaMemed,
  StatusPrescritor,
  EstadoPrescritor,
} from './regras'
