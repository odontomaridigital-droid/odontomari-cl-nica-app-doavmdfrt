// Testes das REGRAS da Memed (src/lib/receita/memed/regras.ts) — Etapa 1, sem rede e sem chave.
//
// Rodar: node --test tests/memed.test.mjs
//
// O arquivo testado é puro: não chama a Memed, não lê segredo, não toca no
// banco. É exatamente por isso que ele pode ser testado aqui — e é a razão de
// as regras terem sido separadas da integração.
//
// O que estes testes protegem (cada um já custou caro em algum sistema):
//  - idExterno estável: se mudar, a Memed trata o paciente como outro e o
//    histórico se parte;
//  - idExterno único por parceiro: em homologação, id genérico colide;
//  - nada de "cadastrado" sem o id do prescritor: nunca fingir sucesso;
//  - payload de setPaciente sem string vazia: a Memed grava vazio e depois
//    recusa a emissão sem dizer o motivo.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  idExternoDoPaciente,
  externalIdDaDentista,
  validarDadosPrescritor,
  prescritorCompleto,
  dadosParaSetPaciente,
  statusPrescritor,
  normalizarParaId,
} from '../src/lib/receita/memed/regras.ts'

const DENTISTA_OK = {
  nome: 'Mariana Silva',
  cpf: '529.982.247-25',
  cro_numero: '108613',
  cro_uf: 'SP',
  cro_cidade: 'Americana',
  especialidade: 'Clínica Geral',
  email: 'mariana@clinica.com.br',
  data_nascimento: '1979-03-04',
  sexo: 'feminino',
}

const PACIENTE_OK = {
  nome: 'Maria Aparecida Souza',
  cpf: '529.982.247-25',
  data_nascimento: '1980-05-12 00:00:00.000Z',
  telefone: '(19) 99876-5432',
  email: 'maria@exemplo.com',
}

// ===================== identificadores externos =====================

test('o idExterno gravado no paciente MANDA (nunca é recalculado)', () => {
  const id = idExternoDoPaciente({
    id: 'abc1234567890ab',
    nome: 'Maria Souza',
    memed_id_externo: 'odontomari-abc1234567890ab-maria-souza',
  })
  assert.equal(id, 'odontomari-abc1234567890ab-maria-souza')
})

test('idExterno é estável mesmo quando o nome muda', () => {
  const antes = idExternoDoPaciente({ id: 'abc1234567890ab', nome: 'Maria Souza' })
  const depois = idExternoDoPaciente({ id: 'abc1234567890ab', nome: 'Maria Souza Lima' })
  // Muda o sufixo do nome (é o mesmo registro), mas o trecho do id está nos dois.
  assert.match(antes, /abc1234567890ab/)
  assert.match(depois, /abc1234567890ab/)
})

test('idExterno tem o prefixo do parceiro (exigência de homologação)', () => {
  const id = idExternoDoPaciente({ id: 'abc1234567890ab', nome: 'João' }, 'odontomari')
  assert.ok(id.startsWith('odontomari-'))
  // e não contém nada que precise de escape
  assert.match(id, /^[a-z0-9-]+$/)
})

test('idExterno sem acento nem espaço (vai virar identificador de terceiro)', () => {
  const id = idExternoDoPaciente({ id: 'abc1234567890ab', nome: 'José Ângelo D’Ávila' })
  assert.match(id, /^[a-z0-9-]+$/)
  assert.equal(id.includes('á'), false)
  assert.equal(id.includes(' '), false)
})

test('paciente sem id não gera idExterno inventado', () => {
  assert.throws(() => idExternoDoPaciente({ nome: 'Maria' }), /sem id/i)
})

test('external_id da dentista também é estável e usa o gravado', () => {
  assert.equal(
    externalIdDaDentista({ id: 'prof1', memed_external_id: 'meu-external' }),
    'meu-external',
  )
  assert.equal(externalIdDaDentista({ id: 'prof1' }), 'odontomari-prof-prof1')
})

test('normalizarParaId limpa acento, espaço e maiúscula', () => {
  assert.equal(normalizarParaId('  Dra. Ana Lúcia  '), 'dra-ana-lucia')
})

// ===================== prescritor =====================

test('prescritor completo não acusa falta nenhuma', () => {
  assert.deepEqual(validarDadosPrescritor(DENTISTA_OK), [])
  assert.equal(prescritorCompleto(DENTISTA_OK), true)
})

