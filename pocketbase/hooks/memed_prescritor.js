// Passo 3 da integração MEMED — o SERVIDOR fala com a Memed, nunca o navegador.
//
// Chaves: lidas APENAS de variáveis de ambiente do servidor
//   MEMED_API_KEY / MEMED_SECRET_KEY
// Nada de chave está neste arquivo: enquanto as variáveis não existirem, o
// endpoint de estado responde chavesConfiguradas=false e cadastrar() recusa.
// Quando as chaves de homologação chegarem, a usuária só as cola no painel
// (Back-end → variáveis) — nenhum passo de código é preciso.
//
// IMPORTANTE (limitação do JSVM do PocketBase): callbacks rodam num pool de VMs
// separado — nada top-level pode ser referenciado dentro deles. Por isso TODA a
// lógica está inline em cada rota (repetida de propósito, não é descuido).
//
// ROTAS (todas com sessão válida; "leitura" não passa):
//   GET  /backend/v1/memed/prescritor/estado    — o que a tela mostra
//   POST /backend/v1/memed/prescritor/cadastrar — fluxo da doc (consulta→POST)
//   POST /backend/v1/memed/prescritor/token     — devolve o token atual
//
// DOC (doc.memed.com.br — Usuário Prescritor / Par de Chaves):
//   URL base: homologação https://integrations.api.memed.com.br
//             produção    https://api.memed.com.br
//   Consultar:  GET  /v1/sinapse-prescricao/usuarios/{ID}?api-key&secret-key
//               {ID} aceita CPF, external_id ou registro+UF (usamos external_id)
//   Cadastrar:  POST /v1/sinapse-prescricao/usuarios?api-key&secret-key
//               payload JSON:API exato (data.type "usuarios", attributes...)
//   check-key:  GET  /v1/sinapse-prescricao/check-key?api-key&secret-key
//
// TOKEN: a doc diz que o token NÃO é estático. Então NUNCA é gravado no banco
// (decisão da migração 0096): é buscado no momento do uso e devolvido na
// resposta, sem persistir. O campo verificado_em só registra QUANDO olhamos.

// ======================= ROTA: estado =======================
routerAdd(
  'GET',
  '/backend/v1/memed/prescritor/estado',
  (e) => {
    const auth = e.auth
    if (!auth) throw new UnauthorizedError('Faça login para continuar.')
    const app = $app
    const u = app.findRecordById('users', auth.get('id'))

    // Ambiente de configuracoes.memed_ambiente (migration 0097); vazio = homologação.
    let ambiente = 'homologacao'
    try {
      const rec = app.findFirstRecordByData('configuracoes', 'chave', 'memed_ambiente')
      if (String(rec.getString('valor') || '').trim() === 'producao') ambiente = 'producao'
    } catch (_) {}

    // As chaves só existem no servidor. Vazio = ainda não configuradas.
    const apiKey = String($os.getenv('MEMED_API_KEY') || '').trim()
    const secretKey = String($os.getenv('MEMED_SECRET_KEY') || '').trim()

    // Vínculo na coleção memed_prescritor (migration 0096).
    let cadastro = null
    try {
      const vinculo = app.findFirstRecordByData('memed_prescritor', 'profissional', u.get('id'))
      if (vinculo) {
        cadastro = {
          status_cadastro: String(vinculo.get('status_cadastro') || ''),
          memed_prescritor_id: String(vinculo.get('memed_prescritor_id') || ''),
          ultimo_erro: String(vinculo.get('ultimo_erro') || ''),
          verificado_em: String(vinculo.get('verificado_em') || ''),
          external_id: String(vinculo.get('memed_external_id') || ''),
        }
      }
    } catch (_) {}

    // O que a doc exige do prescritor — calculado NO SERVIDOR, porque CPF e
    // nascimento são hidden (LGPD) e o navegador do outro usuário não os vê.
    function dataNascimentoBrasileira(uu) {
      try {
        const dt = uu.get('dentista_data_nascimento')
        if (!dt) return ''
        const iso = String(dt.string() || '')
        const p = iso.split(' ')[0].split('-')
        if (p.length !== 3) return ''
        return p[2] + '/' + p[1] + '/' + p[0]
      } catch (_) {
        return ''
      }
    }
    const faltando = []
    const nome = String(u.get('name') || '').trim()
    const partesNome = nome.split(/\s+/).filter(function (p) {
      return p.length > 1
    })
    if (partesNome.length < 2) {
      faltando.push({
        campo: 'nome',
        rotulo: 'Nome completo',
        motivo: 'Nome e sobrenome são obrigatórios.',
      })
    }
    const cpf = String(u.get('dentista_cpf') || '').replace(/\D/g, '')
    if (cpf.length !== 11) {
      faltando.push({
        campo: 'cpf',
        rotulo: 'CPF',
        motivo: '11 dígitos — obrigatório (RDC 1000/25).',
      })
    }
    const croNum = String(u.get('dentista_cro_numero') || '').replace(/\D/g, '')
    if (!croNum) {
      faltando.push({
        campo: 'cro_numero',
        rotulo: 'CRO — número',
        motivo: 'Registro profissional obrigatório.',
      })
    }
    const croUf = String(u.get('dentista_cro_uf') || '')
      .trim()
      .toUpperCase()
    if (croUf.length !== 2) {
      faltando.push({
        campo: 'cro_uf',
        rotulo: 'CRO — UF',
        motivo: 'UF do conselho (board_state) é obrigatória.',
      })
    }
    if (!dataNascimentoBrasileira(u)) {
      faltando.push({
        campo: 'data_nascimento',
        rotulo: 'Data de nascimento',
        motivo: 'Obrigatória (RDC 1000/25).',
      })
    }
    const email = String(u.email() || '').trim()
    if (email.indexOf('@') === -1) {
      faltando.push({
        campo: 'email',
        rotulo: 'E-mail',
        motivo: 'Obrigatório no cadastro do prescritor.',
      })
    }

    return e.json(200, {
      ok: true,
      ambiente: ambiente,
      chavesConfiguradas: Boolean(apiKey && secretKey),
      external_id: String(u.get('memed_external_id') || ''),
      cadastro: cadastro,
      faltando: faltando,
    })
  },
  $apis.requireAuth(),
)

