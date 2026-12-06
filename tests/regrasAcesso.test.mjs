// Espelho executável das REGRAS DE ACESSO do Odontomari, para o QA do projeto
// rodar de verdade (item Q1 do Plano de Correções Revisado — passo obrigatório
// antes da Fase 2).
//
// O que faz: importa o espelho real do esquema do servidor
// (src/lib/pocketbase/schema.json, gerado do PocketBase) e CONGELA o
// comportamento de cada regra para os perfis que existem no app: admin,
// recepção, conta de leitura (bots) e visitante sem login. Também confere, no
// código-fonte, os cuidados que não vivem numa regra SQL (token em todas as
// URLs de arquivo, exclusão de pacientes sem botão na tela).
//
// Rodar: node --test tests/   (ou node tests/regrasAcesso.test.mjs)
import { readFileSync, readdirSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'

// ---------- carregar o esquema real ----------

const caminhoSchema = new URL('../src/lib/pocketbase/schema.json', import.meta.url)
const bruto = JSON.parse(readFileSync(caminhoSchema, 'utf8'))
const colecoes = Array.isArray(bruto) ? bruto : (bruto.collections ?? bruto.collectionsList)
if (!Array.isArray(colecoes)) throw new Error('schema.json sem lista de coleções reconhecível')

const porNome = new Map(colecoes.map((c) => [c.name, c]))
function colecao(nome) {
  const c = porNome.get(nome)
  if (!c) throw new Error(`coleção esperada não encontrada no esquema: ${nome}`)
  return c
}
function regra(nomeColecao, operacao) {
  const regras = colecao(nomeColecao).apiRules ?? {}
  return regras[operacao] ?? null
}
function campoObrigatorio(nomeColecao, nomeCampo) {
  const campo = (colecao(nomeColecao).fields ?? []).find((f) => f.name === nomeCampo)
  return campo?.required === true
}

// ---------- avaliador das regras (mesma gramática do PocketBase) ----------
// Suporta: parênteses, && e ||, comparações = e !=, strings entre aspas
// simples, e as variáveis usadas nas regras do projeto (@request.auth.*,
// @request.body.*, id).

const DESCONHECIDO = Symbol('desconhecido')

function avaliarRegra(regraStr, contexto) {
  if (regraStr === null || regraStr === undefined || regraStr === '') return false
  const s = regraStr
  let pos = 0
  const pularEspacos = () => { while (pos < s.length && s[pos] === ' ') pos++ }
  function expressao() {
    let v = termo()
    pularEspacos()
    while (s.startsWith('||', pos)) { pos += 2; v = v || termo(); pularEspacos() }
    return v
  }
  function termo() {
    let v = fator()
    pularEspacos()
    while (s.startsWith('&&', pos)) { pos += 2; v = v && fator(); pularEspacos() }
    return v
  }
  function fator() {
    pularEspacos()
    if (s[pos] === '(') {
      pos++
      const v = expressao()
      pularEspacos()
      if (s[pos] === ')') pos++
      return v
    }
    return comparacao()
  }
  function comparacao() {
    pularEspacos()
    const esq = atomo()
    pularEspacos()
    let op
    if (s.startsWith('!=', pos)) { op = '!='; pos += 2 } else if (s[pos] === '=') { op = '='; pos += 1 } else {
      throw new Error(`operador inesperado em "${s.slice(pos)}" (regra: ${regraStr})`)
    }
    pularEspacos()
    const dir = atomo()
    if (esq === DESCONHECIDO || dir === DESCONHECIDO) return false
    return op === '=' ? esq === dir : esq !== dir
  }
  function atomo() {
    pularEspacos()
    if (s[pos] === "'") {
      pos++
      let v = ''
      while (pos < s.length && s[pos] !== "'") v += s[pos++]
      pos++
      return v
    }
    let nome = ''
    while (pos < s.length && /[A-Za-z0-9_@.:%]/.test(s[pos])) nome += s[pos++]
    if (nome === 'true') return true
    if (nome === 'false') return false
    if (nome in contexto) return contexto[nome]
    // @request.body.<campo>[:changed] sem valor simulado: tratado como
    // desconhecido (comparação vira falso) em vez de quebrar o teste.
    if (nome.startsWith('@request.body')) return DESCONHECIDO
    throw new Error(`variável não simulada "${nome}" na regra: ${regraStr}`)
  }
  const resultado = expressao()
  pularEspacos()
  if (pos !== s.length) throw new Error(`sobrou texto "${s.slice(pos)}" na regra: ${regraStr}`)
  return resultado
}

// ---------- sessões simuladas ----------

const ID_REGISTRO = 'registro-alvo-1'
function sessao(perfil) {
  const base = {
    id: ID_REGISTRO, // o registro sendo manipulado
    '@request.body.role:changed': false,
    '@request.body.role': 'recepcao',
    // estado "normal" dos campos da Fase 2 (o pedido comum não os mexe);
    // os testes que simulam alteração substituem só o que interessa
    '@request.auth.inativo': false,
    '@request.auth.pode_lancar_financeiro': false,
    '@request.body.pode_lancar_financeiro:changed': false,
    '@request.body.pode_lancar_financeiro': false,
    // campos de arquivamento do paciente (S2, migração 0063): o pedido comum
    // não os mexe; os testes de arquivamento substituem só o que interessa
    '@request.body.motivo_arquivamento:changed': false,
    '@request.body.arquivado_em:changed': false,
    '@request.body.arquivado_por:changed': false,
    '@request.body.motivo_arquivamento': '',
    '@request.body.arquivado_por': '',
  }
  if (perfil === 'anonimo') {
    base['@request.auth.id'] = ''
    base['@request.auth.role'] = ''
  } else {
    base['@request.auth.id'] = `usuario-${perfil}`
    base['@request.auth.role'] = perfil
  }
  return base
}
const PERFIS = ['admin', 'recepcao', 'leitura', 'anonimo']

function esperarPermitido(nomeColecao, operacao, perfisPermitidos, ctxExtra) {
  for (const perfil of PERFIS) {
    const ctx = { ...sessao(perfil), ...(ctxExtra?.[perfil] ?? {}) }
    const obtido = avaliarRegra(regra(nomeColecao, operacao), ctx)
    assert.equal(
      obtido,
      perfisPermitidos.includes(perfil),
      `${nomeColecao}.${operacao} com perfil ${perfil}: esperado ${perfisPermitidos.includes(perfil) ? 'PERMITIDO' : 'RECUSADO'}, obtido ${obtido ? 'PERMITIDO' : 'RECUSADO'} (regra: ${regra(nomeColecao, operacao)})`,
    )
  }
}

// ---------- 1. pacientes — exclusão suspensa (migração 0059) ----------

test('pacientes: exclusão recusada para QUALQUER perfil (arquivamento no lugar da exclusão — 0059/0063)', () => {
  esperarPermitido('pacientes', 'delete', [])
})

test('pacientes: leitura de todos os autenticados; visitante sem login recusado', () => {
  esperarPermitido('pacientes', 'list', ['admin', 'recepcao', 'leitura'])
  esperarPermitido('pacientes', 'view', ['admin', 'recepcao', 'leitura'])
})

test('pacientes: escrita comum de admin e recepção; conta de leitura e visitante recusados', () => {
  esperarPermitido('pacientes', 'create', ['admin', 'recepcao'])
  // edição comum (SEM tocar nos campos de arquivamento): admin e recepção
  esperarPermitido('pacientes', 'update', ['admin', 'recepcao'])
})

// ---------- 1.1 S2 — arquivamento de paciente (migração 0063) ----------

test('S2: os campos de arquivamento existem na coleção pacientes (migração 0063)', () => {
  const campos = colecao('pacientes').fields ?? []
  assert.ok(campos.some((f) => f.name === 'motivo_arquivamento'), 'campo motivo_arquivamento existe')
  assert.ok(campos.some((f) => f.name === 'arquivado_em'), 'campo arquivado_em existe')
  assert.ok(campos.some((f) => f.name === 'arquivado_por'), 'campo arquivado_por existe')

  // a migração também ampliou o log: arquivou/desarquivou são ações válidas
  const acoes = (colecao('logs_auditoria').fields ?? [])
    .find((f) => f.name === 'acao')
    ?.values ?? []
  assert.ok(acoes.includes('arquivou'), 'log aceita a ação "arquivou"')
  assert.ok(acoes.includes('desarquivou'), 'log aceita a ação "desarquivou"')
})

test('S2: ADMIN arquiva e desarquiva (update dos campos de arquivamento) — e continua editando o cadastro comum', () => {
  // arquivando: motivo, data e autor mudam juntos num único update
  const ctxArquivar = {
    ...sessao('admin'),
    '@request.body.motivo_arquivamento:changed': true,
    '@request.body.arquivado_em:changed': true,
    '@request.body.arquivado_por:changed': true,
  }
  assert.equal(avaliarRegra(regra('pacientes', 'update'), ctxArquivar), true, 'admin arquiva (motivo+data+autor)')

  // desarquivando: os campos voltam ao vazio, mas seguem "changed" no pedido
  const ctxDesarquivar = {
    ...sessao('admin'),
    '@request.body.motivo_arquivamento:changed': true,
    '@request.body.arquivado_em:changed': true,
    '@request.body.arquivado_por:changed': true,
    '@request.body.motivo_arquivamento': '',
    '@request.body.arquivado_por': '',
  }
  assert.equal(avaliarRegra(regra('pacientes', 'update'), ctxDesarquivar), true, 'admin desarquiva (campos voltam ao vazio)')

  // e o admin também edita o cadastro comum, sem tocar no arquivamento
  assert.equal(avaliarRegra(regra('pacientes', 'update'), sessao('admin')), true, 'admin edita o cadastro comum')
})

test('S2: RECEPÇÃO é RECUSADA ao tentar arquivar e ao desarquivar (só admin mexe no arquivamento)', () => {
  // tentando arquivar pela API: recusado
  const ctxArquivar = {
    ...sessao('recepcao'),
    '@request.body.motivo_arquivamento:changed': true,
    '@request.body.arquivado_em:changed': true,
    '@request.body.arquivado_por:changed': true,
  }
  assert.equal(
    avaliarRegra(regra('pacientes', 'update'), ctxArquivar),
    false,
    'recepção não pode arquivar paciente (nem pela interface de programação)',
  )

  // tentando desarquivar pela API: recusado
  const ctxDesarquivar = {
    ...sessao('recepcao'),
    '@request.body.motivo_arquivamento:changed': true,
    '@request.body.arquivado_em:changed': true,
    '@request.body.arquivado_por:changed': true,
    '@request.body.motivo_arquivamento': '',
    '@request.body.arquivado_por': '',
  }
  assert.equal(
    avaliarRegra(regra('pacientes', 'update'), ctxDesarquivar),
    false,
    'recepção não pode desarquivar paciente',
  )
})

test('S2: conta de leitura e visitante sem login são recusados ao arquivar', () => {
  const ctxArquivamento = {
    '@request.body.motivo_arquivamento:changed': true,
    '@request.body.arquivado_em:changed': true,
    '@request.body.arquivado_por:changed': true,
  }
  assert.equal(
    avaliarRegra(regra('pacientes', 'update'), { ...sessao('leitura'), ...ctxArquivamento }),
    false,
    'conta de leitura não arquiva paciente',
  )
  assert.equal(
    avaliarRegra(regra('pacientes', 'update'), { ...sessao('anonimo'), ...ctxArquivamento }),
    false,
    'visitante sem login não arquiva paciente',
  )
})

test('S2: exclusão de paciente recusada para admin, recepção, leitura e visitante — em NENHUM perfil a exclusão existe', () => {
  for (const perfil of PERFIS) {
    assert.equal(
      avaliarRegra(regra('pacientes', 'delete'), sessao(perfil)),
      false,
      `${perfil} não pode excluir paciente (arquivamento é o caminho, migração 0059/0063)`,
    )
  }
  // e a regra é a impossível por construção, não por acaso
  assert.equal(regra('pacientes', 'delete'), "id = ''", 'regra de exclusão segue a impossível (id = vazio)')
})

test('pacientes: nome e os dados clínicos são campos obrigatórios (prontuário exige paciente)', () => {
  assert.equal(campoObrigatorio('pacientes', 'nome'), true, 'paciente precisa de nome')
})

// ---------- 2. agenda e documentos clínicos ----------

test('consultas: recepção e admin criam/editam/excluem (decisão da clínica); leitura e visitante recusados', () => {
  esperarPermitido('consultas', 'create', ['admin', 'recepcao'])
  esperarPermitido('consultas', 'update', ['admin', 'recepcao'])
  esperarPermitido('consultas', 'delete', ['admin', 'recepcao'])
  esperarPermitido('consultas', 'list', ['admin', 'recepcao', 'leitura'])
})

test('prontuários: escrita SOMENTE admin (recepção, leitura e visitante recusados); leitura aberta a autenticados', () => {
  esperarPermitido('prontuarios', 'create', ['admin'])
  esperarPermitido('prontuarios', 'update', ['admin'])
  esperarPermitido('prontuarios', 'delete', ['admin'])
  esperarPermitido('prontuarios', 'list', ['admin', 'recepcao', 'leitura'])
  esperarPermitido('prontuarios', 'view', ['admin', 'recepcao', 'leitura'])
})

test('anamneses (C1): escrita SOMENTE admin; leitura só admin e recepção (conta de leitura e visitante recusados)', () => {
  esperarPermitido('anamneses', 'create', ['admin'])
  esperarPermitido('anamneses', 'update', ['admin'])
  esperarPermitido('anamneses', 'delete', ['admin'])
  esperarPermitido('anamneses', 'list', ['admin', 'recepcao'])
  esperarPermitido('anamneses', 'view', ['admin', 'recepcao'])
})

test('anexos (radiografias, fotos e PDFs do prontuário): escrita SOMENTE admin; leitura a autenticados', () => {
  esperarPermitido('anexos', 'create', ['admin'])
  esperarPermitido('anexos', 'update', ['admin'])
  esperarPermitido('anexos', 'delete', ['admin'])
  esperarPermitido('anexos', 'list', ['admin', 'recepcao', 'leitura'])
})

test('anexos: registro sem arquivo é recusado no servidor (campo obrigatório)', () => {
  assert.equal(campoObrigatorio('anexos', 'arquivo'), true, 'anexo precisa do arquivo')
  assert.equal(campoObrigatorio('anexos', 'data'), true, 'anexo precisa da data')
})

// ---------- 3. usuários — perfis e campo a campo ----------

test('usuários: criar conta é exclusividade do admin (leitura e visitante recusados)', () => {
  esperarPermitido('users', 'create', ['admin'])
})

test('usuários: recepção NÃO pode mudar o próprio perfil de acesso pela API (campo a campo de hoje)', () => {
  // a própria recepção editando o próprio cadastro, SEM tentar mudar o papel:
  // permitido (comportamento atual documentado no plano, item S8)
  esperarPermitido('users', 'update', ['admin', 'recepcao'], {
    recepcao: { id: 'usuario-recepcao', '@request.auth.id': 'usuario-recepcao' },
    admin: { id: ID_REGISTRO },
    leitura: { id: 'usuario-leitura', '@request.auth.id': 'usuario-leitura' },
  })
  // a própria recepção tentando mudar o PRÓPRIO papel pela API: recusado
  const ctx = {
    ...sessao('recepcao'),
    id: 'usuario-recepcao',
    '@request.auth.id': 'usuario-recepcao',
    '@request.body.role:changed': true,
  }
  assert.equal(
    avaliarRegra(regra('users', 'update'), ctx),
    false,
    'recepção não pode alterar o próprio perfil de acesso (papel) pela API',
  )
})

test('usuários: conta de leitura é RECUSADA em qualquer escrita, inclusive no próprio cadastro', () => {
  const ctxProprio = {
    ...sessao('leitura'),
    id: 'usuario-leitura',
    '@request.auth.id': 'usuario-leitura',
  }
  assert.equal(avaliarRegra(regra('users', 'update'), ctxProprio), false, 'leitura não edita o próprio cadastro')
  assert.equal(avaliarRegra(regra('users', 'delete'), ctxProprio), false, 'leitura não exclui nada')
  assert.equal(avaliarRegra(regra('users', 'create'), ctxProprio), false, 'leitura não cria conta')
  // a conta de leitura também não consegue se elevar a outro perfil
  const ctxElevacao = { ...ctxProprio, '@request.body.role:changed': true, '@request.body.role': 'admin' }
  assert.equal(
    avaliarRegra(regra('users', 'update'), ctxElevacao),
    false,
    'conta de leitura não consegue alterar o próprio perfil pela API',
  )
})

test('usuários: admin edita e exclui qualquer conta; recepção exclui só a própria (S8, documentado)', () => {
  assert.equal(avaliarRegra(regra('users', 'update'), sessao('admin')), true, 'admin edita qualquer conta')
  assert.equal(avaliarRegra(regra('users', 'delete'), sessao('admin')), true, 'admin exclui qualquer conta')
  const ctxRecepcaoOutra = { ...sessao('recepcao'), id: ID_REGISTRO }
  assert.equal(
    avaliarRegra(regra('users', 'delete'), ctxRecepcaoOutra),
    false,
    'recepção não exclui conta de outro',
  )
})

test('usuários: o flag "Pode lançar no financeiro" existe e SÓ o admin altera — nem a própria recepção (Fase 2, campo a campo)', () => {
  // o campo existe no esquema (criado pela migração 0060)
  const campoFlag = (colecao('users').fields ?? []).find((f) => f.name === 'pode_lancar_financeiro')
  assert.ok(campoFlag, 'campo pode_lancar_financeiro criado na coleção users')
  assert.equal(campoFlag.type, 'bool', 'a flag é um booleano')

  // a própria recepção tentando LIGAR/DESLIGAR a própria flag pela API: recusado
  const ctxPropria = {
    ...sessao('recepcao'),
    id: 'usuario-recepcao',
    '@request.auth.id': 'usuario-recepcao',
    '@request.body.pode_lancar_financeiro:changed': true,
  }
  assert.equal(
    avaliarRegra(regra('users', 'update'), ctxPropria),
    false,
    'recepção não pode alterar a própria flag (nem pela API)',
  )

  // a própria recepção tentando mudar a flag de OUTRO usuário: recusado
  const ctxOutro = { ...sessao('recepcao'), '@request.body.pode_lancar_financeiro:changed': true }
  assert.equal(
    avaliarRegra(regra('users', 'update'), ctxOutro),
    false,
    'recepção não pode alterar a flag de outro usuário',
  )

  // o admin altera a flag de qualquer conta (inclusive a dele): permitido
  const ctxAdmin = { ...sessao('admin'), '@request.body.pode_lancar_financeiro:changed': true }
  assert.equal(avaliarRegra(regra('users', 'update'), ctxAdmin), true, 'admin altera a flag de qualquer usuário')

  // a conta de leitura não altera nada, nem a própria flag
  const ctxLeitura = {
    ...sessao('leitura'),
    id: 'usuario-leitura',
    '@request.auth.id': 'usuario-leitura',
    '@request.body.pode_lancar_financeiro:changed': true,
  }
  assert.equal(avaliarRegra(regra('users', 'update'), ctxLeitura), false, 'leitura não altera a própria flag')

  // conta nova não nasce com a flag ligada, mesmo que o pedido peça
  const ctxCriar = { ...sessao('admin'), '@request.body.pode_lancar_financeiro': true }
  assert.equal(avaliarRegra(regra('users', 'create'), ctxCriar), false, 'conta nova não nasce com a flag ligada')
  const ctxCriarOk = { ...sessao('admin'), '@request.body.pode_lancar_financeiro': false }
  assert.equal(avaliarRegra(regra('users', 'create'), ctxCriarOk), true, 'admin cria conta sem a flag ligada')
})

// ---------- 4. financeiro (S5 fechado na Fase 2: escrita pela flag por usuário) ----------

const COLECOES_FINANCEIRO = [
  'financeiro_areas_receita',
  'financeiro_receitas',
  'financeiro_parcelas',
  'financeiro_categorias_despesa',
  'financeiro_despesas',
  'financeiro_parcelas_despesa',
]

test('financeiro: visitante sem login é recusado em tudo (todas as coleções)', () => {
  for (const nome of COLECOES_FINANCEIRO) {
    for (const operacao of ['list', 'view', 'create', 'update', 'delete']) {
      assert.equal(
        avaliarRegra(regra(nome, operacao), sessao('anonimo')),
        false,
        `${nome}.${operacao} deve recusar visitante sem login`,
      )
    }
  }
})

test('financeiro (C1): lançamento/edição só de ADMIN ou de recepção COM a flag; conta de leitura e visitante recusados (Fase 2)', () => {
  for (const nome of COLECOES_FINANCEIRO) {
    esperarPermitido(nome, 'list', ['admin', 'recepcao'])
    esperarPermitido(nome, 'view', ['admin', 'recepcao'])
    esperarPermitido(nome, 'create', ['admin'])
    esperarPermitido(nome, 'update', ['admin'])
    esperarPermitido(nome, 'delete', ['admin'])
  }
})

test('financeiro: recepção SEM a flag é recusada ao lançar/baixar; COM a flag ligada é aceita', () => {
  for (const nome of COLECOES_FINANCEIRO) {
    assert.equal(
      avaliarRegra(regra(nome, 'create'), sessao('recepcao')),
      false,
      `${nome}.create recusa recepção sem a flag (flag desligada)`,
    )
    assert.equal(
      avaliarRegra(regra(nome, 'update'), sessao('recepcao')),
      false,
      `${nome}.update recusa recepção sem a flag (flag desligada)`,
    )
    const comFlag = { ...sessao('recepcao'), '@request.auth.pode_lancar_financeiro': true }
    assert.equal(avaliarRegra(regra(nome, 'create'), comFlag), true, `${nome}.create aceita recepção com a flag`)
    assert.equal(avaliarRegra(regra(nome, 'update'), comFlag), true, `${nome}.update aceita recepção com a flag`)
  }
})

// ---------- 5. logs de auditoria (S4 — cenário do auditor) ----------

test('logs de auditoria: ninguém altera nem exclui log (regras inexistentes = recusado)', () => {
  assert.equal(regra('logs_auditoria', 'update'), null, 'alterar log deve ser impossível (regra nula)')
  assert.equal(regra('logs_auditoria', 'delete'), null, 'excluir log deve ser impossível (regra nula)')
  for (const perfil of PERFIS) {
    assert.equal(
      avaliarRegra(regra('logs_auditoria', 'update'), sessao(perfil)),
      false,
      `${perfil} não pode alterar log (regra nula)`,
    )
    assert.equal(
      avaliarRegra(regra('logs_auditoria', 'delete'), sessao(perfil)),
      false,
      `${perfil} não pode excluir log (regra nula)`,
    )
  }
})

test('logs de auditoria: leitura dos logs SOMENTE admin (recepção, leitura e visitante recusados)', () => {
  esperarPermitido('logs_auditoria', 'list', ['admin'])
  esperarPermitido('logs_auditoria', 'view', ['admin'])
})

test('S4: log de auditoria do FINANCEIRO nasce no SERVIDOR (hook pocketbase/hooks/auditoria_financeiro.js)', () => {
  const hook = lerFonte('pocketbase/hooks/auditoria_financeiro.js')

  // cobre TODAS as coleções financeiro_*, nas três operações de escrita
  for (const nome of COLECOES_FINANCEIRO) {
    assert.match(hook, new RegExp(nome), `o hook cita a coleção ${nome}`)
  }
  for (const registrar of ['onRecordCreateRequest', 'onRecordUpdateRequest', 'onRecordDeleteRequest']) {
    assert.match(hook, new RegExp(registrar), `o hook registra ${registrar} (criar/editar/baixar/excluir)`)
  }

  // o log diz quem fez (usuário, papel) e o que mudou
  assert.match(hook, /usuario_id/, 'o log guarda o id do usuário')
  assert.match(hook, /usuario_nome/, 'o log guarda o nome do usuário')
  assert.match(hook, /'papel', usuario\.papel/, 'o log guarda o papel de quem fez')
  assert.match(hook, /camposAlterados/, 'o log descreve o que mudou (campo: antes → depois)')

  // ações específicas de baixa: baixou / desfez_baixa / recusou
  assert.match(hook, /'baixou'/, 'a baixa de parcela tem ação própria (baixou)')
  assert.match(hook, /'desfez_baixa'/, 'desfazer baixa tem ação própria (desfez_baixa)')
  assert.match(hook, /'recusou'/, 'a tentativa negada é registrada (recusou)')
  assert.match(hook, /recusa_financeiro/, 'a entidade da recusa existe no log')

  // a RECUSA é replicada (regras da migração 0061 dentro do hook): PocketBase
  // valida as regras ANTES de disparar onRecordCreateRequest, então uma escrita
  // negada nunca chega ao hook pelo e.next() — checagem precisa ser própria
  assert.match(hook, /motivoRecusa/, 'o hook replica a checagem das regras 0061')
  assert.match(hook, /pode_lancar_financeiro/, 'a recusa olha a flag "Pode lançar no financeiro"')
  assert.match(hook, /inativo/, 'a recusa também cobre conta desativada')

  // exigência da JSVM (goja): callbacks são serializados — helpers no topo do
  // arquivo não existem dentro do callback (foi o "Hook scoping" que recusou o
  // deploy anterior). Os helpers têm de viver dentro de cada callback.
  assert.match(hook, /HELPERS_AUDITORIA_FINANCEIRO/, 'helpers definidos como texto injetado')
  assert.match(hook, /hookFonte\(/, 'cada callback recebe os helpers inline')
})

test('S4: o log do financeiro é append-only pela API (ninguém edita nem apaga log) e leitura só admin', () => {
  assert.equal(regra('logs_auditoria', 'update'), null, 'update de log continua nulo')
  assert.equal(regra('logs_auditoria', 'delete'), null, 'delete de log continua nulo')
  esperarPermitido('logs_auditoria', 'list', ['admin'])
  // create continua aberto a usuários logados não-bots: é o canal do registrarLog
  // do frontend para as entidades NÃO-financeiro (paciente, consulta, ...);
  // o log do FINANCEIRO agora é gravado pelo hook do servidor
  esperarPermitido('logs_auditoria', 'create', ['admin', 'recepcao'])
})

// ---------- 6. migrações do plano (0058, 0059, 0060 e 0061) ----------

function lerMigracao(prefixo) {
  const pasta = new URL('../pocketbase/migrations/', import.meta.url)
  const nome = readdirSync(pasta).find((f) => f.startsWith(prefixo))
  if (!nome) throw new Error(`migração ${prefixo} não encontrada em pocketbase/migrations/`)
  return { nome, conteudo: readFileSync(new URL(`../pocketbase/migrations/${nome}`, import.meta.url), 'utf8') }
}

test('migração 0058: marca os arquivos de pacientes (foto) e anexos (arquivo) como protegidos (sem link aberto)', () => {
  const { nome, conteudo } = lerMigracao('0058')
  assert.match(conteudo, /protected/i, `${nome} deve conter a marcação de arquivo protegido`)
  assert.match(conteudo, /pacientes/, `${nome} deve citar a coleção de pacientes`)
  assert.match(conteudo, /anexos/, `${nome} deve citar a coleção de anexos`)
})

test('migração 0059: fecha a exclusão de pacientes no servidor (regra impossível — S2)', () => {
  const { nome, conteudo } = lerMigracao('0059')
  assert.match(conteudo, /pacientes/, `${nome} deve citar a coleção de pacientes`)
  assert.match(conteudo, /delete/i, `${nome} deve alterar a regra de exclusão`)
  // e a regra resultante no esquema real é a impossível:
  assert.equal(regra('pacientes', 'delete'), "id = ''", 'regra de exclusão de pacientes deve ser a impossível (id = vazio)')
})

test('migração 0060: cria o flag "Pode lançar no financeiro" e liga para os usuários atuais', () => {
  const { nome, conteudo } = lerMigracao('0060')
  assert.match(conteudo, /pode_lancar_financeiro/, `${nome} cria o campo da flag`)
  assert.match(conteudo, /BoolField/, `${nome} cria o campo como booleano`)
  assert.match(conteudo, /set\(CAMPO, true\)/, `${nome} liga a flag dos usuários existentes`)
  assert.ok(
    (colecao('users').fields ?? []).some((f) => f.name === 'pode_lancar_financeiro'),
    'campo da flag presente no esquema real',
  )
})

test('migração 0061: escrita do financeiro travada no servidor (admin, ou recepção com a flag)', () => {
  const { nome, conteudo } = lerMigracao('0061')
  assert.match(conteudo, /pode_lancar_financeiro/, `${nome} trava a escrita pela flag`)
  const esperadoEscrita =
    "@request.auth.id != '' && @request.auth.inativo != true && ( @request.auth.role = 'admin' || (@request.auth.role = 'recepcao' && @request.auth.pode_lancar_financeiro = true) )"
  const esperadoExclusao =
    "@request.auth.id != '' && @request.auth.inativo != true && @request.auth.role = 'admin'"
  for (const nomeFin of COLECOES_FINANCEIRO) {
    assert.equal(regra(nomeFin, 'create'), esperadoEscrita, `${nomeFin}.create aceita só admin/recepção com flag`)
    assert.equal(regra(nomeFin, 'update'), esperadoEscrita, `${nomeFin}.update aceita só admin/recepção com flag`)
    assert.equal(regra(nomeFin, 'delete'), esperadoExclusao, `${nomeFin}.delete continua só admin`)
  }
  // e a regra do users.update trava a flag campo a campo:
  assert.match(
    regra('users', 'update') ?? '',
    /pode_lancar_financeiro:changed = false/,
    'users.update só deixa a recepção editar o cadastro se a flag não mudou',
  )
})

test('migração 0063: campos de arquivamento + regra campo a campo (só admin arquiva; exclusão segue fechada)', () => {
  const { nome, conteudo } = lerMigracao('0063')
  assert.match(conteudo, /motivo_arquivamento/, `${nome} cria o campo do motivo`)
  assert.match(conteudo, /arquivado_em/, `${nome} cria o campo da data`)
  assert.match(conteudo, /arquivado_por/, `${nome} cria o campo do autor`)
  assert.match(conteudo, /arquivou/, `${nome} ampliou o log com "arquivou"/"desarquivou"`)

  // e as regras resultantes no esquema REAL são as do S2:
  const esperadoUpdate =
    "(@request.auth.role != 'leitura') && ( (@request.auth.id != '' && @request.body.motivo_arquivamento:changed = false && @request.body.arquivado_em:changed = false && @request.body.arquivado_por:changed = false) || (@request.auth.role = 'admin') )"
  assert.equal(regra('pacientes', 'update'), esperadoUpdate, 'update campo a campo: recepção só edita o cadastro comum')
  assert.equal(regra('pacientes', 'delete'), "id = ''", 'exclusão segue impossível (id = vazio)')
})

// ---------- 7. cuidados que não vivem numa regra SQL (código do app) ----------

function lerFonte(caminho) {
  return readFileSync(new URL(`../${caminho}`, import.meta.url), 'utf8')
}

test('fotos e anexos: TODA URL de arquivo do app passa pelo token autenticado (S3, migração 0058)', () => {
  const conteudo = lerFonte('src/lib/pacienteFoto.ts')
  assert.match(conteudo, /urlArquivoProtegido/, 'o auxiliar de URL protegida existe')
  assert.match(conteudo, /tokenArquivo/, 'o auxiliar pede token da sessão')

  // nenhuma tela pode montar URL de arquivo direto (getfile sem token):
  // a busca em TODO o código-fonte por "api/files" (link direto, sem token)
  // não pode achar nada — todo acesso a arquivo vivo em src/ passa pelo
  // auxiliar de URL protegida
  const arquivosFonte = ['src']
  const pilha = [...arquivosFonte]
  while (pilha.length) {
    const atual = pilha.pop()
    for (const entrada of readdirSync(new URL(`../${atual}`, import.meta.url), { withFileTypes: true })) {
      const caminho = `${atual}/${entrada.name}`
      if (entrada.isDirectory()) { pilha.push(caminho); continue }
      if (!/\.(ts|tsx)$/.test(entrada.name)) continue
      const texto = lerFonte(caminho)
      assert.doesNotMatch(
        texto,
        /api\/files\//,
        `${caminho} monta link direto de arquivo (sem token) — use urlArquivoProtegido`,
      )
    }
  }
})

test('S2 na tela: exclusão não existe (sem botão/sem função) e o aviso fala em arquivamento', () => {
  const texto = lerFonte('src/pages/Pacientes.tsx')
  assert.match(texto, /AVISO_EXCLUSAO_SUSPENSA/, 'a tela de pacientes segue com o aviso no lugar do excluir')
  assert.doesNotMatch(texto, /excluirPaciente\(/, 'não existe função de excluir paciente chamada pela tela')
  assert.match(texto, /arquivado/, 'a tela tem o fluxo de arquivados (aba do S2)')

  // o diálogo do S2: motivo OBRIGATÓRIO, com sugestões, e confirmação digitando o nome
  const dialogo = lerFonte('src/components/pacientes/DialogArquivarPaciente.tsx')
  assert.match(dialogo, /SUGESTOES_MOTIVO/, 'o diálogo traz sugestões de motivo')
  assert.match(dialogo, /podeConfirmar/, 'o diálogo só confirma com o motivo e a confirmação válidos')
  assert.doesNotMatch(dialogo, /delete\(/, 'o diálogo de arquivar não chama exclusão nenhuma')
})

test('S2 no service: arquivar/desarquivar gravam motivo+data+autor, logam e a exclusão lança erro explicativo', () => {
  const servico = lerFonte('src/services/clinica.ts')
  assert.match(servico, /motivo_arquivamento: motivo\.trim\(\)/, 'o motivo gravado é o digitado')
  assert.match(servico, /arquivado_em: new Date\(\)\.toISOString\(\)/, 'a data do arquivamento é gravada')
  assert.match(servico, /arquivado_por: pb\.authStore\.record\?\.name/, 'o nome de quem arquivou é gravado')
  assert.match(servico, /'arquivou'/, 'a ação de arquivar é logada')
  assert.match(servico, /'desarquivou'/, 'a ação de desarquivar é logada')
  assert.match(servico, /motivo_arquivamento: ''/, 'desarquivar zera o motivo')
  // exclusão não existe mais: o método recusa com mensagem clara (nada é apagado)
  assert.match(
    servico,
    /A exclusão de pacientes não existe mais/,
    'pacientesService.delete lança erro explicativo em vez de apagar',
  )
  // arquivados saem das listas comuns: filtro de motivo vazio na busca e na lista
  assert.match(servico, /motivo_arquivamento = ""/, 'a busca/lista comum exclui os arquivados')
})

// ---------- 7.1 C2 — unificação das contas a receber (migração 0064) ----------

test('C2: contas_receber está CONGELADA — leitura só admin/recepção (C1/S5, migração 0068) e escrita impossível (regras nulas) para os 4 perfis', () => {
  // o sistema antigo segue consultável (histórico) por admin/recepção, mas
  // ninguém cria, edita ou exclui — as regras de escrita são nulas por
  // construção; a leitura foi restrita pelo C1/S5 (0068)
  esperarPermitido('contas_receber', 'list', ['admin', 'recepcao'])
  esperarPermitido('contas_receber', 'view', ['admin', 'recepcao'])
  assert.equal(regra('contas_receber', 'create'), null, 'create de contas_receber deve ser nulo (congelada)')
  assert.equal(regra('contas_receber', 'update'), null, 'update de contas_receber deve ser nulo (congelada)')
  assert.equal(regra('contas_receber', 'delete'), null, 'delete de contas_receber deve ser nulo (congelada)')
  for (const perfil of PERFIS) {
    for (const operacao of ['create', 'update', 'delete']) {
      assert.equal(
        avaliarRegra(regra('contas_receber', operacao), sessao(perfil)),
        false,
        `contas_receber.${operacao} recusa ${perfil} (sistema antigo congelado na migração 0064)`,
      )
    }
  }
})

test('C2: financeiro_parcelas tem EXATAMENTE os 4 campos de recibo da migração 0064 (sem recibo_data/paciente/por)', () => {
  const nomes = (colecao('financeiro_parcelas').fields ?? []).map((f) => f.name)
  for (const esperado of ['recibo_emitido', 'recibo_emitido_em', 'recibo_numero', 'recibo_marcado_por']) {
    assert.ok(nomes.includes(esperado), `campo ${esperado} existe em financeiro_parcelas`)
  }
  // nada além dos 4: qualquer outro recibo_* é inventário e não existe no banco
  const extras = nomes.filter((n) => n.startsWith('recibo_') && !['recibo_emitido', 'recibo_emitido_em', 'recibo_numero', 'recibo_marcado_por'].includes(n))
  assert.deepEqual(extras, [], 'nenhum campo recibo_* além dos 4 oficiais')
  // nem os campos do sistema antigo repetidos dentro da parcela
  assert.ok(!nomes.includes('recibo_data'), 'não existe recibo_data (campo do sistema antigo)')
  assert.ok(!nomes.includes('recibo_paciente'), 'não existe recibo_paciente (campo do sistema antigo)')
  assert.ok(!nomes.includes('recibo_por'), 'não existe recibo_por (campo do sistema antigo)')
})

test('C2: a tela de Recibos lê as PARCELAS do sistema único (não toca mais em contasReceberService)', () => {
  const tela = lerFonte('src/pages/Recibos.tsx')
  assert.doesNotMatch(tela, /contasReceberService/, 'a tela não usa mais o service do sistema antigo')
  assert.doesNotMatch(tela, /ContaReceber/, 'a tela não usa mais o tipo do sistema antigo')
  assert.doesNotMatch(tela, /Registrar pagamento/, 'não há card de registrar pagamento (baixa é no Financeiro)')
  assert.match(tela, /parcelasService\.getAll/, 'a tela lê as parcelas do sistema único')
  assert.match(tela, /parcelasService\.marcarRecibo/, 'marcar recibo grava na parcela (4 campos reais)')
  assert.match(tela, /parcelasService\.desmarcarRecibo/, 'desmarcar recibo zera os 4 campos')

  // o service grava EXATAMENTE os 4 campos reais (nem um a mais, nem um a menos)
  const service = lerFonte('src/services/financeiro.ts')
  assert.match(service, /recibo_emitido: true/, 'marcarRecibo liga o flag')
  assert.match(service, /recibo_emitido_em:/, 'marcarRecibo grava a data')
  assert.match(service, /recibo_numero:/, 'marcarRecibo grava o número')
  assert.match(service, /recibo_marcado_por:/, 'marcarRecibo grava quem marcou')
  assert.doesNotMatch(service, /recibo_data|recibo_paciente|recibo_por[^\w]/, 'nenhum campo de recibo inventado no service')
})

// ---------- 7.2 C1/S5 — alinhamento de permissões (migração 0068; 0065 no-op) ----------

// A 0065 saiu com `async function migrate(db)` (sombra da global) e nunca rodou:
// consta aplicada, mas nada gravou. Virou no-op documentado; o conteúdo
// corrigido é a 0068 (migrate((app) => ...), convenção da 0064).

const LEITURA_AUTENTICADA = "@request.auth.id != ''"
const ESCRITA_ADMIN_RECEPCAO =
  "@request.auth.id != '' && @request.auth.inativo != true && ( @request.auth.role = 'admin' || @request.auth.role = 'recepcao' )"
const ESCRITA_ADMIN =
  "@request.auth.id != '' && @request.auth.inativo != true && @request.auth.role = 'admin'"
const LEITURA_CLINICA =
  "@request.auth.id != '' && @request.auth.inativo != true && ( @request.auth.role = 'admin' || @request.auth.role = 'recepcao' )"
const ESCRITA_FINANCEIRO =
  "@request.auth.id != '' && @request.auth.inativo != true && ( @request.auth.role = 'admin' || (@request.auth.role = 'recepcao' && @request.auth.pode_lancar_financeiro = true) )"

test('C1/S5: migração 0068 existe e usa migrate((app) => ...) com app.findCollectionByNameOrId (lição da 0065)', () => {
  const { nome, conteudo } = lerMigracao('0068')
  assert.match(nome, /0068_c1_s5_alinhamento_permissoes/, `nome da migração nova: ${nome}`)
  assert.match(conteudo, /migrate\(\s*\(?app\)?\s*=>/, 'usa a global migrate com callback de app')
  assert.doesNotMatch(conteudo, /async function migrate/, 'não redefine a global migrate (bug da 0065)')
  assert.doesNotMatch(conteudo, /db\.findCollectionByNameOrId/, 'não usa db.findCollectionByNameOrId')
  assert.match(conteudo, /app\.findCollectionByNameOrId/, 'segue a convenção da 0064')
  assert.match(conteudo, /app\.save\(col\)/, 'grava com app.save')
  // idempotência: só grava quando algo diverge
  assert.match(conteudo, /mudou/, 'só salva quando a regra diverge (idempotente)')
})

test('C1/S5 (0065): a migração antiga é NO-OP documentado — não executa regra nenhuma', () => {
  const { nome, conteudo } = lerMigracao('0065')
  assert.match(nome, /0065_c1_s5_alinhamento_permissoes/, `nome da 0065: ${nome}`)
  assert.match(conteudo, /async function migrate/, 'mantém o bug original documentado')
  assert.doesNotMatch(conteudo, /migrate\(\s*\(?app\)?\s*=>/, 'nunca chama a migrate real (no-op)')
})

test('C1: leitura de TODAS as coleções financeiro_* é só admin/recepção (conta de leitura e visitante recusados)', () => {
  for (const nome of COLECOES_FINANCEIRO) {
    assert.equal(regra(nome, 'list'), LEITURA_CLINICA, `${nome}.list segue restrita`)
    assert.equal(regra(nome, 'view'), LEITURA_CLINICA, `${nome}.view segue restrita`)
    esperarPermitido(nome, 'list', ['admin', 'recepcao'])
    esperarPermitido(nome, 'view', ['admin', 'recepcao'])
  }
})

test('C1: escrita financeiro no formato campo a campo da 0061 — leitura e conta desativada recusadas', () => {
  for (const nome of COLECOES_FINANCEIRO) {
    assert.equal(regra(nome, 'create'), ESCRITA_FINANCEIRO, `${nome}.create campo a campo (0061)`)
    assert.equal(regra(nome, 'update'), ESCRITA_FINANCEIRO, `${nome}.update campo a campo (0061)`)
    assert.equal(regra(nome, 'delete'), ESCRITA_ADMIN, `${nome}.delete só admin`)
    esperarPermitido(nome, 'create', ['admin'])
    esperarPermitido(nome, 'update', ['admin'])
    esperarPermitido(nome, 'delete', ['admin'])
  }
})

test('C1: anamneses — leitura só admin/recepção; escrita só admin, sem conta de leitura e respeitando inativo', () => {
  assert.equal(regra('anamneses', 'list'), LEITURA_CLINICA, 'anamneses.list restrita')
  assert.equal(regra('anamneses', 'view'), LEITURA_CLINICA, 'anamneses.view restrita')
  assert.equal(regra('anamneses', 'create'), ESCRITA_ADMIN, 'anamneses.create campo a campo')
  assert.equal(regra('anamneses', 'update'), ESCRITA_ADMIN, 'anamneses.update campo a campo')
  assert.equal(regra('anamneses', 'delete'), ESCRITA_ADMIN, 'anamneses.delete campo a campo')
  esperarPermitido('anamneses', 'list', ['admin', 'recepcao'])
  esperarPermitido('anamneses', 'view', ['admin', 'recepcao'])
  esperarPermitido('anamneses', 'create', ['admin'])
  esperarPermitido('anamneses', 'update', ['admin'])
  esperarPermitido('anamneses', 'delete', ['admin'])
})

test('S5: contas desativadas (inativo) são recusadas na leitura clínica e em toda escrita', () => {
  const ctxInativo = (nome, op) => ({
    ...sessao('admin'),
    '@request.auth.inativo': true,
  })
  for (const nome of [...COLECOES_FINANCEIRO, 'anamneses', 'orcamentos', 'consultas', 'bloqueios_agenda']) {
    for (const op of ['list', 'view', 'create', 'update', 'delete']) {
      assert.equal(
        avaliarRegra(regra(nome, op), ctxInativo(nome, op)),
        false,
        `${nome}.${op} recusa conta desativada (inativo)`,
      )
    }
  }
})

test('S5: orcamentos no formato campo a campo da 0061 — escrita de admin/recepção, sem conta de leitura; exclusão só admin', () => {
  assert.equal(regra('orcamentos', 'create'), ESCRITA_ADMIN_RECEPCAO, 'orcamentos.create campo a campo')
  assert.equal(regra('orcamentos', 'update'), ESCRITA_ADMIN_RECEPCAO, 'orcamentos.update campo a campo')
  assert.equal(regra('orcamentos', 'delete'), ESCRITA_ADMIN, 'orcamentos.delete só admin')
  esperarPermitido('orcamentos', 'create', ['admin', 'recepcao'])
  esperarPermitido('orcamentos', 'update', ['admin', 'recepcao'])
  esperarPermitido('orcamentos', 'delete', ['admin'])
  esperarPermitido('orcamentos', 'list', ['admin', 'recepcao', 'leitura'])
})

test('S5 (decisão da clínica): recepção EXCLUI consultas e bloqueios de agenda — rastreabilidade pelo log', () => {
  assert.equal(regra('consultas', 'delete'), ESCRITA_ADMIN_RECEPCAO, 'consultas.delete aceita admin e recepção')
  assert.equal(regra('bloqueios_agenda', 'delete'), ESCRITA_ADMIN_RECEPCAO, 'bloqueios_agenda.delete aceita admin e recepção')
  esperarPermitido('consultas', 'delete', ['admin', 'recepcao'])
  esperarPermitido('bloqueios_agenda', 'delete', ['admin', 'recepcao'])
  // e o resto da agenda segue com admin/recepção, no formato novo
  for (const nome of ['consultas', 'bloqueios_agenda']) {
    assert.equal(regra(nome, 'create'), ESCRITA_ADMIN_RECEPCAO, `${nome}.create campo a campo`)
    assert.equal(regra(nome, 'update'), ESCRITA_ADMIN_RECEPCAO, `${nome}.update campo a campo`)
  }
})

test('C1: contas_receber (C2 congelada) — leitura agora só admin/recepção; escrita segue impossível', () => {
  assert.equal(regra('contas_receber', 'list'), LEITURA_CLINICA, 'contas_receber.list restrita')
  assert.equal(regra('contas_receber', 'view'), LEITURA_CLINICA, 'contas_receber.view restrita')
  assert.equal(regra('contas_receber', 'create'), null, 'create segue nulo (congelada)')
  assert.equal(regra('contas_receber', 'update'), null, 'update segue nulo (congelada)')
  assert.equal(regra('contas_receber', 'delete'), null, 'delete segue nulo (congelada)')
  esperarPermitido('contas_receber', 'list', ['admin', 'recepcao'])
  esperarPermitido('contas_receber', 'view', ['admin', 'recepcao'])
})

// ---------- 7.3 S6 — conta desativada perde o acesso (sessão derrubada) ----------

// O fluxo completo do S6: o ADMIN desativa a conta (flag inativo = true) e a
// sessão JÁ ABERTA dessa conta é derrubada na PRÓXIMA requisição — sem ler,
// sem escrever, sem logar de novo. As três camadas vivem em lugares distintos:
// (a) login/renovação → hook usuarios_bloqueia_inativos.js; (b) qualquer outra
// requisição autenticada → middleware routerUse em usuarios_recusa_inativo.js;
// (c) recusa 401 → interceptor do client PB + toast no AuthContext.

test('S6 (hook 1): contas desativadas são recusadas no LOGIN e na RENOVAÇÃO de token', () => {
  const hook = lerFonte('pocketbase/hooks/usuarios_bloqueia_inativos.js')
  assert.match(hook, /onRecordAuthWithPasswordRequest/, 'o hook cobre o login (senha)')
  assert.match(hook, /onRecordAuthRefreshRequest/, 'o hook cobre a renovação do token')
  assert.match(hook, /inativo/, 'o hook olha o flag inativo da conta')
  assert.match(
    hook,
    /Esta conta está desativada\. Fale com o administrador da clínica\./,
    'mensagem de recusa do login/renovação é a combinada no plano',
  )
})

test('S6 (hook 2): middleware global derruba a SESSÃO de conta desativada em toda requisição e grava log', () => {
  const hook = lerFonte('pocketbase/hooks/usuarios_recusa_inativo.js')
  assert.match(hook, /routerUse/, 'a checagem é um middleware GLOBAL (toda requisição)')
  assert.match(hook, /e\.auth/, 'o middleware olha a sessão autenticada do pedido')
  assert.match(hook, /getBool\('inativo'\)/, 'a checagem é o flag inativo da conta')
  assert.match(
    hook,
    /Sua sessão foi encerrada\./,
    'a mensagem de recusa da sessão é a combinada no plano',
  )
  // rastreabilidade no padrão do S4: quem tentou, o que tentou, recusado
  assert.match(hook, /logs_auditoria/, 'a recusa grava log de auditoria')
  assert.match(hook, /'recusa_sessao'/, 'a entidade do log é recusa_sessao')
  assert.match(hook, /'recusou'/, 'a ação do log é recusou')
  assert.match(hook, /usuario_id/, 'o log guarda o id do usuário')
  assert.match(hook, /usuario_nome/, 'o log guarda o nome do usuário')
  assert.match(hook, /'papel', papel/, 'o log guarda o papel de quem tentou')
  // o middleware NUNCA bloqueia quem está com a conta ativa: devolve e.next()
  assert.match(hook, /e\.next\(\)/, 'contas ativas seguem normalmente (e.next())')
})

test('S6 (client): 401 em requisição autenticada limpa a sessão e avisa a interface', () => {
  const cliente = lerFonte('src/lib/pocketbase/client.ts')
  assert.match(cliente, /afterSend/, 'o client intercepta toda resposta do servidor')
  assert.match(cliente, /status === 401/, 'o gatilho é a resposta 401 do servidor')
  assert.match(cliente, /authStore\.isValid/, 'o aviso só dispara com sessão aberta no navegador')
  assert.match(cliente, /authStore\.clear\(\)/, 'a sessão local é apagada (token inútil)')
  assert.match(cliente, /EVENTO_SESSAO_ENCERRADA/, 'um evento é disparado para a interface')

  const contexto = lerFonte('src/contexts/AuthContext.tsx')
  assert.match(contexto, /EVENTO_SESSAO_ENCERRADA/, 'o AuthContext escuta o evento de sessão encerrada')
  assert.match(contexto, /Sua sessão foi encerrada\./, 'o aviso ao usuário é a mensagem combinada')
  assert.match(contexto, /Faça login novamente/, 'o aviso orienta entrar de novo')
  assert.match(contexto, /setUser\(null\)/, 'o usuário é limpo (volta à tela de login)')
})

test('S6 (congelado pela 0068): escrita com conta DESATIVADA é recusada em TODAS as coleções do plano', () => {
  // a regra campo a campo da 0068 (@request.auth.inativo != true) cobre
  // financeiro_*, anamneses, orcamentos, consultas e bloqueios_agenda — o
  // middleware do hook é a segunda camada (recusa ANTES de chegar na regra)
  const ctxInativo = { ...sessao('admin'), '@request.auth.inativo': true }
  // pacientes não tem o inativo na regra SQL (formato da 0063) — lá quem
  // recusa é o middleware do hook, que roda ANTES de qualquer regra
  const alvos = [...COLECOES_FINANCEIRO, 'anamneses', 'orcamentos', 'consultas', 'bloqueios_agenda']
  for (const nome of alvos) {
    for (const op of ['create', 'update', 'delete']) {
      assert.equal(
        avaliarRegra(regra(nome, op), ctxInativo),
        false,
        `${nome}.${op} recusa conta desativada (regra campo a campo da 0068)`,
      )
    }
  }
})

// ---------- 7.4 C3/C4 — remarcação de consulta e bloqueios/choque no servidor ----------

// O fluxo completo da Fase 3, na REGRA NOVA (decisão do dono, 06/12/2026):
// (a) a TELA tem o botão "Remarcar" no diálogo da consulta (DialogRemarcar),
// que atualiza a MESMA consulta — mesmo id, mesmo status — levando APENAS
// data/hora_inicio/hora_fim; (b) o SERVIDOR (hook c3_c4_agenda.js) NÃO recusa
// mais bloqueio de agenda, fim de semana nem choque de horário: tudo virou
// AVISO — a consulta é GRAVADA e a auditoria registra o motivo; só erro de
// dado (sem data, fim antes do início) continua recusando; (c) a REMARCAÇÃO
// gera log próprio ("remarcou"), com o DE quando PARA quando.

test('C4 (hook): validação de agenda no SERVIDOR — criar e editar consultas passam pelo hook', () => {
  const hook = lerFonte('pocketbase/hooks/c3_c4_agenda.js')

  // o hook cobre as duas portas de escrita da agenda (criar e editar — a
  // remarcação é um update comum, então passa aqui também)
  assert.match(hook, /onRecordCreateRequest\(/, 'o hook registra onRecordCreateRequest')
  assert.match(hook, /onRecordUpdateRequest\(/, 'o hook registra onRecordUpdateRequest')
  assert.match(hook, /'consultas'/, 'o hook se aplica à coleção consultas')

  // bloqueios: a checagem consulta a coleção de bloqueios da agenda
  assert.match(hook, /bloqueios_agenda/, 'a checagem de bloqueio olha a coleção bloqueios_agenda')
  assert.match(hook, /dia_inteiro/, 'bloqueio de dia inteiro entra no aviso (a consulta é gravada)')

  // REGRA NOVA (06/12): bloqueio NÃO recusa — é aviso e a gravação acontece.
  // As mensagens antigas de recusa não podem ter voltado.
  assert.doesNotMatch(
    hook,
    /Esta data está bloqueada para atendimentos|Horário bloqueado na agenda/,
    'bloqueio de agenda não recusa mais (mensagens antigas de recusa não podem voltar)',
  )
  assert.match(hook, /'dia bloqueado na agenda'/, 'dia inteiro bloqueado vira TEXTO DE AVISO (com o motivo)')
  assert.match(hook, /'horário dentro de bloqueio da agenda/, 'faixa bloqueada vira TEXTO DE AVISO (com o horário)')
  // a consulta é gravada pelo e.next() e o aviso sai DEPOIS da gravação
  assert.match(hook, /e\.next\(\)[\s\S]*?Gravou consulta com aviso/, 'o hook GRAVA a consulta e só então registra o aviso')
})

test('C4 (hook): fim de semana — AVISO, não recusa; lê "bloquear_fins_de_semana" da coleção configuracoes (chave/valor, campo valor) e respeita o desbloqueio', () => {
  const hook = lerFonte('pocketbase/hooks/c3_c4_agenda.js')

  // a configuração vive em coleção chave/valor: busca pelo registro da CHAVE e
  // interpreta o campo VALOR (não há coluna por opção)
  assert.match(hook, /chave = 'bloquear_fins_de_semana'/, 'busca o registro da chave certa')
  assert.match(hook, /getString\('valor'\)/, 'lê o VALOR JSON do registro de configuração')
  assert.match(hook, /desbloqueio_fds/, 'o registro de desbloqueio do fim de semana cala o aviso')

  // REGRA NOVA (06/12): fim de semana não impede — vira aviso e a consulta entra
  assert.doesNotMatch(
    hook,
    /Fim de semana bloqueado para atendimentos/,
    'fim de semana não recusa mais (mensagem antiga de recusa não pode voltar)',
  )
  assert.match(hook, /let avisarFds = true/, 'a variável de controle agora é avisarFds (avisar, não bloquear)')
  assert.match(hook, /avisos\.push\('fim de semana \('/, 'o fim de semana vira TEXTO DE AVISO (sábado/domingo)')
  // sem registro da chave: o padrão da clínica é avisar
  assert.match(hook, /avisarFds = true \/\/ sem registro da chave: padrão da clínica é avisar/)
})

test('C4 (hook): faixasConflitam usa sobreposição [início, fim) — os cenários do choque de horário', () => {
  const hook = lerFonte('pocketbase/hooks/c3_c4_agenda.js')

  // extrai a função real do arquivo do hook e a executa aqui (mesma lógica que
  // o servidor roda)
  const fonteFuncao = hook.match(/function faixasConflitam\(inicioA, fimA, inicioB, fimB\) \{[\s\S]*?\n {2}\}/)?.[0]
  assert.ok(fonteFuncao, 'a função faixasConflitam existe no hook')
  const faixasConflitam = new Function(`return (${fonteFuncao})`)()

  // sobreposição parcial: 10:00–11:00 x 10:50–11:40 → conflita
  assert.equal(faixasConflitam(600, 660, 650, 700), true, 'início de uma dentro da outra conflita')
  // contenção: 10:00–11:00 x 10:10–10:20 → conflita
  assert.equal(faixasConflitam(600, 660, 610, 620), true, 'consulta contida em outra conflita')
  // encostadas NÃO conflitam: 10:00–11:00 x 11:00–12:00 (fim é exclusivo)
  assert.equal(faixasConflitam(600, 660, 660, 720), false, 'fim == início do outro NÃO conflita ([início, fim))')
  assert.equal(faixasConflitam(660, 720, 600, 660), false, 'início == fim do outro NÃO conflita')
  // antes/depois sem tocar: não conflita
  assert.equal(faixasConflitam(600, 660, 540, 600), false, 'termina exatamente quando a outra começa: não conflita')
  assert.equal(faixasConflitam(600, 660, 720, 780), false, 'faixas afastadas não conflitam')
})

test('C4 (hook): mensagem amigável de choque de horário; cancelada não ocupa; a própria consulta não conflita consigo', () => {
  const hook = lerFonte('pocketbase/hooks/c3_c4_agenda.js')

  assert.match(
    hook,
    /'sobreposição com o atendimento de '/,
    'o choque vira TEXTO DE AVISO, em português, citando o paciente',
  )
  // REGRA NOVA (06/12): o choque NÃO recusa — as mensagens antigas não voltam
  assert.doesNotMatch(
    hook,
    /Conflito de horário com o atendimento de/,
    'choque de horário não recusa mais (mensagem antiga de recusa não pode voltar)',
  )
  assert.match(hook, /status != "cancelada"/, 'consultas canceladas não ocupam horário')
  assert.match(hook, /c\.id === rec\.id\?\.toString|\?{0}.*c\.id === rec\.id/, 'simplificação: própria consulta é pulada')
  assert.match(hook, /e\.record\.original\(\)/, 'a remarcação compara com o estado ANTERIOR do registro')
})

test('C3 (hook): remarcação grava log próprio com ação "remarcou" — de quando para quando (padrão S4)', () => {
  const hook = lerFonte('pocketbase/hooks/c3_c4_agenda.js')

  assert.match(hook, /'remarcou'/, 'a ação do log é remarcou')
  assert.match(hook, /Remarcou consulta de/, 'a descrição começa com o DE quando')
  assert.match(hook, /' para '/, 'a descrição traz o PARA quando (de → para)')
  assert.match(hook, /logs_auditoria/, 'o log vai para a coleção de auditoria')
  assert.match(hook, /usuario_id/, 'o log guarda o id do usuário')
  assert.match(hook, /usuario_nome/, 'o log guarda o nome do usuário')
  assert.match(hook, /'papel', rotuloPapel\(auth\)/, 'o log guarda o papel de quem fez')
  // update que NÃO muda data/hora (só status, lembrete...) não vira log de remarcação
  // (regra nova): o hook segue (e.next()) e só pula o LOG — a consulta é gravada
  assert.match(hook, /if \(!mudou\)/, 'update sem mudança de data/hora não é remarcação')
  assert.match(hook, /if \(!descricao\) return/, 'update sem mudança de data/hora não gera log (e a consulta segue gravada)')
  // remarcação não muda status: o hook jamais grava "remarcou" com ação de cancelar/faltar
  assert.doesNotMatch(hook, /set\('status'/, 'o hook nunca altera o status da consulta (remarcação preserva o histórico)')
})

test('C3 (tela + service): o update da remarcação leva APENAS data/hora_inicio/hora_fim — nunca status', () => {
  const dialogo = lerFonte('src/components/agenda/DialogRemarcar.tsx')

  assert.match(dialogo, /consultasService\.update\(consulta\.id, \{/, 'a remarcação atualiza a MESMA consulta (mesmo id)')
  assert.match(
    dialogo,
    /consultasService\.update\(consulta\.id, \{[\s\S]*?data: [\s\S]*?hora_inicio: [\s\S]*?hora_fim: [\s\S]*?\}\)/,
    'o update leva data, hora_inicio e hora_fim (e só isso)',
  )
  // o "status" aparece no diálogo só para LISTAR horários ocupados (consultas do
  // dia, com status cancelada fora) — nunca dentro do payload do update
  assert.match(dialogo, /status\s*:/, 'o diálogo menciona status para listar os horários ocupados da data')
  assert.doesNotMatch(
    dialogo,
    /consultasService\.update\(consulta\.id, \{[\s\S]*?status\s*:/,
    'o payload do update da remarcação NUNCA leva status (histórico de faltas intacto)',
  )
  // regra nova: com aviso de agenda, a remarcação CONFIRMA e registra
  assert.match(
    dialogo,
    /Consulta remarcada \(com aviso de agenda\)/,
    'a remarcação com aviso confirma e avisa que ficou no log de auditoria',
  )

  // o service comum de consultas continua existindo (o diálogo o usa); a remarcação
  // é update de 3 campos, não criação de consulta nova nem troca de registro
  const service = lerFonte('src/services/clinica.ts')
  assert.match(service, /async update\(id: string, data: Partial<Consulta>\)/, 'consultasService.update existe')
})

test('C3 (tela): o botão Remarcar existe no diálogo da consulta da Agenda', () => {
  const tela = lerFonte('src/pages/Agenda.tsx')
  assert.match(tela, /DialogRemarcar/, 'a Agenda usa o diálogo de remarcação')
  assert.match(tela, /Remarcar/, 'a Agenda tem o botão "Remarcar"')

  const dialogo = lerFonte('src/components/agenda/DialogRemarcar.tsx')
  assert.match(dialogo, /Remarcar consulta/, 'o diálogo se chama "Remarcar consulta"')
  assert.match(dialogo, /O id e o status da consulta são mantidos/, 'o diálogo explica que id e status são mantidos')
})

// ---------- 7.5 C5 — parcelas vencem no MESMO DIA do mês (não a cada 30 dias) ----------

// O helper puro (src/lib/parcelas.ts) é TypeScript e o Node puro desta suíte
// não lê .ts. A lógica é pequena e pura, então o teste traz uma CÓPIA CONGELADA
// da implementação (assinatura idêntica: data 'YYYY-MM-DD', N meses) e testa o
// comportamento de verdade. Se a fórmula do app mudar, atualizar a cópia junto.
function mesmoDiaMesSeguinte(primeiraData, meses) {
  const soData = (primeiraData || '').slice(0, 10)
  const [ano, mes, dia] = soData.split('-').map(Number)
  const a = ano || 1970
  const m = mes || 1
  const d = dia || 1
  const totalMeses = m - 1 + (meses || 0)
  const anoAlvo = a + Math.floor(totalMeses / 12)
  const mesAlvo = (totalMeses % 12) + 1
  const ultimoDiaMes = (anoC, mesC) => new Date(Date.UTC(anoC, mesC, 0)).getUTCDate()
  const diaAlvo = Math.min(d, ultimoDiaMes(anoAlvo, mesAlvo))
  const fmt = (n) => String(n).padStart(2, '0')
  return `${anoAlvo}-${fmt(mesAlvo)}-${fmt(diaAlvo)}`
}

test('C5 (helper): 15/jan + 1..12 meses vence todo dia 15 (não a cada 30 dias)', () => {
  assert.equal(mesmoDiaMesSeguinte('2025-01-15', 1), '2025-02-15', '15/jan + 1 = 15/fev (não 14/fev de 30 dias)')
  assert.equal(mesmoDiaMesSeguinte('2025-01-15', 6), '2025-07-15', '15/jan + 6 = 15/jul')
  assert.equal(mesmoDiaMesSeguinte('2025-01-15', 12), '2026-01-15', '15/jan + 12 = 15/jan do ano seguinte')
  // 15/jan + 1 ≠ 14/fev (o bug de "a cada 30 dias" que o C5 fecha)
  assert.notEqual(mesmoDiaMesSeguinte('2025-01-15', 1), '2025-02-14')
})

test('C5 (helper): fim de mês — 31/jan + 1 = 28/fev (29 em bissexto) e volta ao dia 31 depois', () => {
  assert.equal(mesmoDiaMesSeguinte('2025-01-31', 1), '2025-02-28', '31/jan + 1 = 28/fev (não 03/mar de 30+1)')
  assert.equal(mesmoDiaMesSeguinte('2024-01-31', 1), '2024-02-29', '31/jan + 1 = 29/fev em ano bissexto')
  assert.equal(mesmoDiaMesSeguinte('2025-01-31', 2), '2025-03-31', '31/jan + 2 = 31/mar (volta ao dia cheio)')
  assert.equal(mesmoDiaMesSeguinte('2025-01-31', 3), '2025-04-30', '31/jan + 3 = 30/abr (mês curto → último dia)')
  assert.equal(mesmoDiaMesSeguinte('2025-01-31', 12), '2026-01-31', '31/jan + 12 = 31/jan do ano seguinte')
})

test('C5 (geradores): TODA parcela nasce do mesmo dia do mês — aceite, Gerar recebimento, Novo Recebimento e despesas', () => {
  const financeiro = lerFonte('src/services/financeiro.ts')

  // A única fórmula de vencimento é vencimentosParcelas, e ela usa o helper mensal
  assert.match(financeiro, /export function vencimentosParcelas/, 'vencimentosParcelas é a única fórmula de vencimento')
  assert.match(
    financeiro,
    /vencimentosParcelas[\s\S]{0,400}?mesmoDiaMesSeguinte/,
    'vencimentosParcelas usa mesmoDiaMesSeguinte (mesmo dia do mês, com ajuste de mês curto)',
  )
  // o vício antigo (soma fixa de 30 dias) não pode ter voltado
  assert.doesNotMatch(financeiro, /\+ 30\s*\*\s*i/, 'não existe mais a soma fixa de 30 dias por parcela')

  // o helper é compartilhado por TODOS os geradores de parcela.
  // As despesas parceladas NÃO calculam vencimento na tela: o
  // despesasService.create (em src/services/financeiro.ts) gera as parcelas
  // filhas com vencimentosParcelas — já coberto pelas asserções do objeto
  // `financeiro` acima (mesmo arquivo do service).
  for (const gerador of [
    'GerarReceitaPlanejamentoDialog', // aceite do Planejamento
    'NovaReceitaDialog', // Novo Recebimento
  ]) {
    const tela = lerFonte(`src/components/financeiro/${gerador}.tsx`)
    assert.match(
      tela,
      /vencimentosParcelas/,
      `${gerador} calcula os vencimentos pelo helper compartilhado (mesmo dia do mês)`,
    )
  }

  const helper = lerFonte('src/lib/parcelas.ts')
  assert.match(helper, /export function mesmoDiaMesSeguinte/, 'o helper mensal existe e é exportado')
})

// ---------- 7.6 C6 — sem internet NÃO desloga (rede ≠ conta inativa) ----------

test('C6 (client): só 401 dispara EVENTO_SESSAO_ENCERRADA — erro de rede (status 0) nunca limpa a sessão', () => {
  const client = lerFonte('src/lib/pocketbase/client.ts')

  assert.match(client, /EVENTO_SESSAO_ENCERRADA/, 'o evento de sessão encerrada existe')
  assert.match(client, /afterSend/, 'o client observa as respostas do servidor')
  // O 401 é emitido APENAS dentro de um bloco que confere o status real da resposta
  assert.match(
    client,
    /if \([\s\S]*?\.status === 401[\s\S]*?EVENTO_SESSAO_ENCERRADA/,
    'o evento só sai quando a resposta é 401 (conta inativa — S6)',
  )
  // rede ≠ sessão: status 0 e AbortError são reconhecidos como erro de rede
  assert.match(client, /ehErroDeRede/, 'o client distingue erro de rede de resposta HTTP')
  assert.match(client, /status === 0|AbortError|Failed to fetch/, 'status 0 / AbortError / fetch falho = rede')
})

test('C6 (AuthContext): a sessão só morre com a sessão encerrada; rede guardada dá aviso e MANTÉM o login', () => {
  const ctx = lerFonte('src/contexts/AuthContext.tsx')

  assert.match(ctx, /EVENTO_SESSAO_ENCERRADA/, 'o AuthContext escuta o evento do client')
  // limpar sessão + voltar ao login acontece SOMENTE no caminho do 401
  assert.match(ctx, /sessaoEncerradaRef|sessaoEncerrada/, 'o caminho da sessão encerrada é explícito')
  // o aviso do C6 existe, palavra por palavra, e NÃO mora no caminho do logout
  assert.match(
    ctx,
    /Sem conexão\. Tente novamente quando a internet voltar\./,
    'o aviso de rede do C6 existe no AuthContext',
  )
  assert.doesNotMatch(
    ctx,
    /catch[\s\S]{0,120}Sem conexão[\s\S]{0,200}(clear|logout|remove|pb\.authStore\.clear)/,
    'o aviso de rede não vem seguido de limpeza de sessão',
  )
  // a limpeza de sessão fica no listener do evento (caminho 401), não num catch de rede
  assert.match(ctx, /add\(EVENTO_SESSAO_ENCERRADA/, 'a limpeza acontece no listener do evento 401')
})

// ---------- 7.7 C7 — busca sem acento, centralizada ----------

test('C7 (helper): normalização de acentos — jose acha José, MARIA acha maria', () => {
  // src/lib/busca.ts é TypeScript e o Node puro desta suíte não lê .ts: a
  // normalização é copiada aqui, congelada, e a cópia é conferida contra a
  // fonte real pelos testes seguintes (que leem o arquivo e procuram NFD).
  const semAcento = (texto) =>
    (texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  const casaBusca = (campo, termo) => semAcento(campo).includes(semAcento(termo))
  assert.equal(semAcento('José'), 'jose', 'José vira jose')
  assert.equal(semAcento('Mária'), 'maria', 'Mária vira maria')
  assert.equal(casaBusca('José da Silva', 'jose'), true, "'jose' casa com 'José da Silva'")
  assert.equal(casaBusca('José da Silva', 'JOSE'), true, 'maiúsculas também casam')
  assert.equal(casaBusca('Ana Beatriz', 'joao'), false, 'termo sem relação não casa')
})

test('C7 (telas): Pacientes, Novo agendamento, BuscaComLista e Financeiro/Receber filtram sem acento', () => {
  const busca = lerFonte('src/lib/busca.ts')
  assert.match(busca, /normalize\('NFD'\)/, 'a normalização usa NFD + remoção de diacríticos')

  // Pacientes: filtro LOCAL com casaBusca (o `~` do banco não acha 'jose' em 'José')
  const pacientes = lerFonte('src/pages/Pacientes.tsx')
  assert.match(pacientes, /casaBusca/, 'a lista de pacientes filtra em memória com casaBusca')
  assert.match(pacientes, /pacientesFiltrados/, 'a filtragem é derivada da lista carregada (useMemo)')

  // Novo agendamento: seleção de paciente sem acento
  const agendamento = lerFonte('src/pages/NovoAgendamento.tsx')
  assert.match(agendamento, /casaBusca/, 'a busca de paciente do novo agendamento ignora acentos')

  // BuscaComLista: a normalização própria foi aposentada — tudo vem de src/lib/busca.ts
  const buscaLista = lerFonte('src/components/busca/BuscaComLista.tsx')
  assert.match(buscaLista, /from '@\/lib\/busca'/, 'BuscaComLista usa o helper central')
  assert.doesNotMatch(buscaLista, /function normalizarBusca/, 'a normalização duplicada saiu do componente')
  assert.match(buscaLista, /casaBusca\(/, 'o filtro interno do BuscaComLista passa por casaBusca')
  assert.doesNotMatch(buscaLista, /normalizarBusca\(/, 'não sobrou chamada ao helper duplicado')

  // Contas a receber: o alvo concatenado passa por casaBusca (antes era toLowerCase)
  const receber = lerFonte('src/pages/FinanceiroReceber.tsx')
  assert.match(receber, /casaBusca\(`\$\{p\.nome_paciente\}/, 'o filtro de recebimentos usa casaBusca')
  assert.doesNotMatch(receber, /alvo\.includes\(q\)/, 'o filtro antigo com toLowerCase/includes saiu')
})

// ---------- 8. coleções essenciais não podem sumir do esquema ----------

// ---------- 9. Q3/Q4 — leveza: telas sob demanda e listas grandes ----------

// Q3 congela a ARQUITETURA do carregamento: cada tela da rota é importada com
// React.lazy (bloco separado, baixado só quando aberta) e o bundle PRINCIPAL
// contém apenas o caminho mínimo — App, base, layout, login e a tela inicial.
// Assim ninguém volta a importar uma tela direto (o que devolveria todo o
// peso das bibliotecas de PDF/planilha/gráficos para a abertura).
test('Q3 (App): todas as telas de rota são React.lazy e o bundle principal carrega só o caminho mínimo', () => {
  const app = lerFonte('src/App.tsx')

  // nenhuma tela da rota é importada direto — todas vêm de lazy
  assert.doesNotMatch(
    app,
    /import\s+(Login|Pacientes|Agenda|Prontuario|Financeiro\w*)Page\s+from/,
    'nenhuma tela de rota é importada direto (toda via lazy)',
  )
  const preguiosas = app.match(/lazy\(\(\)\s*=>\s*import\('([^']+)'\)\)/g) ?? []
  assert.ok(preguicosas.length >= 15, `as telas de rota são lazy (encontradas: ${preguicosas.length})`)
  for (const tela of ['Login', 'Agenda', 'Pacientes', 'Prontuario', 'FinanceiroReceber', 'FinanceiroPagar']) {
    assert.match(
      app,
      new RegExp(`lazy\\(\\(\\)\\s*=>\\s*import\\('[^']*${tela}'\\)\\)`),
      `${tela} é carregada sob demanda (lazy)`,
    )
  }
  // fallback de carregamento visível ao usuário
  assert.match(app, /Carregando tela\.\.\./, 'o fallback de tela carregando existe (Suspense)')

  // o caminho do PRIMEIRO abrir continua no bundle principal: base, layout,
  // login e a tela inicial — tudo importado DIRETO (sem lazy)
  for (const caminho of ["'./pages/Index'", "'./components/Layout'", "'./pages/Login'"]) {
    assert.match(app, new RegExp(`import\\s+\\w+\\s+from\\s+${caminho}`), `${caminho} segue no bundle principal`)
  }
  // a rota inicial usa o Index do bundle principal (não um lazy)
  const rotaRaiz = app.match(/<Route\s+path="\/"\s+element=\{([^}]+)\}/)?.[1] ?? ''
  assert.match(rotaRaiz, /Index/, 'a rota / renderiza o Index do bundle principal')
  assert.doesNotMatch(rotaRaiz, /Suspense/, 'a rota / não depende do carregamento sob demanda')
})

// Q4 congela a DECISÃO da leveza das listas: os Logs já são paginados no
// servidor; Pacientes exibe em blocos ("carregar mais") sem mudar totais nem
// busca; e Receber/Pagar/Agenda MANTÊM lista inteira em memória — porque os
// resumos e a busca sem acento (C7) são calculados sobre ela no aplicativo.
// Se um dia alguém paginar essas telas no servidor, estes testes acordam.
test('Q4 (logs): os logs de auditoria são paginados no SERVIDOR (getList por página)', () => {
  const logs = lerFonte('src/services/logsAuditoria.ts')
  assert.match(logs, /getList\(/, 'a listagem de logs usa getList (páginas do servidor)')
  assert.match(logs, /perPage:\s*30/, 'a página de logs traz 30 registros')
})

test('Q4 (pacientes): exibição em blocos com "Carregar mais" — totais e busca continuam sobre a lista TODA', () => {
  const pacientes = lerFonte('src/pages/Pacientes.tsx')

  // a exibição é uma fatia da lista já filtrada, em blocos
  assert.match(pacientes, /QTD_POR_BLOCO\s*=\s*60/, 'o bloco de exibição é de 60 cartões')
  assert.match(
    pacientes,
    /pacientesVisiveis\s*=\s*useMemo\(\s*\(\)\s*=>\s*pacientesFiltrados\.slice\(0,\s*qtdExibida\)/,
    'a exibição é fatia da lista FILTRADA (nunca da bruta — busca preservada)',
  )
  assert.match(pacientes, /Carregar mais pacientes/, 'o botão "Carregar mais pacientes" existe')
  assert.match(pacientes, /aindaFaltamPacientes\s*=\s*pacientesFiltrados\.length\s*>\s*pacientesVisiveis\.length/, 'o botão aparece só quando falta lista')
  // o filtro da lista INTEIRA continua sendo o casaBusca do C7
  assert.match(pacientes, /casaBusca/, 'a busca sem acento (C7) segue aplicada à lista completa')
  // e a contagem exibida considera TODA a lista filtrada (não só a fatia)
  assert.match(pacientes, /\{pacientesVisiveis\.length\} de \{pacientesFiltrados\.length\}/, 'a contagem mostra "visíveis de total"')

  // o service de pacientes NÃO virou paginação de servidor (quebraria totais/busca)
  const service = lerFonte('src/services/clinica.ts')
  assert.doesNotMatch(service, /pacientesService[\s\S]{0,200}getList/, 'pacientes não busca por página no servidor')
})

test('Q4 (decisão documentada): Receber, Pagar e Agenda mantêm lista INTEIRA (resumos e busca dependem dela)', () => {
  // os resumos do financeiro são calculados no aplicativo sobre a lista completa
  const receber = lerFonte('src/pages/FinanceiroReceber.tsx')
  assert.match(receber, /casaBusca\(`\$\{p\.nome_paciente\}/, 'a busca sem acento (C7) do Receber segue sobre a lista em memória')

  const pagar = lerFonte('src/pages/FinanceiroPagar.tsx')
  assert.match(
    pagar,
    /despesasService\.getAll\(\)[\s\S]*?parcelasDespesaService\.getAll\(\)/,
    'o Pagar carrega a lista INTEIRA de despesas e parcelas (sem paginação de servidor)',
  )
  assert.doesNotMatch(pagar, /getList\(/, 'o Pagar não pagina no servidor (os resumos são calculados na tela)')

  // a agenda carrega o intervalo da semana inteiro (não por página)
  const agenda = lerFonte('src/pages/Agenda.tsx')
  assert.match(agenda, /getByDateRange/, 'a agenda busca o intervalo da semana completo')

  // e a DECISÃO está registrada nos documentos vivos (plano + módulo 17)
  const plano = lerFonte('src/lib/auditoria/planoCorrecoesRevisado.ts')
  assert.match(plano, /Q4 — CONCLUÍDO COM LIMITAÇÃO REGISTRADA/, 'a decisão do Q4 está no documento vivo do plano')
  assert.match(plano, /paginar pelo servidor quebraria esses totais e essa busca/, 'a limitação do Q4 está explicada no plano')
  const modulo17 = lerFonte('src/lib/auditoria/modulo17.ts')
  assert.match(modulo17, /LIMITAÇÃO REGISTRADA/, 'a limitação do Q4 está no módulo de desempenho')
  // a Fase 3 está fechada por inteiro
  assert.match(plano, /Fase 3 — CONCLUÍDA POR INTEIRO/, 'o título da Fase 3 está fechado no plano')
})

test('coleções essenciais continuam no esquema (alarme se algo for renomeado/apagado)', () => {
  const essenciais = [
    'users', 'pacientes', 'consultas', 'prontuarios', 'anamneses', 'anexos',
    'logs_auditoria', 'orcamentos', ...COLECOES_FINANCEIRO,
  ]
  for (const nome of essenciais) colecao(nome)
})
