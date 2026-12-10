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

// SONDA TEMPORÁRIA — remover depois do diagnóstico
try {
  ;(globalThis as any).__DIAG_VERSAO = {
    pkgVersion: pkg.version,
    env: { ...(import.meta as any).env },
    url: String((import.meta as any).url),
    href: typeof window !== 'undefined' ? window.location.href : null,
    scripts:
      typeof document !== 'undefined'
        ? Array.from(document.querySelectorAll('script[src]')).map((s: any) =>
            s.getAttribute('src'),
          )
        : null,
    tt: (import.meta as any).env?.VITE_BUILD_REF ?? null,
  }
  console.log('[DIAG_VERSAO]', JSON.stringify((globalThis as any).__DIAG_VERSAO))
} catch (e) {
  console.log('[DIAG_VERSAO] erro', String(e))
}
