/**
 * Versão e identificação da build que está rodando.
 *
 * POR QUE ESTE ARQUIVO MUDOU (10/12/2026)
 * ---------------------------------------
 * Ele lia `pkg.version` do package.json e o rodapé ficava SEMPRE uma versão
 * atrás do que o Skip reporta. Medido duas vezes seguidas, nesta ordem:
 *
 *   build 5eb476e -> skip_project_status dizia 0.0.331 | bundle servido dizia 0.0.330
 *   build e4b9156 -> skip_project_status dizia 0.0.332 | bundle servido dizia 0.0.331
 *
 * O motivo é a ordem do pipeline: o Skip COMPILA primeiro e CARIMBA a versão
 * depois. Então o build lê o package.json do build anterior e o rodapé mentia
 * por construção — justamente o número que se usa para diagnosticar cache.
 *
 * Também foi medido, e é a razão de existir este conserto:
 *   - nenhuma variável de ambiente do Skip carrega versão, commit ou hash;
 *   - o bundle NÃO contém o hash do commit em lugar nenhum;
 *   - `vite.config.ts` e `package.json` estão na lista `preventAI` do projeto,
 *     então NÃO dá para injetar a versão por `define` no build.
 * Ou seja: o caminho (a) da tarefa não é possível neste projeto, e o (c)
 * (arquivo VERSION lido em runtime) exigiria manter um arquivo à mão.
 *
 * O que ficou no lugar, e por quê:
 *
 * 1) VERSÃO DA BUILD, lida do package.json e corrigida pela ordem do pipeline.
 *    No build de desenvolvimento (o que o apply_changes gera e o preview serve)
 *    a versão do pacote é a do build anterior, então soma 1 — que é exatamente
 *    a versão que o Skip acabou de carimbar. Na publicação o Skip reconstrói o
 *    commit já carimbado, sem incrementar de novo (medido: commit e5e3957 =
 *    versão 0.0.330, e o bundle de produção daquele commit trazia 0.0.330),
 *    então em produção vale o próprio pacote. Preview, produção e a cópia do
 *    cPanel do MESMO commit passam a mostrar o MESMO número.
 *
 * 2) ID DA BUILD, o nome do arquivo do bundle que o navegador carregou
 *    (`/assets/index-6mIMYMES.js` -> `6mIMYMES`). Não depende de ordem de
 *    pipeline nem de contagem: vem do código que está de fato em execução.
 *    É o que responde "o navegador abriu a build nova?" sem margem de dúvida.
 *
 * NÃO volte a escrever versão à mão neste arquivo. O teste é o combinado:
 * buildar e comparar o rodapé do preview com o `version` do skip_project_status
 * na mesma build — os dois têm de ser iguais.
 */
import pkg from '../../package.json'

/** "0.0.331" -> "0.0.332" (sobe só o último número, como o Skip faz). */
function versaoSeguinte(versao: string): string {
  const partes = versao.split('.')
  const ultimo = parseInt(partes[partes.length - 1] ?? '0', 10) || 0
  partes[partes.length - 1] = String(ultimo + 1)
  return partes.join('.')
}

/**
 * Versão da build em execução, sem o "v" (ex.: "0.0.333").
 *
 * `import.meta.env.MODE` é substituído em tempo de build, então a comparação
 * não sobrevive ao bundle: ela já vira a decisão certa em cada um dos dois.
 */
export const VERSAO_BUILD_SEM_V: string =
  import.meta.env.MODE === 'development' ? versaoSeguinte(pkg.version) : pkg.version

/**
 * Identificador do bundle em execução: "/assets/index-6mIMYMES.js" -> "6mIMYMES".
 *
 * O hash do Vite pode conter hífen ("index-qe9y-5Hl"), então o corte é no
 * PRIMEIRO hífen — o que vem antes é o nome do chunk ("index", "Agenda").
 * Devolve '' quando o nome não tem cara de hash (ex.: dev sem minificar).
 */
function idDaBuild(): string {
  let url = ''
  try {
    if (typeof document !== 'undefined') {
      const entrada = document.querySelector('script[type="module"][src]')
      url = entrada?.getAttribute('src') ?? ''
    }
    if (!url) url = String(import.meta.url ?? '')
  } catch {
    return ''
  }
  const arquivo = url.split('?')[0].split('/').pop() ?? ''
  const semExtensao = arquivo.replace(/\.js$/, '')
  const primeiroHifen = semExtensao.indexOf('-')
  const id = primeiroHifen >= 0 ? semExtensao.slice(primeiroHifen + 1) : semExtensao
  return /^[A-Za-z0-9_-]{6,}$/.test(id) ? id : ''
}

/** Ex.: "v0.0.333" — o mesmo número que o Skip reporta para esta build. */
export const VERSAO_APP = 'v' + VERSAO_BUILD_SEM_V

/** Ex.: "6mIMYMES" — impressão digital do bundle em execução (pode vir vazia). */
export const BUILD_APP = idDaBuild()

/** Texto do rodapé: "v0.0.333 · build 6mIMYMES". */
export const RODAPE_VERSAO = BUILD_APP ? `${VERSAO_APP} · build ${BUILD_APP}` : VERSAO_APP
