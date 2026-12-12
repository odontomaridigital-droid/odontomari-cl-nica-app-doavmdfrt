import pb from '@/lib/pocketbase/client'
import { registrarLog } from '@/services/logsAuditoria'

/**
 * DENTISTAS DA CLÍNICA (Parte 1 do multi-dentista, migração 0103).
 *
 * Um dentista é um USUÁRIO com `eh_dentista = true`. O interruptor
 * ativo/desativado é `dentista_ativo` no mesmo registro. Não há coleção nova:
 * o cadastro vive em `users` ao lado dos campos que a Receita digital já usa
 * (dentista_cro_numero, dentista_cpf…), então o vínculo Memed
 * (`memed_prescritor.profissional`) aponta para o mesmo registro — cada
 * dentista com o próprio vínculo, sem duplicar campos.
 *
 * INTELIGÊNCIA DO DENTISTA ÚNICO: conta-se só dentista com o interruptor
 * ATIVO. Um ativo = o app se comporta como hoje (nenhuma tela mostra ou pede
 * dentista). Dois ou mais ativos = os pontos de seleção aparecem. A contagem
 * vive em `services/dentistas.ts` (e no hook `dentistas_contagem.js`).
 *
 * LGPD: CPF e data de nascimento continuam `hidden` (migração 0101) — a
 * listagem aqui NUNCA os devolve; quem lê o próprio CPF é o dono do registro
 * (hook memed_campos_dentista.js). Na aba Dentistas esses dois campos ficam
 * com "—" para os outros, e são editáveis apenas pelo admin via gravação
 * direta (a regra da coleção aceita; a LEITURA é que é restrita).
 */

/** Dentista = usuário marcado como dentista, com o interruptor de ativo. */
export interface Dentista {
  id: string
  email: string
  name?: string
  eh_dentista?: boolean
  /** Interruptor ativo/desativado. `false` = desativado (não conta na régua). */
  dentista_ativo?: boolean
  role?: string
  inativo?: boolean
  dentista_cro_numero?: string
  dentista_cro_uf?: string
  dentista_cro_cidade?: string
  dentista_especialidade?: string
  dentista_sexo?: string
  /** `undefined` = o servidor escondeu (LGPD) — nunca tratar como vazio. */
  dentista_cpf?: string
  dentista_data_nascimento?: string
  memed_external_id?: string
  created?: string
}

/** Campos que a aba Dentistas grava (todos preenchíveis, nada fixo). */
export interface DadosDentistaCadastro {
  name: string
  email?: string
  dentista_cpf?: string
  dentista_data_nascimento?: string
  dentista_cro_numero?: string
  dentista_cro_uf?: string
  dentista_cro_cidade?: string
  dentista_especialidade?: string
  dentista_ativo: boolean
}

const apenasDigitos = (v?: string | null) => (v || '').replace(/\D/g, '')

/** Corpo limpo para a API: texto aparado, CPF/CRO só dígitos, data AAAA-MM-DD. */
export function normalizarDadosDentistaCadastro(d: DadosDentistaCadastro) {
  const texto = (v?: string) => (v || '').trim()
  const data = texto(d.dentista_data_nascimento)
  return {
    name: texto(d.name),
    ...(d.email !== undefined ? { email: texto(d.email) } : {}),
    ...(d.dentista_cpf !== undefined ? { dentista_cpf: apenasDigitos(d.dentista_cpf) } : {}),
    ...(d.dentista_data_nascimento !== undefined
      ? { dentista_data_nascimento: data ? data.split(' ')[0].split('T')[0] : '' }
      : {}),
    ...(d.dentista_cro_numero !== undefined
      ? { dentista_cro_numero: apenasDigitos(d.dentista_cro_numero) }
      : {}),
    ...(d.dentista_cro_uf !== undefined
      ? { dentista_cro_uf: texto(d.dentista_cro_uf).toUpperCase() }
      : {}),
    ...(d.dentista_cro_cidade !== undefined
      ? { dentista_cro_cidade: texto(d.dentista_cro_cidade) }
      : {}),
    ...(d.dentista_especialidade !== undefined
      ? { dentista_especialidade: texto(d.dentista_especialidade) }
      : {}),
    dentista_ativo: !!d.dentista_ativo,
  }
}

