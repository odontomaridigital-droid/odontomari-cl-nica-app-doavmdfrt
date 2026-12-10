// Teste da guarda de variáveis entre chaves do organizador de texto.
//
// Padrão do projeto (ver memória): Node puro não lê .ts nem roda a JSVM do
// PocketBase, então a função testada aqui é uma CÓPIA CONGELADA da lógica do
// hook pocketbase/hooks/texto_organizar.js (chavesDe + comparação de variáveis).
// Se a lógica do hook mudar, sincronizar a cópia aqui.
//
// Critério de aceite da especificação "Passo 1": organizar
// "Olá {paciente}, sua consulta é {data} às {hora} com {tipo}"
// mantém as QUATRO variáveis intactas no resultado.

import assert from 'node:assert/strict'

/**
 * CÓPIA CONGELADA da função chavesDe de pocketbase/hooks/texto_organizar.js.
 * Extrai os nomes (lowercase, sem espaços) das variáveis {assim} de um texto.
 */
function chavesDe(t) {
  const achadas = {}
  const re = /\{([^{}\n]+)\}/g
  let m
  while ((m = re.exec(t)) !== null) {
    achadas[m[1].trim().toLowerCase()] = true
  }
  return achadas
}

/**
 * CÓPIA CONGELADA da guarda do hook: dado o ditado original e o texto que a IA
 * devolveu, devolve true quando a organização PODE ser usada (todas as
 * variáveis que existiam no original continuam presentes) e false quando deve
 * ser descartada (volta o ditado cru).
 */
function organizacaoPodeSerUsada(original, organizado) {
  const nomesOriginais = Object.keys(chavesDe(original))
  if (nomesOriginais.length === 0) return true
  const devolvidas = chavesDe(organizado)
  for (const nome of nomesOriginais) {
    if (!devolvidas[nome]) return false
  }
  return true
}

const DITADO_LEMBRETE = 'Olá {paciente}, sua consulta é {data} às {hora} com {tipo}'

// 1. As quatro variáveis são reconhecidas no ditado
{
  const chaves = Object.keys(chavesDe(DITADO_LEMBRETE))
  assert.deepEqual(chaves.sort(), ['data', 'hora', 'paciente', 'tipo'])
  console.log('ok — as 4 variáveis {paciente} {data} {hora} {tipo} são reconhecidas no ditado')
}

// 2. IA devolve o texto com as variáveis intactas -> organização aceita
{
  const organizado =
    'Olá {paciente}, tudo bem? Sua consulta é {data} às {hora}, do tipo {tipo}. Até breve!'
  assert.equal(organizacaoPodeSerUsada(DITADO_LEMBRETE, organizado), true)
  console.log('ok — organização com as 4 variáveis intactas é ACEITA')
}

// 3. IA removeu {hora} -> organização descartada (volta o ditado cru)
{
  const organizado = 'Olá {paciente}, sua consulta é {data} com {tipo}.'
  assert.equal(organizacaoPodeSerUsada(DITADO_LEMBRETE, organizado), false)
  console.log('ok — organização que PERDE {hora} é DESCARTADA')
}

// 4. IA reescreveu a variável (maiúscula/traduziu) -> descartada
{
  const organizado = 'Olá {Paciente}, sua consulta é {data} às {hora} com {tipo}.'
  assert.equal(organizacaoPodeSerUsada(DITADO_LEMBRETE, organizado), false)
  const traduzido = 'Olá {paciente}, your appointment is {data} at {hora} with {tipo}.'
  assert.equal(organizacaoPodeSerUsada(DITADO_LEMBRETE, traduzido), false)
  console.log('ok — variável reescrita ({Paciente}, tradução) é DESCARTADA')
}

// 5. Texto sem variáveis -> sempre pode organizar
{
  assert.equal(
    organizacaoPodeSerUsada('Tomar 1 cápsula a cada 8 horas', 'Ingerir 1 cápsula 8/8h'),
    true,
  )
  console.log('ok — texto SEM variáveis organiza normalmente')
}

// 6. Chave que a IA acrescentou não impede (só a perda é bloqueada)
{
  const organizado = 'Olá {paciente}, sua consulta é {data} às {hora} com {tipo} na {clinica}.'
  assert.equal(organizacaoPodeSerUsada(DITADO_LEMBRETE, organizado), true)
  console.log('ok — variável ACRESCENTADA pela IA não bloqueia')
}

console.log('\nTodos os testes da guarda de variáveis passaram (6 cenários).')
