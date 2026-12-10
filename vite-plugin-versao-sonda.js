/**
 * SONDA TEMPORÁRIA — não faz parte do app.
 *
 * Grava, no momento do build, tudo que pode identificar a build que está sendo
 * gerada: o package.json lido do DISCO (não o importado pelo bundle), o HEAD do
 * git, o conteúdo de .skip.config.json e as variáveis de ambiente do processo.
 *
 * Serve para decidir, com dado medido, de onde o rodapé deve ler a versão.
 * Remover depois do diagnóstico.
 */
import fs from 'node:fs'
import path from 'node:path'
import { execSync } from 'node:child_process'

function tryRead(file) {
  try {
    return fs.readFileSync(file, 'utf8')
  } catch (e) {
    return null
  }
}

function tryGit(args) {
  try {
    return execSync('git ' + args, {
      stdio: ['ignore', 'pipe', 'ignore'],
      cwd: process.cwd(),
    })
      .toString()
      .trim()
  } catch (e) {
    return 'ERRO: ' + (e && e.message ? e.message.split('\n')[0] : String(e))
  }
}

export default function versaoSondaPlugin() {
  const sonda = {
    quando: new Date().toISOString(),
    cwd: process.cwd(),
    argv: process.argv.slice(0, 3),
    node: process.version,
    packageJsonDisco: null,
    gitHead: null,
    gitDescribe: null,
    gitBranch: null,
    skipConfig: null,
    env: {},
  }

  try {
    const raw = tryRead(path.resolve(process.cwd(), 'package.json'))
    sonda.packageJsonDisco = raw ? JSON.parse(raw).version : null
  } catch (e) {
    sonda.packageJsonDisco = 'ERRO: ' + String(e)
  }

  sonda.gitHead = tryGit('rev-parse HEAD')
  sonda.gitDescribe = tryGit('describe --tags --always')
  sonda.gitBranch = tryGit('rev-parse --abbrev-ref HEAD')

  try {
    const raw = tryRead(path.resolve(process.cwd(), '.skip.config.json'))
    sonda.skipConfig = raw ? (JSON.parse(raw).deployment ?? null) : null
  } catch (e) {
    sonda.skipConfig = 'ERRO: ' + String(e)
  }

  for (const [k, v] of Object.entries(process.env)) {
    if (/skip|git|commit|sha|build|version|ref|ci$/i.test(k)) {
      sonda.env[k] = String(v).slice(0, 160)
    }
  }

  return {
    name: 'odontomari-versao-sonda',
    apply: 'build',
    configResolved(config) {
      sonda.viteMode = config.mode
      sonda.outDir = config.build.outDir
      const texto = JSON.stringify(sonda, null, 2)
      try {
        fs.writeFileSync(path.resolve(process.cwd(), 'versao-sonda.json'), texto)
      } catch (e) {
        console.log('[versao-sonda] falha ao gravar: ' + String(e))
      }
      console.log('[versao-sonda] ' + texto)
    },
  }
}