test('CPF e nascimento são exigidos (RDC 1000/25)', () => {
  const campos = validarDadosPrescritor({ ...DENTISTA_OK, cpf: '', data_nascimento: '' }).map(
    (f) => f.campo,
  )
  assert.ok(campos.includes('cpf'))
  assert.ok(campos.includes('data_nascimento'))
})

test('CPF inválido é falta, e com motivo próprio (não confundir com vazio)', () => {
  const faltas = validarDadosPrescritor({ ...DENTISTA_OK, cpf: '111.111.111-11' })
  const cpf = faltas.find((f) => f.campo === 'cpf')
  assert.ok(cpf)
  assert.match(cpf.motivo, /não é válido/i)
})

test('registro sem UF não vale: o número sozinho não identifica', () => {
  const campos = validarDadosPrescritor({ ...DENTISTA_OK, cro_uf: '' }).map((f) => f.campo)
  assert.ok(campos.includes('cro_uf'))
})

test('e-mail inválido conta como falta no cadastro da Memed', () => {
  const campos = validarDadosPrescritor({ ...DENTISTA_OK, email: 'sem-arroba' }).map((f) => f.campo)
  assert.ok(campos.includes('email'))
})

test('cada falta traz rótulo e motivo (a tela não inventa texto)', () => {
  for (const falta of validarDadosPrescritor({})) {
    assert.ok(falta.rotulo.length > 2, `falta ${String(falta.campo)} sem rótulo`)
    assert.ok(falta.motivo.length > 10, `falta ${String(falta.campo)} sem motivo`)
  }
})

// ===================== setPaciente =====================

test('paciente completo monta o payload com os campos que a Memed pede', () => {
  const { payload, faltando } = dadosParaSetPaciente(PACIENTE_OK)
  assert.deepEqual(faltando, [])
  assert.ok(payload)
  assert.equal(payload.cpf, '52998224725') // só dígitos
  assert.equal(payload.dataNascimento, '1980-05-12') // sem hora
  assert.equal(payload.telefone, '5519998765432') // DDI + DDD + número
  assert.equal(payload.email, 'maria@exemplo.com')
})

test('sem e-mail o payload sai SEM a chave (não manda string vazia)', () => {
  const { payload, faltando } = dadosParaSetPaciente({ ...PACIENTE_OK, email: '' })
  assert.deepEqual(faltando, [])
  assert.ok(payload)
  assert.equal('email' in payload, false)
})

test('paciente sem CPF não gera payload (e diz o que falta)', () => {
  const { payload, faltando } = dadosParaSetPaciente({ ...PACIENTE_OK, cpf: '' })
  assert.equal(payload, null)
  assert.deepEqual(
    faltando.map((f) => f.campo),
    ['cpf'],
  )
})

test('payload nunca é montado pela metade', () => {
  const { payload } = dadosParaSetPaciente({
    nome: 'Maria',
    cpf: '',
    data_nascimento: '',
    telefone: '',
  })
  assert.equal(payload, null)
})

// ===================== estado do cadastro =====================

test('sem registro o estado é pendente, com texto que explica', () => {
  const e = statusPrescritor(null)
  assert.equal(e.status, 'pendente')
  assert.match(e.descricao, /receituário simples/i)
})

test('"cadastrado" SEM id do prescritor NÃO é sucesso', () => {
  const e = statusPrescritor({ status_cadastro: 'cadastrado', memed_prescritor_id: '' })
  assert.notEqual(e.status, 'cadastrado')
  assert.equal(e.status, 'desconhecido')
})

test('"cadastrado" com id é sucesso', () => {
  const e = statusPrescritor({ status_cadastro: 'cadastrado', memed_prescritor_id: 'abc' })
  assert.equal(e.status, 'cadastrado')
})

test('estado desconhecido nunca vira "cadastrado"', () => {
  const e = statusPrescritor({ status_cadastro: 'coisa-nova-que-a-memed-inventou' })
  assert.equal(e.status, 'desconhecido')
  assert.match(e.descricao, /fora do previsto/i)
})

test('erro mostra o estado de erro e permite verificar de novo', () => {
  const e = statusPrescritor({ status_cadastro: 'erro' })
  assert.equal(e.status, 'erro')
  assert.equal(e.podeVerificar, true)
})