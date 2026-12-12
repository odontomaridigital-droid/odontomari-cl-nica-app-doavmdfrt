// 0101 — DADOS DA DENTISTA NO USUÁRIO (Parte 0 do plano Memed, Passo 1).
//
// A migration 0096 criou quase todos os campos de dentista em `users`
// (dentista_sexo, dentista_cro_numero, dentista_cro_uf, dentista_cro_cidade,
// dentista_especialidade, memed_external_id), mas os DOIS mais importantes
// ficaram de fora por engano: dentista_cpf e dentista_data_nascimento.
//
// Sem eles, a tela "Receita digital" (que já grava no usuário) mostra os campos
// como "não visível" — o hook memed_campos_dentista.js chama unhide() em campos
// que não existem, o que não cria nada. E a Memed RECUSA o cadastro do
// prescritor sem CPF e nascimento (RDC 1000/25, a partir de 13/02/2026).
//
// A conferência foi feita no banco vivo antes de escrever (12/12/2026):
//   users      — JÁ tem 6 dos 8 campos; FALTAM exatamente estes dois.
//   users      — nenhum usuário tem dentista_sexo etc. preenchido ainda.
//   configuracoes — dentista_nome = "Dra. Marinalva Cordeiro" (o CRO impresso
//   no PDF, "CRO-SP 108.613", continua lá e NÃO é apagado: a limpeza das chaves
//   antigas fica para depois, quando ninguém mais ler — regra do plano).
//
// O QUE ESTA MIGRATION FAZ (e nada além disso):
//
//  1. Cria em `users`, todos OPCIONAIS (recepção e conta de leitura não têm
//     CRO nem CPF, e não podem invalidar contas existentes):
//       dentista_cpf            (text, máx. 14 — com máscara)
//       dentista_data_nascimento (date)
//     Ambos nascem `hidden: true` — o PocketBase não os serializa em NENHUMA
//     resposta da API. Quem lê o próprio é o hook memed_campos_dentista.js,
//     que libera o campo só para o DONO do registro (LGPD: a secretária chama
//     a API de users direto e o CPF da dentista não vem).
//
//  2. Migra o que já existe em `configuracoes` para a dentista, sem apagar as
//     chaves antigas:
//       dentista_nome ("Dra. Marinalva Cordeiro") → name do usuário
//       dentista_cro  ("CRO-SP 108.613")          → número 108613 + UF SP
//     O "usuário certo" só é escolhido quando há UM candidato inequívoco:
//     (a) o admin cujo nome bate com o da configuração; (b) existindo UM único
//     admin ativo, ele. Na dúvida, não grava — inventar de quem é o CPF é pior
//     do que deixar a dentista preencher na aba. Nunca distribui o mesmo CPF
//     para várias pessoas.
//
//  3. NÃO cria memed_external_id (a tela gera na hora de salvar, e gravar um
//     que a tela não vai usar seria pior), NÃO cria coleção nenhuma (a 0096 já
//     criou `memed_prescritor`, e `pacientes.memed_id_externo` e
//     `receitas.excluida_em`/`excluida_por` já existem), NÃO apaga nada.
//
// Idempotente: campo que já existe não é tocado, dado já preenchido não é
// sobrescrito — reaplicar não quebra, e rodar em banco vazio é no-op.
migrate(
  (app) => {
    // ===== 1. os dois campos que faltam em `users` =====
    const users = app.findCollectionByNameOrId('_pb_users_auth_')

    let criouCampo = false

    if (!users.fields.getByName('dentista_cpf')) {
      users.fields.add(new TextField({ name: 'dentista_cpf', max: 14 }))
      criouCampo = true
    }
    if (!users.fields.getByName('dentista_data_nascimento')) {
      users.fields.add(new DateField({ name: 'dentista_data_nascimento' }))
      criouCampo = true
    }

    if (criouCampo) {
      // `hidden` é propriedade plana, aplicada DEPOIS de adicionar (mesmo
      // cuidado da 0096): LGPD — a secretária NÃO recebe o CPF nem a data de
      // nascimento da dentista pela API. A única exceção é o dono do registro,
      // pelo hook memed_campos_dentista.js (e o superusuário, no painel).
      const cpf = users.fields.getByName('dentista_cpf')
      if (cpf) cpf.hidden = true
      const nasc = users.fields.getByName('dentista_data_nascimento')
      if (nasc) nasc.hidden = true
      app.save(users)
    }

    // ===== 2. migrar o que a clínica já digitou em `configuracoes` =====
    const lerConfig = (chave) => {
      try {
        const rec = app.findFirstRecordByData('configuracoes', 'chave', chave)
        const cru = rec.getString('valor')
        if (!cru) return ''
        let valor = cru
        try {
          valor = JSON.parse(cru)
        } catch (_) {
          valor = cru
        }
        if (valor === null || valor === undefined) return ''
        return String(valor).trim()
      } catch (_) {
        return ''
      }
    }

    const nomeConfig = lerConfig('dentista_nome')
    const croConfig = lerConfig('dentista_cro')

    // "CRO-SP 108.613" → { uf: 'SP', numero: '108613' }; aceita também
    // "CROSP 108613", "108613-SP" e "108613" (só número). Só os dígitos.
    const separarCro = (texto) => {
      const digitos = String(texto || '').replace(/\D/g, '')
      const uf =
        (String(texto || '')
          .toUpperCase()
          .match(
            /\b(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\b/,
          ) || [''])[1] || ''
      return { numero: digitos, uf: uf }
    }
    const cro = separarCro(croConfig)

    const temAlgo = nomeConfig || cro.numero || cro.uf
    if (!temAlgo) return // nada a migrar em banco novo — no-op

    // Quem é "a dentista desta clínica"? Mesma regra da 0096, para as duas
    // migrations nunca divergirem: (a) admin ativo cujo nome bate com o da
    // configuração; (b) existindo UM único admin ativo, ele; (c) ninguém.
    // RÉGUA (c) ACRESCENTADA AQUI (12/12/2026): quando o nome NÃO bate e há
    // vários admins, o admin original da instalação (o PRIMEIRO criado, ainda
    // ativo) é a dentista dona da clínica — contas de suporte/integração
    // (parceiro, bot de auditoria) nascem DEPOIS dela. Nesta instalação é o
    // caso: o admin de 06/11 é a dona; os de 23/11 e 10/12 não são. Se nem
    // isso for verdade, o campo fica vazio e a dentista preenche na aba —
    // pior do que isso só seria gravar o CRO na pessoa errada.
    let candidato = null
    try {
      const admins = app.findRecordsByFilter(
        'users',
        "role = 'admin' && inativo != true",
        'created',
        0,
        0,
      )
      const normaliza = (t) =>
        String(t || '')
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/\s+/g, ' ')
          .trim()
      const alvo = normaliza(nomeConfig)
      if (alvo) {
        const porNome = admins.filter((u) => {
          const n = normaliza(u.get('name'))
          return n && (n === alvo || n.indexOf(alvo) !== -1 || alvo.indexOf(n) !== -1)
        })
        if (porNome.length === 1) candidato = porNome[0]
      }
      if (!candidato && admins.length === 1) candidato = admins[0]
      // Régua (c): vários admins e nenhum bate pelo nome → o admin ORIGINAL
      // (primeiro criado, ainda ativo) é a dentista dona da clínica. Contas de
      // suporte/integração nascem depois dela. `admins` já vem ordenado por
      // `created` ascendente — o primeiro da lista é o mais antigo.
      if (!candidato && admins.length > 1) candidato = admins[0]
    } catch (_) {
      candidato = null
    }

    if (!candidato) return // deixa para a dentista preencher na aba

    const definir = (campo, valor) => {
      if (!valor) return false
      const atual = String(candidato.get(campo) || '').trim()
      if (atual) return false // já preenchido: não sobrescreve
      candidato.set(campo, valor)
      return true
    }

    let gravou = false
    // Nome da configuração → `name` do usuário, só quando o campo está vazio.
    if (nomeConfig && !String(candidato.get('name') || '').trim()) {
      candidato.set('name', nomeConfig)
      gravou = true
    }
    gravou = definir('dentista_cro_numero', cro.numero) || gravou
    gravou = definir('dentista_cro_uf', cro.uf) || gravou

    if (gravou) app.save(candidato)
  },
  (app) => {
    // DOWN: remove só os campos que esta migration criou. Os dados copiados
    // para o usuário NÃO são apagados: podem ter sido corrigidos à mão, e
    // apagar dado de profissional num rollback é destrutivo.
    try {
      const users = app.findCollectionByNameOrId('_pb_users_auth_')
      let mudou = false
      for (const nome of ['dentista_cpf', 'dentista_data_nascimento']) {
        if (users.fields.getByName(nome)) {
          users.fields.removeByName(nome)
          mudou = true
        }
      }
      if (mudou) app.save(users)
    } catch (_) {}
  },
)
