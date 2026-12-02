import { gerarIcones } from '../scripts/gerar-icones-odontomari.mjs'
import { gerarSW } from '../scripts/gerar-sw-odontomari.mjs'
import { readFileSync } from 'fs'

const pkg = JSON.parse(readFileSync('./package.json', 'utf-8'))
console.log('versão:', pkg.version)

gerarIcones(
  'src/assets/odontomari-logo-novo-87a22.png',
  ['public/icons', 'dev-dist/icons', 'dist/icons'],
  'public/favicon.ico',
)
gerarSW(pkg.version, ['public/sw.js', 'dev-dist/sw.js', 'dist/sw.js'])
console.log('OK - geradores rodados standalone')
