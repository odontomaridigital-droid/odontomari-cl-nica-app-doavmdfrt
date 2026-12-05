// Executa a geração dos .docx de auditoria (ponto de entrada pelo QA/CI).
// Caminho: scripts/auditoria/*.mjs -> public/auditoria/*.docx
import { gerarAuditoria } from './gerar-auditoria.mjs'

gerarAuditoria()
  .then(() => {
    console.log('auditoria: geração concluída')
  })
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
