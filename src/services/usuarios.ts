import pb from '@/lib/pocketbase/client'
import { registrarLog } from '@/services/logsAuditoria'

/** Papéis do sistema. `leitura` é a conta só-leitura usada pelos bots. */
export type PapelUsuario = 'admin' | 'recepcao' | 'leitura'

/** Usuário do sistema (coleção auth `users`) */
export interface UsuarioSistema {
  id: string
  email: string
  name?: string
  role?: PapelUsuario
  inativo?: boolean
  /**
   * Flag financeira (Fase 2, migração 0060): pode lançar/dar baixa no
   * financeiro. Só o admin altera (regra campo a campo da migração 0061) —
   * nem o próprio usuário consegue ligar/desligar pela API.
   */
  pode_lancar_financeiro?: boolean
  /**
   * Imagem do punho assinado da DENTISTA (migração 0090) — cola no PDF da
   * receita e, no futuro, no pedido de exame. Cada profissional assina com o
   * próprio punho; o arquivo é de cada usuário, não da clínica.
   */
  assinatura?: string
  verified?: boolean
  created?: string
  updated?: string
}

const COLECAO = 'users'

/**
 * Gestão de usuários da clínica.
 *
 * Só o administrador acessa esta tela. As regras de acesso da coleção
 * (`updateRule`) permitem que o admin edite qualquer usuário (migration 0018)
 * e criem novos (0026). O papel do próprio usuário é imutável para ele
 * (0018 na forma que a 0031 corrigiu): ninguém se promove a admin pela API.
 */
export const usuariosService = {
  async getAll(): Promise<UsuarioSistema[]> {
    return await pb.collection(COLECAO).getFullList<UsuarioSistema>({
      sort: 'name,email',
    })
  },

  /**
   * Cria um usuário novo.
   * A senha precisa ser confirmada — o PocketBase exige `passwordConfirm`.
   * Conta NOVA nunca nasce com a flag financeira ligada: se a clínica quiser
   * que ela lance, o admin liga depois na aba Usuários.
   */
  async create(dados: {
    email: string
    name: string
    role: PapelUsuario
    password: string
    passwordConfirm: string
  }): Promise<UsuarioSistema> {
    const criado = await pb.collection(COLECAO).create<UsuarioSistema>({
      email: dados.email.trim(),
      name: dados.name.trim(),
      role: dados.role,
      password: dados.password,
      passwordConfirm: dados.passwordConfirm,
      emailVisibility: true,
      inativo: false,
      pode_lancar_financeiro: false,
      // `verified` NÃO é enviado: o PocketBase recusa essa alteração pela API
      // (validation_values_mismatch). A conta nasce não verificada, mas entra
      // normalmente — a verificação só é exigida se a clínica ativá-la.
    })
    registrarLog('criou', 'configuracoes', `Criou usuário: ${criado.email}`, criado.id)
    return criado
  },

  /** Atualiza nome, perfil e situação. E-mail tem caminho próprio por causa da confirmação. */
  async update(
    id: string,
    dados: { name?: string; role?: PapelUsuario; inativo?: boolean },
  ): Promise<UsuarioSistema> {
    const atualizado = await pb.collection(COLECAO).update<UsuarioSistema>(id, dados)
    const oQue =
      dados.inativo === true ? 'Desativou' : dados.inativo === false ? 'Reativou' : 'Editou'
    registrarLog('editou', 'configuracoes', `${oQue} usuário: ${atualizado.email}`, id)
    return atualizado
  },

  /**
   * Liga ou desliga a flag "Pode lançar no financeiro" de um usuário.
   * A regra campo a campo do servidor (migração 0061) recusa a alteração de
   * quem não é admin — aqui o caminho só é oferecido na tela de admin.
   */
  async alternarFlagFinanceiro(id: string, pode: boolean): Promise<UsuarioSistema> {
    const atualizado = await pb.collection(COLECAO).update<UsuarioSistema>(id, {
      pode_lancar_financeiro: pode,
    })
    registrarLog(
      'editou',
      'configuracoes',
      `${pode ? 'Ligou' : 'Desligou'} "Pode lançar no financeiro" de um usuário`,
      id,
    )
    return atualizado
  },

  /**
   * Salva (ou troca) a imagem do punho assinado de um usuário — o admin sobe a
   * imagem na aba Usuários, para si ou para a dentista (migração 0090).
   * Envia como FormData porque é upload de arquivo.
   */
  async salvarAssinatura(id: string, arquivo: File): Promise<UsuarioSistema> {
    const corpo = new FormData()
    corpo.append('assinatura', arquivo)
    const atualizado = await pb.collection(COLECAO).update<UsuarioSistema>(id, corpo)
    registrarLog('editou', 'configuracoes', 'Salvou a assinatura de um usuário', id)
    return atualizado
  },

  /**
   * URL da assinatura de um usuário. Ainda não é campo protegido (a 0090 não
   * protege arquivos de users), então a URL pública do PB basta.
   */
  urlAssinatura(registro: { id: string; collectionName?: string }, nomeArquivo?: string): string {
    if (!registro?.id || !nomeArquivo) return ''
    return pb.files.getURL(
      {
        id: registro.id,
        collectionName: registro.collectionName || 'users',
      },
      nomeArquivo,
    )
  },

  /**
   * Redefine a senha de outro usuário (administrador).
   *
   * Vai pelo hook do servidor porque a API REST do PocketBase, ao trocar a senha
   * de outro registro, exige `oldPassword` e trata esse campo como a senha DO
   * ALVO — ou seja, seria preciso saber a senha atual da pessoa, que é
   * exatamente o que ela esqueceu. O hook confere que quem chama é admin e
   * grava a senha nova sem pedir a antiga.
   */
  async definirSenha(id: string, senha: string, confirmacao: string): Promise<void> {
    const resposta: any = await pb.send('/backend/v1/usuarios/definir-senha', {
      method: 'POST',
      body: { usuarioId: id, senha, confirmacao },
    })
    if (!resposta?.ok) {
      throw new Error(resposta?.message || 'Não foi possível redefinir a senha.')
    }
    registrarLog('editou', 'configuracoes', `Redefiniu a senha de um usuário`, id)
  },

  /**
   * Troca a PRÓPRIA senha. O servidor grava sempre no registro de quem está
   * logado; não existe parâmetro para apontar para outra pessoa.
   */
  async trocarMinhaSenha(
    senhaAtual: string,
    novaSenha: string,
    confirmacao: string,
  ): Promise<void> {
    const resposta: any = await pb.send('/backend/v1/usuarios/minha-senha', {
      method: 'POST',
      body: { senhaAtual, novaSenha, confirmacao },
    })
    if (!resposta?.ok) {
      throw new Error(resposta?.message || 'Não foi possível trocar a senha.')
    }
    registrarLog('editou', 'configuracoes', 'Trocou a própria senha')
  },

  async delete(id: string, email: string): Promise<boolean> {
    const ok = await pb.collection(COLECAO).delete(id)
    registrarLog('excluiu', 'configuracoes', `Excluiu usuário: ${email}`, id)
    return ok
  },
}
