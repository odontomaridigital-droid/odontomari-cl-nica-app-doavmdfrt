/**
 * Módulo ISOLADO da Memed — as REGRAS, sem rede e sem chave.
 *
 * Este é o único lugar do app onde a lógica específica da Memed vive
 * (src/lib/receita/memed/). Todo o resto do aplicativo fala apenas com a
 * camada genérica src/lib/receita/provedor.ts — nenhum arquivo fora deste
 * diretório deve importar nada daqui.
 *
 * O arquivo não chama a Memed, não lê segredo e não toca no banco: só responde
 * perguntas que a tela e o backend precisam responder antes (e depois) de
 * falar com a plataforma. Por ser puro, é testável fora do navegador.
 *
 * O QUE ESTÁ AQUI:
 *   1. `idExternoDoPaciente` — o identificador que a Memed usa para reconhecer
 *      o paciente. Sem ele a Memed cria um CADASTRO NOVO a cada atendimento e
 *      o histórico clínico se perde no lado dela. Precisa ser único e estável.
 *   2. `externalIdDaDentista` — o mesmo problema para o prescritor.
 *   3. `validarDadosPrescritor` — o que a Memed exige do profissional (e o que
 *      a RDC 1000/25 tornou obrigatório a partir de 13/02/2026).
 *   4. `dadosParaSetPaciente` — monta o payload de `setPaciente` a partir do
 *      cadastro do paciente, dizendo o que falta em vez de mandar vazio.
 *   5. `statusPrescritor` — traduz o estado salvo em algo que a tela explica.
 *
 * NÃO está aqui (de propósito): URL, chave, token e chamada HTTP. Chave e
 * token são segredo de backend e vivem em variável de ambiente do servidor.
 */

// Import RELATIVO de propósito: com alias `@/` o arquivo só roda dentro do
// Vite, e o teste (node --test) não resolveria o caminho.
import {
  apenasDigitos,
  cpfValido,
  dataNascimentoOk,
  nomeCompletoOk,
  telefoneParaPlataforma,
  emailOk,
} from '../../receitaDigital'

// ======================= IDENTIFICADORES EXTERNOS =======================

/**
 * Normaliza um pedaço de texto para uso dentro de identificador externo:
 * sem acento, sem espaço, sem caractere que precise de escape em query string
 * ou em log. Formato final sempre [a-z0-9._-].
 */
