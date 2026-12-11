import pb from '@/lib/pocketbase/client'
import { registrarLog } from '@/services/logsAuditoria'
import { tokenArquivo } from '@/lib/pacienteFoto'
import type { ExamePedido } from '@/lib/examesRadiografia'

/**
 * Pedidos de exame radiográfico (coleção pedidos_exame, migração 0090).
 *
 * O PDF é gerado no navegador (src/lib/examePdf.ts) e guardado no campo `pdf`
 * do próprio pedido — arquivo PROTEGIDO, como foto de paciente e anexos: só
 * abre com sessão autenticada (LGPD). O paciente de fora recebe o link
 * /p/{codigo_link}, servido pelo hook pedido_exame_link.js no backend.
 */

export type UrgenciaPedido = 'rotina' | 'urgente'

export type StatusPedidoExame = 'emitido' | 'enviado' | 'resultado_anexado'

export const ROTULO_STATUS_PEDIDO: Record<string, string> = {
  emitido: 'Emitido',
  enviado: 'Enviado ao paciente',
  resultado_anexado: 'Resultado anexado',
}

export interface PedidoExame {
  id: string
  paciente: string
  dentista: string
  exames: ExamePedido[]
  hipotese?: string
  urgencia?: UrgenciaPedido
  status?: StatusPedidoExame
  pdf?: string
  codigo_link?: string
  link_expira_em?: string
  anexo_resultado?: string
  resultado_em?: string
  envios?: number
  enviado_em?: string
  created?: string
  expand?: { dentista?: { name: string } }
}