// ======================= ROTA: cadastrar =======================
routerAdd(
  'POST',
  '/backend/v1/memed/prescritor/cadastrar',
  (e) => {
    const auth = e.auth
    if (!auth) throw new UnauthorizedError('Faça login para continuar.')
    if (String(auth.get('role') || '') === 'leitura') {
      throw new ForbiddenError('Conta de consulta não pode cadastrar prescritor.')
    }
    const app = $app
    const u = app.findRecordById('users', auth.get('id'))
    // Cada prescritor só mexe no próprio cadastro (admin pode todos).
    if (
      String(auth.get('role') || '') !== 'admin' &&
      String(u.get('id')) !== String(auth.get('id'))
    ) {
      throw new ForbiddenError('Cada prescritor só mexe no próprio cadastro.')
    }

    const apiKey = String($os.getenv('MEMED_API_KEY') || '').trim()
    const secretKey = String($os.getenv('MEMED_SECRET_KEY') || '').trim()

    function persistirVinculo(patch) {
      let rec = null
      try {
        rec = app.findFirstRecordByData('memed_prescritor', 'profissional', u.get('id'))
      } catch (_) {}
      if (!rec) {
        const col = app.findCollectionByNameOrId('memed_prescritor')
        rec = new Record(col)
        rec.set('profissional', u.get('id'))
      }
      rec.set('instalacao_id', 'odontomari')
      rec.set('status_cadastro', patch.status)
      rec.set('ultimo_erro', patch.erro || '')
      rec.set('verificado_em', new DateTime())
      if (patch.prescritorId) rec.set('memed_prescritor_id', patch.prescritorId)
      app.save(rec)
      return rec
    }

    // Chaves ausentes: estado claro, sem teste contra a API real nesta fase.
    if (!apiKey || !secretKey) {
      persistirVinculo({
        status: 'aguardando_chaves',
        erro: 'Chaves da Memed ainda não configuradas no servidor.',
      })
      throw new BadRequestError(
        'As chaves da Memed ainda não foram configuradas no servidor. Cole-as no painel (MEMED_API_KEY e MEMED_SECRET_KEY) e tente de novo.',
      )
    }

    // Faltas do perfil — mesmos critérios da rota de estado, repetidos aqui
    // porque o JSVM não permite compartilhar funções entre callbacks.
    function dataNascimentoBrasileira(uu) {
      try {
        const dt = uu.get('dentista_data_nascimento')
        if (!dt) return ''
        const iso = String(dt.string() || '')
        const p = iso.split(' ')[0].split('-')
        if (p.length !== 3) return ''
        return p[2] + '/' + p[1] + '/' + p[0]
      } catch (_) {
        return ''
      }
    }
    const faltas = []
    const nome = String(u.get('name') || '').trim()
    const partesNome = nome.split(/\s+/).filter(function (p) {
      return p.length > 1
    })
    if (partesNome.length < 2) {
      faltas.push('Nome completo')
    }
    const cpf = String(u.get('dentista_cpf') || '').replace(/\D/g, '')
    if (cpf.length !== 11) {
      faltas.push('CPF (11 dígitos)')
    }
    const croNum = String(u.get('dentista_cro_numero') || '').replace(/\D/g, '')
    if (!croNum) {
      faltas.push('CRO — número')
    }
    const croUf = String(u.get('dentista_cro_uf') || '')
      .trim()
      .toUpperCase()
    if (croUf.length !== 2) {
      faltas.push('CRO — UF')
    }
    if (!dataNascimentoBrasileira(u)) {
      faltas.push('Data de nascimento')
    }
    const emailCad = String(u.email() || '').trim()
    if (emailCad.indexOf('@') === -1) {
      faltas.push('E-mail')
    }
    if (faltas.length > 0) {
      throw new BadRequestError('Falta preencher: ' + faltas.join(', ') + '.')
    }

    let ambiente = 'homologacao'
    try {
      const recCfg = app.findFirstRecordByData('configuracoes', 'chave', 'memed_ambiente')
      if (String(recCfg.getString('valor') || '').trim() === 'producao') ambiente = 'producao'
    } catch (_) {}
    const base =
      ambiente === 'producao' ? 'https://api.memed.com.br' : 'https://integrations.api.memed.com.br'

    // Identidade externa: nunca recalculada depois (decisão do Passo 2).
    let externalId = String(u.get('memed_external_id') || '').trim()
    if (!externalId) {
      externalId = 'odontomari-' + String(u.get('id'))
      u.set('memed_external_id', externalId)
      app.save(u)
    }

    function corpoDa(res) {
      let c = res.json
      if (typeof c === 'string') {
        try {
          c = JSON.parse(c)
        } catch (_) {
          c = null
        }
      }
      return c
    }
    function detalheErro(corpo, status) {
      const d = corpo && corpo.errors && corpo.errors[0]
      return (d && (d.detail || d.title)) || 'HTTP ' + status
    }

    // 1) já existe? consultar primeiro evita erro de external_id duplicado.
    const consulta = $http.send({
      url:
        base +
        '/v1/sinapse-prescricao/usuarios/' +
        encodeURIComponent(externalId) +
        '?api-key=' +
        encodeURIComponent(apiKey) +
        '&secret-key=' +
        encodeURIComponent(secretKey),
      method: 'GET',
      headers: { Accept: 'application/vnd.api+json', 'Content-Type': 'application/json' },
    })
    const statusConsulta = consulta.statusCode || consulta.status_code || 0
    const corpoConsulta = corpoDa(consulta)

    if (statusConsulta === 200 && corpoConsulta && corpoConsulta.data) {
      persistirVinculo({
        status: 'cadastrado',
        prescritorId: String(corpoConsulta.data.id || ''),
        erro: '',
      })
      return e.json(200, { ok: true, status: 'cadastrado', jaExistia: true })
    }

    // 2) 404 = não existe: cadastrar com o payload da doc.
    if (statusConsulta !== 404) {
      const msg = detalheErro(corpoConsulta, statusConsulta)
      persistirVinculo({ status: 'erro', erro: 'Falha ao consultar: ' + msg })
      throw new BadRequestError('Falha ao consultar a plataforma: ' + msg)
    }

    // Payload EXATAMENTE na estrutura da doc (JSON:API). Dentista → board CRO.
    const partes = String(u.get('name') || '')
      .trim()
      .split(/\s+/)
      .filter(function (p) {
        return p.length > 0
      })
    const attrs = {
      external_id: externalId,
      nome: partes[0] || String(u.get('name') || '').trim(),
      sobrenome: partes.slice(1).join(' ') || '-',
      cpf: cpf,
      board: {
        board_code: 'CRO',
        board_number: croNum,
        board_state: croUf,
      },
      email: emailCad,
      data_nascimento: dataNascimentoBrasileira(u),
    }
    const tel = String(u.get('telefone') || '').replace(/\D/g, '')
    if (tel) attrs.telefone = tel
    const sexo = String(u.get('dentista_sexo') || '')
      .trim()
      .toLowerCase()
    if (sexo === 'feminino') attrs.sexo = 'F'
    if (sexo === 'masculino') attrs.sexo = 'M'

    const res = $http.send({
      url:
        base +
        '/v1/sinapse-prescricao/usuarios?api-key=' +
        encodeURIComponent(apiKey) +
        '&secret-key=' +
        encodeURIComponent(secretKey),
      method: 'POST',
      headers: { Accept: 'application/vnd.api+json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: { type: 'usuarios', attributes: attrs } }),
    })
    const statusRes = res.statusCode || res.status_code || 0
    const corpoRes = corpoDa(res)

    if (statusRes >= 200 && statusRes < 300 && corpoRes && corpoRes.data) {
      persistirVinculo({
        status: 'cadastrado',
        prescritorId: String(corpoRes.data.id || ''),
        erro: '',
      })
      return e.json(200, { ok: true, status: 'cadastrado', jaExistia: false })
    }

    const msgFinal = detalheErro(corpoRes, statusRes)
    persistirVinculo({ status: 'erro', erro: msgFinal })
    throw new BadRequestError('A plataforma recusou o cadastro: ' + msgFinal)
  },
  $apis.requireAuth(),
)

// ======================= ROTA: token =======================
// A doc manda buscar o token no momento do uso (não é estático). Esta rota
// devolve o token atual SEM gravar em lugar nenhum — é o que o Passo 4 usará
// para o atributo data-token do script de prescrição.
routerAdd(
  'POST',
  '/backend/v1/memed/prescritor/token',
  (e) => {
    const auth = e.auth
    if (!auth) throw new UnauthorizedError('Faça login para continuar.')
    if (String(auth.get('role') || '') === 'leitura') {
      throw new ForbiddenError('Conta de consulta não pode pedir token.')
    }
    const app = $app
    const u = app.findRecordById('users', auth.get('id'))
    if (
      String(auth.get('role') || '') !== 'admin' &&
      String(u.get('id')) !== String(auth.get('id'))
    ) {
      throw new ForbiddenError('Cada prescritor só mexe no próprio cadastro.')
    }

    const apiKey = String($os.getenv('MEMED_API_KEY') || '').trim()
    const secretKey = String($os.getenv('MEMED_SECRET_KEY') || '').trim()
    if (!apiKey || !secretKey) {
      throw new BadRequestError(
        'Chaves da Memed ainda não configuradas no servidor (MEMED_API_KEY / MEMED_SECRET_KEY).',
      )
    }

    const externalId = String(u.get('memed_external_id') || '').trim()
    if (!externalId) {
      throw new BadRequestError('A dentista ainda não tem identidade na plataforma.')
    }

    let ambiente = 'homologacao'
    try {
      const recCfg = app.findFirstRecordByData('configuracoes', 'chave', 'memed_ambiente')
      if (String(recCfg.getString('valor') || '').trim() === 'producao') ambiente = 'producao'
    } catch (_) {}
    const base =
      ambiente === 'producao' ? 'https://api.memed.com.br' : 'https://integrations.api.memed.com.br'

    const consulta = $http.send({
      url:
        base +
        '/v1/sinapse-prescricao/usuarios/' +
        encodeURIComponent(externalId) +
        '?api-key=' +
        encodeURIComponent(apiKey) +
        '&secret-key=' +
        encodeURIComponent(secretKey),
      method: 'GET',
      headers: { Accept: 'application/vnd.api+json', 'Content-Type': 'application/json' },
    })
    const status = consulta.statusCode || consulta.status_code || 0
    let corpo = consulta.json
    if (typeof corpo === 'string') {
      try {
        corpo = JSON.parse(corpo)
      } catch (_) {
        corpo = null
      }
    }
    const attrs = corpo && corpo.data && corpo.data.attributes
    const token = attrs && attrs.token ? String(attrs.token) : ''
    if (status !== 200 || !token) {
      throw new BadRequestError(
        'Não foi possível obter o token agora (HTTP ' + status + '). Tente novamente.',
      )
    }

    // Registra só QUANDO verificamos — o token em si não é persistido.
    let rec = null
    try {
      rec = app.findFirstRecordByData('memed_prescritor', 'profissional', u.get('id'))
    } catch (_) {}
    if (rec) {
      rec.set('status_cadastro', 'cadastrado')
      rec.set('ultimo_erro', '')
      rec.set('verificado_em', new DateTime())
      app.save(rec)
    }

    return e.json(200, { ok: true, token: token })
  },
  $apis.requireAuth(),
)
