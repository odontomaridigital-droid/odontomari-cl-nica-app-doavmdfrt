/**
 * SONDA TEMPORÁRIA — remover depois do diagnóstico.
 * Mede o que existe no bundle gerado pelo Skip: import.meta.env, import.meta.url.
 */
import pkg from '../../package.json'

const env: Record<string, unknown> = { ...(import.meta as any).env }

export const DIAG_ENV = JSON.stringify(env)
export const DIAG_URL: string = String((import.meta as any).url)
export const DIAG_PKG = pkg.version
