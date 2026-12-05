// Teste node (--test) do gerador de documentos de auditoria.
// Gera + valida cada .docx (assinatura ZIP, partes OOXML, contagem e nomes)
// e confere que o conteúdo funcional de cada módulo está na fonte correspondente.
import test from 'node:test'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { strict } from 'node:assert'

const AQUI = dirname(fileURLToPath(import.meta.url))
const DESTINO = join(AQUI, '..', 'public', 'auditoria')

test('geração de auditoria roda sem erro e produz 4 .docx válidos', () => {
  const r = spawnSync(process.execPath, [join(AQUI, 'rodar-auditoria.mjs')], { encoding: 'utf8' })
  strict.equal(r.status, 0, `geração falhou: ${r.stderr}`)

  const arquivos = readdirSync(DESTINO)
    .filter((f) => f.endsWith('.docx'))
    .sort()
  strict.equal(arquivos.length, 4, `esperava 4 .docx, achei: ${arquivos.join(', ')}`)

  const trechos = ['modulo1-acesso', 'modulo2-agenda', 'modulo3-pacientes', 'modulo4-prontuario']
  for (const trecho of trechos) {
    strict.ok(
      arquivos.some((a) => a.includes(trecho)),
      `faltou o docx do módulo: ${trecho}`,
    )
  }

  for (const nome of arquivos) {
    const b = readFileSync(join(DESTINO, nome))
    strict.ok(b.subarray(0, 2).toString('latin1') === 'PK', `${nome}: sem assinatura ZIP`)
    const fim = b.length - 22
    strict.equal(b.readUInt32LE(fim), 0x06054b50, `${nome}: EOCD ausente`)
    strict.ok(b.readUInt16LE(fim + 10) >= 5, `${nome}: poucas entradas no ZIP`)
    const raw = b.toString('latin1')
    strict.ok(raw.includes('word/document.xml'), `${nome}: sem document.xml`)
    strict.ok(raw.includes('word/styles.xml'), `${nome}: sem styles.xml`)
    strict.ok(b.length > 4000, `${nome}: arquivo pequeno demais (${b.length} bytes)`)
  }
})

test('conteúdo funcional de cada módulo existe na fonte correspondente', () => {
  const secoesPorModulo = {
    'modulo1.mjs': [
      'Tela de entrada (login)',
      'Recuperação de senha',
      'Perfis de acesso',
      'Minha conta',
      'Logs de auditoria',
      'Esqueceu a senha?',
      '6 meses',
    ],
    'modulo2.mjs': [
      'Visão semanal',
      'Criar consulta (novo agendamento)',
      'Editar, cancelar e marcar falta',
      'Bloqueios de agenda',
      'Dia inteiro e fins de semana',
      'Aniversariante do dia',
      'Depois / Abrir prontuário',
    ],
    'modulo3.mjs': [
      'Lista de pacientes e busca',
      'Cadastro completo',
      'Editar paciente',
      'Exclusão com motivo obrigatório (só admin)',
      'Atalho para o prontuário',
      'Pedido do paciente',
    ],
    'modulo4.mjs': [
      'Visão geral da ficha',
      'Histórico de consultas',
      'Anotações / evolução (só admin)',
      'Anexos (inclusive foto por câmera no celular)',
      'Aba financeira no prontuário',
      'Planejamento',
    ],
  }
  for (const [arquivo, secoes] of Object.entries(secoesPorModulo)) {
    const conteudo = readFileSync(join(AQUI, 'auditoria', arquivo), 'utf8')
    for (const secao of secoes) {
      strict.ok(conteudo.includes(secao), `${arquivo}: seção ausente: ${secao}`)
    }
    // Sem campo de observações (regra da clínica)
    strict.ok(
      !/campo de observações|seção de observações|Observações do auditor/i.test(conteudo),
      `${arquivo}: não deveria ter campo de observações`,
    )
    // Nomenclatura obrigatória
    strict.ok(!/\borçament/i.test(conteudo), `${arquivo}: usar 'Planejamento de Tratamento'`)
    // "receita" só aparece em receituário médico, nunca como valores recebidos
    const usosReceita = conteudo.match(/[^.]*\breceita\b[^.]*/gi) || []
    for (const uso of usosReceita) {
      strict.ok(
        /receitu[áa]ri|receita médica/i.test(uso),
        `${arquivo}: 'receita' usada como valor: ${uso.trim().slice(0, 80)}`,
      )
    }
  }
})
