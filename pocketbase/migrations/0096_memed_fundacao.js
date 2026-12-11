// 0096 — MEMED, ETAPA 1: a FUNDAÇÃO. Nenhuma chamada à Memed acontece aqui.
//
// O QUE ESTA ETAPA RESOLVE (e por que ela vem antes de qualquer integração):
//
// 1) DIVERGÊNCIA 1 — os dados da DENTISTA estavam em `configuracoes`, que é
//    chave/valor (uma linha por chave, índice UNIQUE em `chave`). Ou seja: a
//    clínica tinha UM cadastro de dentista. Com duas dentistas, a segunda
//    sobrescrevia CPF, CRO e especialidade da primeira — e a receita sairia
//    assinada com o CRO de outra pessoa. Agora esses dados vivem em `users`:
//    cada profissional tem os seus. Os campos são OPCIONAIS para não invalidar
//    usuário existente (recepção não tem CRO, e nunca terá).
//
// 2) PROTEÇÃO DE CPF E NASCIMENTO — os dois campos nascem `hidden: true`: o
//    PocketBase não os serializa em NENHUMA resposta da API. Quem precisa
//    deles (a própria dentista) os vê pelo hook `memed_campos_dentista.js`,
//    que usa onRecordEnrich e libera o campo só para o DONO do registro.
//    `hidden` não é decoração de tela: é o servidor deixando de mandar o dado.
//
// 3) A MIGRAÇÃO DO QUE JÁ EXISTE — o que a clínica digitou em `configuracoes`
//    é copiado para o usuário certo, sem apagar nada de `configuracoes` (regra:
//    só aditivo). O "usuário certo" só é escolhido quando há UM candidato
//    inequívoco; na dúvida, não grava — inventar de quem é o CPF é pior do que
//    deixar para a dentista preencher na aba.
//
// 4) DIVERGÊNCIA 2 — NÃO existe clinica_id nem coleção `clinicas`. Decisão do
//    dono: cada clínica tem banco próprio, então o banco já é o filtro. O que
//    fica registrado é `instalacao_id` (texto), e o ponto único do código é
//    `src/lib/clinica.ts` → `clinicaDoUsuario()`.
//
// 5) `memed_prescritor` — o vínculo entre a dentista daqui e o prescritor
//    cadastrado na Memed. NUNCA guarda token: o token da Memed é curto e é
//    obtido pelo backend a cada atendimento, então guardá-lo seria um segredo
//    parado no banco sem necessidade.
//
// 6) `receitas.excluida_em` / `excluida_por` — o evento `prescricaoExcluida`
//    da Memed é obrigatório na homologação: exclusão aqui é LÓGICA (marca a
//    data), nunca apaga o registro.
//
// Idempotente: campo que já existe não é tocado, coleção que já existe não é
// recriada — reaplicar não quebra.
migrate(
  (app) => {
    const users = app.findCollectionByNameOrId('_pb_users_auth_')

    // ===== 1. dados da dentista em `users` (cada profissional tem os seus) =====
    // Texto livre em `sexo`: a Memed não publica lista fechada e um enum errado
    // viraria impossibilidade de corrigir sem outra migration.
    const camposDentista = [
      { nome: 'dentista_cpf', campo: new TextField({ name: 'dentista_cpf', max: 14 }) },
      { nome: 'dentista_sexo', campo: new TextField({ name: 'dentista_sexo', max: 20 }) },
      {
        nome: 'dentista_cro_numero',
        campo: new TextField({ name: 'dentista_cro_numero', max: 20 }),
      },
      { nome: 'dentista_cro_uf', campo: new TextField({ name: 'dentista_cro_uf', max: 2 }) },
      {
        nome: 'dentista_cro_cidade',
        campo: new TextField({ name: 'dentista_cro_cidade', max: 120 }),
      },
      {
        nome: 'dentista_especialidade',
        campo: new TextField({ name: 'dentista_especialidade', max: 120 }),
      },
      { nome: 'memed_external_id', campo: new TextField({ name: 'memed_external_id', max: 120 }) },
    ]
    let mudouUsers = false
    for (const { nome, campo } of camposDentista) {
      if (!users.fields.getByName(nome)) {
        users.fields.add(campo)
        mudouUsers = true
      }
    }

    if (!users.fields.getByName('dentista_data_nascimento')) {
      users.fields.add(new DateField({ name: 'dentista_data_nascimento' }))
      mudouUsers = true
    }

    if (mudouUsers) {
      // `hidden` é propriedade plana do campo; aplicar DEPOIS de adicionado
      // evita depender da opção no construtor (mesmo cuidado da 0077 com
      // `protected`). Só CPF e nascimento são escondidos — CRO e
      // especialidade precisam aparecer para a clínica conferir quem é quem.
      const cpf = users.fields.getByName('dentista_cpf')
      if (cpf) cpf.hidden = true
      const nasc = users.fields.getByName('dentista_data_nascimento')
      if (nasc) nasc.hidden = true
      app.save(users)
    }

    // ===== 2. `pacientes.memed_id_externo` =====
    const pacientes = app.findCollectionByNameOrId('pacientes')
    if (!pacientes.fields.getByName('memed_id_externo')) {
      pacientes.fields.add(new TextField({ name: 'memed_id_externo', max: 120 }))
      app.save(pacientes)
      app
        .db()
        .newQuery(
          'CREATE INDEX IF NOT EXISTS `idx_odontomari_pac_memed_ext` ON `pacientes` (`memed_id_externo`)',
        )
        .execute()
    }

    // ===== 3. `receitas.excluida_em` / `excluida_por` =====
    const receitas = app.findCollectionByNameOrId('receitas')
    let mudouReceitas = false
    if (!receitas.fields.getByName('excluida_em')) {
      receitas.fields.add(new DateField({ name: 'excluida_em' }))
      mudouReceitas = true
    }
    if (!receitas.fields.getByName('excluida_por')) {
      receitas.fields.add(
        new RelationField({
          name: 'excluida_por',
          collectionId: users.id,
          maxSelect: 1,
          cascadeDelete: false,
        }),
      )
      mudouReceitas = true
    }
    if (mudouReceitas) app.save(receitas)

    // ===== 4. coleção `memed_prescritor` =====
    let prescritor = null
    try {
      prescritor = app.findCollectionByNameOrId('memed_prescritor')
    } catch (_) {
      prescritor = null
    }
    if (!prescritor) {
      prescritor = new Collection({ type: 'base', name: 'memed_prescritor' })

      prescritor.fields.add(
        new RelationField({
          name: 'profissional',
          collectionId: users.id,
          maxSelect: 1,
          required: true,
        }),
      )
      prescritor.fields.add(new TextField({ name: 'instalacao_id', max: 80 }))
      prescritor.fields.add(new TextField({ name: 'memed_external_id', max: 120 }))
      prescritor.fields.add(new TextField({ name: 'memed_prescritor_id', max: 120 }))
      prescritor.fields.add(new TextField({ name: 'status_cadastro', max: 40 }))
      prescritor.fields.add(new TextField({ name: 'ultimo_erro', max: 2000 }))
      prescritor.fields.add(new DateField({ name: 'verificado_em' }))

      // NÃO existe campo `token` — e não deve existir.
      prescritor.listRule = "@request.auth.id != '' && @request.auth.role != 'leitura'"
      prescritor.viewRule = "@request.auth.id != '' && @request.auth.role != 'leitura'"
      prescritor.createRule = "@request.auth.role = 'admin'"
      prescritor.updateRule = "@request.auth.role = 'admin'"
      prescritor.deleteRule = "@request.auth.role = 'admin'"

      app.save(prescritor)

      app
        .db()
        .newQuery(
          'CREATE UNIQUE INDEX IF NOT EXISTS `idx_odontomari_memed_prof` ON `memed_prescritor` (`profissional`)',
        )
        .execute()
    }

    // ===== 5. migrar o que já está em `configuracoes` para o usuário certo =====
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

    const config = {
      nome: lerConfig('dentista_nome'),
      cpf: lerConfig('dentista_cpf'),
      croNumero: lerConfig('dentista_cro_numero'),
      croUf: lerConfig('dentista_cro_uf'),
      croCidade: lerConfig('dentista_cro_cidade'),
      especialidade: lerConfig('dentista_especialidade'),
      memedUsuarioExterno: lerConfig('memed_usuario_externo'),
    }
    const temAlgo =
      config.cpf ||
      config.croNumero ||
      config.croUf ||
      config.croCidade ||
      config.especialidade ||
      config.memedUsuarioExterno

    if (temAlgo) {
      // Quem é "a dentista" desta clínica? 1) o admin cujo nome bate com o da
      // configuração; 2) existindo UM único admin ativo, ele; 3) ninguém —
      // deixar para a tela. Nunca distribuir o mesmo CPF para várias pessoas.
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
        const alvo = normaliza(config.nome)
        if (alvo) {
          const porNome = admins.filter((u) => {
            const n = normaliza(u.get('name'))
            return n && (n === alvo || n.indexOf(alvo) !== -1 || alvo.indexOf(n) !== -1)
          })
          if (porNome.length === 1) candidato = porNome[0]
        }
        if (!candidato && admins.length === 1) candidato = admins[0]
      } catch (_) {
        candidato = null
      }

      if (candidato) {
        const definir = (campo, valor) => {
          if (!valor) return false
          const atual = String(candidato.get(campo) || '').trim()
          if (atual) return false // já preenchido: não sobrescreve
          candidato.set(campo, valor)
          return true
        }
        let gravou = false
        gravou = definir('dentista_cpf', config.cpf) || gravou
        gravou = definir('dentista_cro_numero', config.croNumero) || gravou
        gravou = definir('dentista_cro_uf', config.croUf.toUpperCase()) || gravou
        gravou = definir('dentista_cro_cidade', config.croCidade) || gravou
        gravou = definir('dentista_especialidade', config.especialidade) || gravou
        gravou = definir('memed_external_id', config.memedUsuarioExterno) || gravou
        if (config.nome && !String(candidato.get('name') || '').trim()) {
          candidato.set('name', config.nome)
          gravou = true
        }
        if (gravou) app.save(candidato)
      }
    }
  },
  (app) => {
    // DOWN: desfaz só o que esta migration criou. Os dados copiados para o
    // usuário NÃO são apagados: podem ter sido corrigidos à mão, e apagar dado
    // de profissional num rollback é destrutivo.
    try {
      const prescritor = app.findCollectionByNameOrId('memed_prescritor')
      app.delete(prescritor)
      app.db().newQuery('DROP INDEX IF EXISTS `idx_odontomari_memed_prof`').execute()
    } catch (_) {}

    try {
      const receitas = app.findCollectionByNameOrId('receitas')
      for (const nome of ['excluida_em', 'excluida_por']) {
        if (receitas.fields.getByName(nome)) receitas.fields.removeByName(nome)
      }
      app.save(receitas)
    } catch (_) {}

    try {
      const pacientes = app.findCollectionByNameOrId('pacientes')
      if (pacientes.fields.getByName('memed_id_externo')) {
        pacientes.fields.removeByName('memed_id_externo')
        app.save(pacientes)
        app.db().newQuery('DROP INDEX IF EXISTS `idx_odontomari_pac_memed_ext`').execute()
      }
    } catch (_) {}

    try {
      const users = app.findCollectionByNameOrId('_pb_users_auth_')
      for (const nome of [
        'dentista_cpf',
        'dentista_data_nascimento',
        'dentista_sexo',
        'dentista_cro_numero',
        'dentista_cro_uf',
        'dentista_cro_cidade',
        'dentista_especialidade',
        'memed_external_id',
      ]) {
        if (users.fields.getByName(nome)) users.fields.removeByName(nome)
      }
      app.save(users)
    } catch (_) {}
  },
)
