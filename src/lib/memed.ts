/**
 * Memed — ponte de COMPATIBILIDADE (Passo 2 da integração).
 *
 * As regras da Memed mudaram de casa: agora vivem no módulo isolado
 * src/lib/receita/memed/, atrás da camada genérica de provedor
 * (src/lib/receita/provedor.ts). Este arquivo continua existindo para não
 * quebrar quem ainda importa daqui — mas é só reexportação: nenhuma regra
 * nova nasce neste arquivo.
 *
 * CÓDIGO NOVO NÃO DEVE IMPORTAR DAQUI. Importe de:
 *  - src/lib/receita/provedor.ts   (contrato genérico, para telas/serviços)
 *  - src/lib/receita/memed/        (só o próprio módulo da Memed)
 */

export {
  normalizarParaId,
  idExternoDoPaciente,
  externalIdDaDentista,
  validarDadosPrescritor,
  prescritorCompleto,
  dadosParaSetPaciente,
  statusPrescritor,
} from './receita/memed/regras'
export type {
  DadosPrescritor,
  FaltaPrescritor,
  DadosPacienteMemed,
  PacienteParaMemed,
  StatusPrescritor,
  EstadoPrescritor,
} from './receita/memed/regras'