export const pedidosExameService = {
  async listar(pacienteId: string): Promise<PedidoExame[]> {
    return await pb.collection('pedidos_exame').getFullList<PedidoExame>({
      // Exclusão lógica (mig 0098): pedido excluído some da lista, sem apagar
      // o registro do banco (rastro de quem/quando).
      filter: `paciente = "${pacienteId}" && excluida_em = ""`,
      expand: 'dentista',
      // Ordena por id, NÃO por created (correção de 10/12/2026): a coleção
      // nasceu sem os campos de sistema created/updated (migração 0090) e o
      // PocketBase devolvia 400 em sort=-created — o Promise.all do prontuário
      // rejeitava e a ficha de TODO paciente caía em "Paciente não encontrado".
      // `id` não depende de nenhum campo e desbloqueia antes da 0092.
      sort: '-id',
    })
  },

  async criar(data: {
    paciente: string
    dentista: string
    exames: ExamePedido[]
    hipotese?: string
    urgencia: UrgenciaPedido
  }): Promise<PedidoExame> {
    const criado = await pb.collection('pedidos_exame').create<PedidoExame>({
      paciente: data.paciente,
      dentista: data.dentista,
      exames: data.exames,
      hipotese: data.hipotese?.trim() || '',
      urgencia: data.urgencia,
      status: 'emitido',
    })
    // codigo_link e link_expira_em são preenchidos NO SERVIDOR pelo hook
    // pedido_exame_link.js ($security.randomString(28) — nunca no navegador).
    registrarLog(
      'criou',
      'prontuario',
      `Criou pedido de exame radiográfico (${data.exames.length} exame(s))`,
      criado.id,
    )
    return criado
  },

  /**
   * Guarda o PDF gerado no campo `pdf` do pedido (arquivo protegido, mesmo
   * padrão de receitas.pdf_assinado — ver receitasService.arquivarPdf).
   */
  async arquivarPdf(
    id: string,
    arquivo: { blob: Blob; nomeArquivo: string },
  ): Promise<PedidoExame> {
    const corpo = new FormData()
    corpo.append('pdf', arquivo.blob, arquivo.nomeArquivo)
    const atualizado = await pb.collection('pedidos_exame').update<PedidoExame>(id, corpo)
    registrarLog('editou', 'prontuario', 'Guardou o PDF do pedido de exame no prontuário', id)
    return atualizado
  },

  /** URL do PDF gravado, com token de sessão (arquivo protegido). */
  async urlPdf(pedido: Pick<PedidoExame, 'id' | 'pdf'>): Promise<string> {
    if (!pedido?.id || !pedido.pdf) return ''
    const token = await tokenArquivo()
    if (!token) return ''
    return pb.files.getURL({ id: pedido.id, collectionName: 'pedidos_exame' }, pedido.pdf, {
      token,
    })
  },

  /** Anexa o resultado do exame (upload) e muda o status do pedido. */
  async anexarResultado(id: string, arquivo: File): Promise<PedidoExame> {
    const corpo = new FormData()
    corpo.append('anexo_resultado', arquivo, arquivo.name)
    corpo.append('status', 'resultado_anexado')
    corpo.append('resultado_em', new Date().toISOString().replace('T', ' '))
    const atualizado = await pb.collection('pedidos_exame').update<PedidoExame>(id, corpo)
    registrarLog('editou', 'prontuario', 'Anexou o resultado do exame radiográfico', id)
    return atualizado
  },

  /** URL do resultado anexado, com token de sessão (arquivo protegido). */
  async urlAnexoResultado(pedido: Pick<PedidoExame, 'id' | 'anexo_resultado'>): Promise<string> {
    if (!pedido?.id || !pedido.anexo_resultado) return ''
    const token = await tokenArquivo()
    if (!token) return ''
    return pb.files.getURL(
      { id: pedido.id, collectionName: 'pedidos_exame' },
      pedido.anexo_resultado,
      { token },
    )
  },

  /**
   * Pede ao backend o código do link público (POST /backend/v1/pedidos-exame/
   * {id}/link, hook pedido_exame_link.js).
   *
   * O SERVIDOR sempre renova a validade para agora + 90 dias, mantendo o mesmo
   * código (correção de 10/12/2026): antes o prazo só era preenchido na
   * criação, então reenviar um pedido perto do vencimento entregava um link
   * que vencia no mesmo dia — ou já vencido.
   */
  async gerarLink(
    id: string,
  ): Promise<{ codigo: string; caminho: string; expira_em: string; envios?: number }> {
    return await pb.send(`/backend/v1/pedidos-exame/${id}/link`, { method: 'POST' })
  },

  /**
   * Marca o pedido como ENVIADO ao paciente (correção de 10/12/2026).
   *
   * Antes a tela chamava o link e não registrava nada: o pedido ficava
   * "emitido" para sempre e o contador de envios nunca subia, então não havia
   * como saber se o paciente já tinha recebido (nem quantas vezes).
   *
   * Grava enviado_em, soma 1 em `envios` e põe o status em 'enviado'.
   * `envios_atuais` vem do registro que a tela tem em memória; quando não vem,
   * busca o valor do servidor antes de somar (nunca zera o contador).
   */
  async marcarEnviado(id: string, enviosAtuais?: number): Promise<PedidoExame> {
    let base = enviosAtuais
    if (base === undefined || base === null || Number.isNaN(Number(base))) {
      try {
        const atual = await pb.collection('pedidos_exame').getOne<PedidoExame>(id)
        base = Number(atual?.envios) || 0
      } catch {
        base = 0
      }
    }
    const atualizado = await pb.collection('pedidos_exame').update<PedidoExame>(id, {
      enviado_em: new Date().toISOString().replace('T', ' '),
      envios: Number(base) + 1,
      status: 'enviado',
    })
    registrarLog('editou', 'prontuario', 'Marcou o pedido de exame como enviado ao paciente', id)
    return atualizado
  },

  /**
   * Editar pedido (mig 0098): muda exames/hipótese/urgência e grava o rastro
   * de quem/quando editou. O PDF é regenerado pela tela depois de editar.
   */
  async editar(
    id: string,
    dados: { exames: ExamePedido[]; hipotese?: string; urgencia?: UrgenciaPedido },
  ): Promise<PedidoExame> {
    const corpo: Record<string, unknown> = {
      exames: dados.exames,
      editada_em: new Date().toISOString(),
      editada_por: pb.authStore.record?.id || '',
    }
    if (dados.hipotese !== undefined) corpo.hipotese = dados.hipotese.trim() || ''
    if (dados.urgencia) corpo.urgencia = dados.urgencia
    const atualizado = await pb.collection('pedidos_exame').update<PedidoExame>(id, corpo)
    registrarLog(
      'editou',
      'prontuario',
      `Editou pedido de exame radiográfico (${dados.exames.length} exame(s))`,
      id,
    )
    return atualizado
  },

  /**
   * Excluir pedido — EXCLUSÃO LÓGICA (mig 0098): o registro (e o PDF) ficam no
   * banco com rastro de quem excluiu e quando; some só da lista da ficha.
   */
  async excluir(id: string): Promise<PedidoExame> {
    const atualizado = await pb.collection('pedidos_exame').update<PedidoExame>(id, {
      excluida_em: new Date().toISOString(),
      excluida_por: pb.authStore.record?.id || '',
    })
    registrarLog(
      'excluiu',
      'prontuario',
      'Excluiu pedido de exame (registro mantido com rastro)',
      id,
    )
    return atualizado
  },
}
