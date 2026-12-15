// Copia o worker do pdf.js (usado para ler PDFs no navegador) do pacote
// instalado para /public. Roda no postinstall, então o arquivo servido é
// sempre o da versão instalada e não fica versionado no git.
import { copyFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const pkgDir = dirname(require.resolve('pdfjs-dist/package.json'))
mkdirSync('public', { recursive: true })
copyFileSync(
  join(pkgDir, 'legacy', 'build', 'pdf.worker.min.mjs'),
  join('public', 'pdf.worker.min.mjs'),
)