export const dentistasService = {
  /** Todos os dentistas (eh_dentista = true), ativos e desativados. */
  async getAll(): Promise<Dentista[]> {
    const lista = await pb.collection('users').getFullList<Dentista>({
      filter: 'eh_dentista = true && inativo != true',
      sort: 'name,email',
    })
    return lista || []
  },

  /** Dentistas com o interruptor ATIVO — é esta lista que a inteligência usa. */
  async getAtivos(): Promise<Dentista[]> {
    const todos = await this.getAll()
    return todos.filter((d) => d.dentista_ativo !== false)
  },

  /**
   * Contagem de dentistas ATIVOS — a régua do app inteiro.
   * 0 ou 1 = dentista único (nenhuma tela mostra dentista); 2+ = seletores.
   * Cai para o hook do servidor quando a listagem falhar (ex.: regra da API).
   */
  async contarAtivos(): Promise<number> {
    try {
      const ativos = await this.getAtivos()
      return ativos.length
    } catch {
      try {
        const r: any = await pb.send('/backend/v1/dentistas/contagem', { method: 'GET' })
        if (r && typeof r.ativos === 'number') return r.ativos
      } catch {
        /* intentionally ignored */
      }
      return 1 // sem informação, comportamento de dentista único (o de hoje)
    }
  },

  /** Cadastra um usuário NOVO já como dentista. */
  async criar(dados: DadosDentistaCadastro & { password: string; passwordConfirm: string }) {
    const corpo = normalizarDadosDentistaCadastro(dados)
    const criado = await pb.collection('users').create({
      ...corpo,
      email: dados.email.trim(),
      role: 'admin',
      password: dados.password,
      passwordConfirm: dados.passwordConfirm,
      emailVisibility: true,
      inativo: false,
      pode_lancar_financeiro: false,
      eh_dentista: true,
    })
    registrarLog(
      'criou',
      'configuracoes',
      `Cadastrou dentista: ${criado.name || criado.email}`,
      criado.id,
    )
    return criado
  },

  /** Marca um usuário existente como dentista (sem criar conta nova). */
  async tornarDentista(id: string) {
    const atualizado = await pb.collection('users').update(id, { eh_dentista: true })
    registrarLog('editou', 'configuracoes', 'Marcou um usuário como dentista', id)
    return atualizado
  },

  /** Salva o cadastro completo. Admin grava em qualquer dentista. */
  async salvar(id: string, dados: DadosDentistaCadastro) {
    const corpo = normalizarDadosDentistaCadastro(dados)
    const atualizado = await pb.collection('users').update(id, corpo)
    registrarLog('editou', 'configuracoes', `Editou o cadastro de um dentista`, id)
    return atualizado
  },

  /** Liga/desliga o interruptor ativo do dentista (persiste no registro). */
  async alternarAtivo(id: string, ativo: boolean) {
    const atualizado = await pb.collection('users').update(id, { dentista_ativo: !!ativo })
    registrarLog(
      'editou',
      'configuracoes',
      ativo ? 'Ativou um dentista' : 'Desativou um dentista',
      id,
    )
    return atualizado
  },

  /**
   * Lê o cadastro de UM dentista para edição.
   * CPF/nascimento voltam só quando o servidor libera (dono do registro, ou
   * admin passando por um caminho que o hook permite) — `undefined` significa
   * "não visível", e a tela mostra "—" em vez de fingir que está vazio.
   */
  async obter(id: string): Promise<Dentista> {
    return await pb.collection('users').getOne<Dentista>(id)
  },
}
