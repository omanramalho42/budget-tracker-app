// Copia o pdf.js (usado para ler PDFs no navegador) do pacote instalado para
// /public/pdfjs. Roda no postinstall, então os arquivos servidos são sempre
// os da versão instalada e não ficam versionados no git.
//
// O pdf.js é carregado direto de /public (fora do webpack): assim o Next não
// gera um chunk para ele, o que evitava erros de "Loading chunk ... failed"
// e de minificação do worker.
import { copyFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const pkgDir = dirname(require.resolve('pdfjs-dist/package.json'))
const outDir = join('public', 'pdfjs')
mkdirSync(outDir, { recursive: true })

// build "legacy": traz polyfills (ex.: Promise.withResolvers) para
// navegadores um pouco mais antigos, como Safari 16
for (const file of ['pdf.min.mjs', 'pdf.worker.min.mjs']) {
  copyFileSync(join(pkgDir, 'legacy', 'build', file), join(outDir, file))
}