export function normalizarParaId(texto?: string | null): string {
  return (texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

/**
 * O `idExterno` do paciente (`setPaciente`).
 *
 * REGRA DURA — dois motivos para o formato:
 *  - ESTÁVEL: se o código mudar, a Memed trata como outro paciente e o
 *    histórico se parte em dois. Por isso o id do registro no banco entra no
 *    meio: ele é imutável. O NOME não pode entrar sozinho, porque nome muda
 *    (casamento, correção de digitação).
 *  - ÚNICO ENTRE PARCEIROS: em homologação a própria Memed pede um prefixo do
 *    parceiro, para que dois sistemas em teste não colidam no mesmo id.
 *
 * O valor já gravado no paciente MANDA: se `memed_id_externo` existe, é ele —
 * nunca recalculamos. Recalcular seria trocar a identidade de um paciente que
 * já tem histórico na Memed.
 */
export function idExternoDoPaciente(
  paciente: { id?: string; nome?: string; memed_id_externo?: string | null },
  prefixo = 'odontomari',
): string {
  const gravado = (paciente?.memed_id_externo || '').trim()
  if (gravado) return gravado
  const id = (paciente?.id || '').trim()
  if (!id) {
    // Sem id de registro não dá para montar algo estável. Quem chama deve
    // tratar: é melhor não abrir a prescrição do que abrir com id inventado
    // (que criaria um cadastro órfão na Memed).
    throw new Error('Paciente sem id: não é possível gerar o identificador externo.')
  }
  const nome = normalizarParaId(paciente?.nome).slice(0, 24) || 'paciente'
  return `${normalizarParaId(prefixo) || 'parceiro'}-${id}-${nome}`
}

/**
 * O external_id do PRESCRITOR. Diferente do paciente, aqui não há nome do
 * profissional no código: o CRO já identifica, e o registro no banco fecha a
 * unicidade. Gravado uma vez em `users.memed_external_id`, nunca recalculado.
 */
export function externalIdDaDentista(
  dentista: { id?: string; memed_external_id?: string | null },
  prefixo = 'odontomari',
): string {
  const gravado = (dentista?.memed_external_id || '').trim()
  if (gravado) return gravado
  const id = (dentista?.id || '').trim()
  if (!id) throw new Error('Dentista sem id: não é possível gerar o identificador externo.')
  return `${normalizarParaId(prefixo) || 'parceiro'}-prof-${id}`
}

// ======================= DADOS DO PRESCRITOR =======================

export interface DadosPrescritor {
  nome?: string | null
  cpf?: string | null
  cro_numero?: string | null
  cro_uf?: string | null
  cro_cidade?: string | null
  especialidade?: string | null
  email?: string | null
  data_nascimento?: string | null
  sexo?: string | null
}

export interface FaltaPrescritor {
  campo: keyof DadosPrescritor
  rotulo: string
  motivo: string
}

/**
 * O que falta para a Memed aceitar o profissional.
 *
 * Fonte: "Autorização para Credenciais de Produção" (doc.memed.com.br) —
 * nome e sobrenome, registro profissional + UF, e-mail, especialidade, data de
 * nascimento e CPF. A RDC 1000/25 (a partir de 13/02/2026) tornou CPF e
 * nascimento obrigatórios na EMISSÃO; aqui eles são exigidos já no cadastro
 * porque descobrir isso no momento de assinar é o pior momento possível.
 *
 * E-mail NÃO é obrigatório para o app funcionar (a dentista pode não usar), mas
 * a Memed pede no cadastro do prescritor. Por isso ele aparece aqui como item
 * próprio — a tela decide se bloqueia ou só avisa. Nesta função ele conta como
 * falta, porque o objetivo é "cadastro aceito pela Memed".
 */
export function validarDadosPrescritor(d: DadosPrescritor): FaltaPrescritor[] {
  const faltas: FaltaPrescritor[] = []

  if (!nomeCompletoOk(d.nome)) {
    faltas.push({
      campo: 'nome',
      rotulo: 'Nome e sobrenome',
      motivo: 'A Memed identifica o prescritor pelo nome completo.',
    })
  }

  if (!(d.cpf || '').trim()) {
    faltas.push({ campo: 'cpf', rotulo: 'CPF', motivo: 'Exigido desde a RDC 1000/25.' })
  } else if (!cpfValido(d.cpf)) {
    faltas.push({
      campo: 'cpf',
      rotulo: 'CPF',
      motivo: 'O CPF gravado não é válido — confira os números.',
    })
  }

  const numero = apenasDigitos(d.cro_numero)
  const uf = (d.cro_uf || '').trim().toUpperCase()
  if (numero.length < 3) {
    faltas.push({
      campo: 'cro_numero',
      rotulo: 'CRO — número',
      motivo: 'A Memed identifica o profissional pelo registro.',
    })
  }
  if (uf.length !== 2) {
    faltas.push({
      campo: 'cro_uf',
      rotulo: 'CRO — UF',
      motivo: 'O registro só vale junto com a UF de inscrição.',
    })
  }

  if (!dataNascimentoOk(d.data_nascimento)) {
    faltas.push({
      campo: 'data_nascimento',
      rotulo: 'Data de nascimento',
      motivo: 'Exigida desde a RDC 1000/25.',
    })
  }

  if (!(d.especialidade || '').trim()) {
    faltas.push({
      campo: 'especialidade',
      rotulo: 'Especialidade',
      motivo: 'A Memed exige a especialidade no cadastro do prescritor.',
    })
  }

  if (!emailOk(d.email)) {
    faltas.push({
      campo: 'email',
      rotulo: 'E-mail',
      motivo: 'A Memed pede um e-mail válido no cadastro do prescritor.',
    })
  }

  return faltas
}

/** Atalho: dá para cadastrar o prescritor na Memed? */
export function prescritorCompleto(d: DadosPrescritor): boolean {
  return validarDadosPrescritor(d).length === 0
}

// ======================= DADOS DO PACIENTE (setPaciente) =======================

export interface DadosPacienteMemed {
  nome?: string | null
  cpf?: string | null
  data_nascimento?: string | null
  telefone?: string | null
  email?: string | null
}

export interface PacienteParaMemed {
  /** Payload pronto; `null` quando falta algo que a Memed recusa. */
  payload: Record<string, unknown> | null
  /** O que falta, na ordem em que a tela deve perguntar. */
  faltando: { campo: keyof DadosPacienteMemed; rotulo: string }[]
}

/**
 * Monta o que vai em `setPaciente`.
 *
 * Fonte (doc.memed.com.br/docs/obter-credenciais): nome e sobrenome, e-mail,
 * telefone celular, data de nascimento e CPF.
 *
 * DIFERENÇA CONSCIENTE em relação ao nosso cadastro: o app NÃO exige e-mail do
 * paciente (decisão do dono de 23/11 — pedir e-mail no balcão atrapalha). Por
 * isso, sem e-mail, o payload sai SEM a chave — quem chama decide se abre a
 * prescrição assim ou se pede o e-mail ali, no atendimento. Mandar string
 * vazia seria pior: a Memed grava vazio e depois recusa a emissão sem dizer
 * por quê.
 */
export function dadosParaSetPaciente(p: DadosPacienteMemed): PacienteParaMemed {
  const faltando: { campo: keyof DadosPacienteMemed; rotulo: string }[] = []

  if (!nomeCompletoOk(p.nome)) {
    faltando.push({ campo: 'nome', rotulo: 'Nome completo do paciente' })
  }
  if (!(p.cpf || '').trim()) {
    faltando.push({ campo: 'cpf', rotulo: 'CPF do paciente' })
  } else if (!cpfValido(p.cpf)) {
    faltando.push({ campo: 'cpf', rotulo: 'CPF do paciente' })
  }
  if (!dataNascimentoOk(p.data_nascimento)) {
    faltando.push({ campo: 'data_nascimento', rotulo: 'Data de nascimento' })
  }
  const telefone = telefoneParaPlataforma(p.telefone)
  if (!telefone) {
    faltando.push({ campo: 'telefone', rotulo: 'Telefone (com DDD)' })
  }

  // O que a Memed NÃO aceita vazio também bloqueia o payload.
  if (faltando.length > 0) {
    return { payload: null, faltando }
  }

  const payload: Record<string, unknown> = {
    nome: (p.nome || '').trim(),
    cpf: apenasDigitos(p.cpf),
    // Data no formato que a API espera: AAAA-MM-DD. `data_nascimento` no banco
    // vem como "AAAA-MM-DD 00:00:00.000Z" em alguns registros.
    dataNascimento: (p.data_nascimento || '').split(' ')[0].split('T')[0],
    telefone: telefone,
  }
  if (emailOk(p.email)) payload.email = (p.email || '').trim()

  return { payload, faltando: [] }
}

// ======================= ESTADO DO CADASTRO =======================

export type StatusPrescritor = 'pendente' | 'cadastrado' | 'erro' | 'desconhecido'

export interface EstadoPrescritor {
  status: StatusPrescritor
  titulo: string
  descricao: string
  /** A tela pode oferecer "cadastrar/verificar agora"? */
  podeVerificar: boolean
}

/**
 * Traduz o estado salvo em `memed_prescritor.status_cadastro` para o que a
 * dentista lê na tela. Texto livre no banco de propósito (estado novo não deve
 * exigir migration), então o mapeamento é feito aqui — e estado desconhecido
 * cai em "desconhecido", nunca em "cadastrado": nunca fingir sucesso.
 */
export function statusPrescritor(
  registro?: {
    status_cadastro?: string | null
    memed_prescritor_id?: string | null
  } | null,
): EstadoPrescritor {
  const bruto = (registro?.status_cadastro || '').trim().toLowerCase()
  const temId = Boolean((registro?.memed_prescritor_id || '').trim())

  if (bruto === 'erro') {
    return {
      status: 'erro',
      titulo: 'O cadastro na Memed falhou',
      descricao: 'Veja o motivo abaixo e corrija o dado antes de tentar de novo.',
      podeVerificar: true,
    }
  }
  if (bruto === 'cadastrado' && temId) {
    return {
      status: 'cadastrado',
      titulo: 'Cadastro na Memed ativo',
      descricao: 'Os dados desta dentista foram aceitos pela plataforma.',
      podeVerificar: true,
    }
  }
  if (bruto === 'cadastrado' && !temId) {
    // Estado incoerente: diz cadastrado mas não guardou o id. Não confiar.
    return {
      status: 'desconhecido',
      titulo: 'Cadastro a conferir',
      descricao:
        'A plataforma não devolveu o identificador do prescritor. Confira antes de emitir.',
      podeVerificar: true,
    }
  }
  if (bruto === 'pendente' || bruto === '') {
    return {
      status: 'pendente',
      titulo: 'Ainda não cadastrada na Memed',
      descricao:
        'A receita digital depende deste cadastro. Enquanto ele não for feito, a receita sai pelo receituário simples — nada muda no atendimento.',
      podeVerificar: true,
    }
  }
  return {
    status: 'desconhecido',
    titulo: 'Estado do cadastro não reconhecido',
    descricao: `O servidor devolveu um estado fora do previsto (${bruto}). Confira antes de emitir.`,
    podeVerificar: true,
  }
}
