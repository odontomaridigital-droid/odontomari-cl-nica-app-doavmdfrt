/**
 * Versão atual do app Odontomari.
 *
 * Lida DIRETAMENTE do package.json: antes era uma constante escrita à mão e
 * vivia ficando atrás do package.json (cada publicação do Skip incrementa a
 * versão do package.json, então o rodapé sempre mentia por uma versão). Quem
 * usa este número é a recepção, para diagnosticar cache: se o rodapé mostra
 * versão diferente da última publicada, o navegador está com build antigo.
 */
import pkg from '../../package.json'

export const VERSAO_APP = 'v' + pkg.version
