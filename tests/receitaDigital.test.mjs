// Testes da REGRA da receita digital (Etapa 0).
//
// Rodar: node --test tests/receitaDigital.test.mjs
//
// O arquivo testado (src/lib/receitaDigital.ts) não importa nada: é regra pura,
// e por isso roda fora do navegador, direto no Node.
//
// Dois blocos:
//  1. REGRA DO DONO (09/12/2026): "verifica os campos obrigatórios e solicita
//     antes de prosseguir" — nome completo, CPF, data de nascimento e telefone.
//  2. PRONTIDÃO: os quatro itens com ✓/✗, e o receituário simples NUNCA bloqueado.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  camposObrigatoriosDoPaciente,
  pacienteLiberadoParaReceita,
  prontidaoReceitaDigital,
  cpfValido,
  telefoneParaPlataforma,
} from '../src/lib/receitaDigital.ts'

const PACIENTE_COMPLETO = {
  nome: 'Maria Aparecida Souza',
  cpf: '529.982.247-25', // CPF válido de teste
  data_nascimento: '1980-05-12 00:00:00.000Z',
  telefone: '(19) 99876-5432',
  email: 'maria.souza@teste.com',
}

test('paciente completo não gera pedido nenhum', () => {
  assert.deepEqual(camposObrigatoriosDoPaciente(PACIENTE_COMPLETO), [])
  assert.equal(pacienteLiberadoParaReceita(PACIENTE_COMPLETO), true)
})

test('paciente sem CPF recebe o pedido do CPF, e SÓ do CPF', () => {
  const faltam = camposObrigatoriosDoPaciente({ ...PACIENTE_COMPLETO, cpf: '' })
  assert.equal(faltam.length, 1)
  assert.equal(faltam[0].campo, 'cpf')
})

test('CPF inválido é pedido de novo (não basta estar preenchido)', () => {
  const faltam = camposObrigatoriosDoPaciente({ ...PACIENTE_COMPLETO, cpf: '111.111.111-11' })
  assert.equal(faltam.length, 1)
  assert.equal(faltam[0].campo, 'cpf')
  assert.match(faltam[0].motivo, /não é válido/i)
})

test('nome só com o primeiro nome pede o nome completo', () => {
  const faltam = camposObrigatoriosDoPaciente({ ...PACIENTE_COMPLETO, nome: 'Maria' })
  assert.equal(faltam.length, 1)
  assert.equal(faltam[0].campo, 'nome')
  assert.match(faltam[0].motivo, /sobrenome/i)
})

test('sem data de nascimento e sem telefone: os dois são pedidos', () => {
  const faltam = camposObrigatoriosDoPaciente({
    ...PACIENTE_COMPLETO,
    data_nascimento: '',
    telefone: '',
  })
  assert.deepEqual(
    faltam.map((f) => f.campo).sort(),
    ['data_nascimento', 'telefone'],
  )
})

test('e-mail é o quinto obrigatório (12/12/2026: exigência da Memed)', () => {
  const semEmail = camposObrigatoriosDoPaciente({ ...PACIENTE_COMPLETO, email: '' })
  assert.equal(semEmail.length, 1)
  assert.equal(semEmail[0].campo, 'email')
  const invalido = camposObrigatoriosDoPaciente({ ...PACIENTE_COMPLETO, email: 'sem-arroba' })
  assert.equal(invalido.length, 1)
  assert.equal(invalido[0].campo, 'email')
})

test('telefone fixo de 10 dígitos é aceito; menos que isso não', () => {
  assert.ok(telefoneParaPlataforma('(19) 3456-7890'))
  assert.equal(telefoneParaPlataforma('3456'), null)
})

test('prontidão sem nada configurado: 0 de 4 e receita simples disponível', () => {
  const p = prontidaoReceitaDigital({}, {}, null)
  assert.equal(p.memedConfigurada, false)
  assert.equal(p.certificadoValido, false)
  assert.equal(p.dentistaCompleta, false)
  assert.equal(p.pacienteCompleto, null)
  assert.equal(p.totalOk, 0)
  assert.equal(p.pronta, false)
  // o que garante "nada muda para quem não usa receita digital"
  assert.equal(p.simplesDisponivel, true)
})

test('prontidão com dentista completa: o item da dentista fica ok', () => {
  const p = prontidaoReceitaDigital(
    {
      nome: 'Mariana Silva',
      cpf: '529.982.247-25',
      cro_numero: '108613',
      cro_uf: 'SP',
      cro_cidade: 'Americana',
    },
    {},
    null,
  )
  assert.equal(p.dentistaCompleta, true)
  assert.equal(p.itens.find((i) => i.id === 'dentista').estado, 'ok')
  // ainda não está pronta: falta plataforma e certificado (Etapa 1)
  assert.equal(p.pronta, false)
})

test('prontidão liga os quatro itens quando tudo está preenchido', () => {
  const p = prontidaoReceitaDigital(
    {
      nome: 'Mariana Silva',
      cpf: '529.982.247-25',
      cro_numero: '108613',
      cro_uf: 'SP',
      cro_cidade: 'Americana',
    },
    { usuarioExterno: 'dentista-001', certificadoConfigurado: true },
    PACIENTE_COMPLETO,
  )
  assert.equal(p.memedConfigurada, true)
  assert.equal(p.certificadoValido, true)
  assert.equal(p.dentistaCompleta, true)
  assert.equal(p.pacienteCompleto, true)
  assert.equal(p.totalOk, 4)
  assert.equal(p.pronta, true)
})

test('UF do CRO inválida derruba o item da dentista', () => {
  const p = prontidaoReceitaDigital(
    {
      nome: 'Mariana Silva',
      cpf: '529.982.247-25',
      cro_numero: '108613',
      cro_uf: 'XX',
      cro_cidade: 'Americana',
    },
    {},
    null,
  )
  assert.equal(p.dentistaCompleta, false)
})

test('todo item em falta traz o que fazer', () => {
  const p = prontidaoReceitaDigital({}, {}, null)
  for (const item of p.itens.filter((i) => i.estado === 'falta')) {
    assert.ok(item.comoResolver.length > 10, `item ${item.id} sem orientação`)
  }
})

test('validação de CPF: aceita válido, recusa sequência repetida', () => {
  assert.equal(cpfValido('52998224725'), true)
  assert.equal(cpfValido('00000000000'), false)
  assert.equal(cpfValido('123'), false)
})
