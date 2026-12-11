import pb from '@/lib/pocketbase/client'
import { registrarLog } from '@/services/logsAuditoria'

/**
 * Dados da DENTISTA no próprio perfil (`users`) — migração 0096.
 *
 * POR QUE NÃO É MAIS `configuracoes`: aquela coleção é chave/valor, uma linha
 * por chave. Cabia um único cadastro de dentista para a clínica inteira — com
 * duas profissionais, a segunda apagava o CPF e o CRO da primeira, e a receita
 * sairia assinada com o registro de outra pessoa. Agora cada usuário tem os
 * seus campos.
 *
 * QUEM GRAVA O QUÊ:
 *  - `admin` grava em qualquer usuário (é quem arruma cadastro de colega).
 *  - Qualquer usuário não-leitura grava no PRÓPRIO registro.
 *  - `leitura` não grava em ninguém (regra do servidor).
 *
 * ⚠ CPF e data de nascimento são `hidden` no servidor. Ao GRAVAR não há
 * problema (a regra de update aceita o campo); ao LER, só o dono do registro
 * recebe o valor (hook memed_campos_dentista.js). Por isso a leitura de outro
 * usuário devolve o campo ausente — e a tela trata ausência como "não
 * visível", nunca como "vazio".
 */

/** Campos de dentista que esta camada grava. Todos opcionais. */
export interface DadosDentistaUsuario {
  name?: string
  dentista_cpf?: string
  dentista_data_nascimento?: string
  dentista_sexo?: string
  dentista_cro_numero?: string
  dentista_cro_uf?: string
  dentista_cro_cidade?: string
  dentista_especialidade?: string
  memed_external_id?: string
}

/** Só os dígitos — o banco guarda o CPF sem máscara. */
function apenasDigitos(v?: string | null): string {
  return (v || '').replace(/\D/g, '')
}

/**
 * Normaliza o que foi digitado antes de gravar. Campo em branco vira string
 * vazia (e não `undefined`): é assim que a dentista APAGA um dado errado. Se
 * mandássemos `undefined`, o PocketBase ignoraria a chave e o valor antigo
 * ficaria lá, sem a tela conseguir limpá-lo.
 */
export function normalizarDadosDentista(d: DadosDentistaUsuario): DadosDentistaUsuario {
  const out: DadosDentistaUsuario = {}
  const texto = (v?: string | null) => (v || '').trim()

  if (d.name !== undefined) out.name = texto(d.name)
  if (d.dentista_cpf !== undefined) out.dentista_cpf = apenasDigitos(d.dentista_cpf)
  if (d.dentista_data_nascimento !== undefined) {
    // O campo é `date`: aceita "AAAA-MM-DD". Data vazia limpa o campo.
    const v = texto(d.dentista_data_nascimento)
    out.dentista_data_nascimento = v ? v.split(' ')[0].split('T')[0] : ''
  }
  if (d.dentista_sexo !== undefined) out.dentista_sexo = texto(d.dentista_sexo)
  if (d.dentista_cro_numero !== undefined)
    out.dentista_cro_numero = apenasDigitos(d.dentista_cro_numero)
  if (d.dentista_cro_uf !== undefined) out.dentista_cro_uf = texto(d.dentista_cro_uf).toUpperCase()
  if (d.dentista_cro_cidade !== undefined) out.dentista_cro_cidade = texto(d.dentista_cro_cidade)
  if (d.dentista_especialidade !== undefined)
    out.dentista_especialidade = texto(d.dentista_especialidade)
  if (d.memed_external_id !== undefined) out.memed_external_id = texto(d.memed_external_id)

  return out
}

export const dentistaUsuarioService = {
  /**
   * Lê o perfil de um usuário.
   * Usa `getOne` (e não a lista) para passar pelo onRecordEnrich com o
   * contexto da requisição — é esse caminho que libera CPF/nascimento quando
   * o alvo é o próprio usuário logado.
   */
  async obter(id: string): Promise<any> {
    return await pb.collection('users').getOne(id)
  },

  /** Grava os dados da dentista no usuário indicado. */
  async salvar(id: string, dados: DadosDentistaUsuario): Promise<any> {
    const corpo = normalizarDadosDentista(dados)
    const atualizado = await pb.collection('users').update(id, corpo)
    registrarLog('editou', 'configuracoes', 'Atualizou os dados da dentista', id)
    return atualizado
  },

  /**
   * O vínculo desta dentista com a Memed (`memed_prescritor`).
   *
   * Devolve `null` quando ainda não há registro — que é o estado normal antes
   * da Etapa 2. Não cria nada aqui: quem cria o vínculo é o cadastro do
   * prescritor, quando as chaves existirem. Ler não pode ter efeito colateral.
   */
  async obterVinculoMemed(profissionalId: string): Promise<any | null> {
    if (!profissionalId) return null
    try {
      const lista = await pb.collection('memed_prescritor').getList(1, 1, {
        filter: `profissional = "${profissionalId}"`,
      })
      return lista.items?.[0] || null
    } catch {
      // Coleção pode não existir em ambiente antigo, ou a conta não tem
      // permissão de leitura: em ambos os casos "não há vínculo" é verdade.
      return null
    }
  },
}
