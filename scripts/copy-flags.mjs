// Copia as bandeiras dos países do pacote instalado para /public/flags, como o
// copy-pdf-worker faz com o pdf.js. São imagens porque o Windows não desenha
// os emojis de bandeira: mostra só as letras do país.
import { cpSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

const require = createRequire(import.meta.url)
const pkgDir = dirname(require.resolve('country-flag-icons/package.json'))
cpSync(join(pkgDir, '3x2'), join('public', 'flags'), {
  recursive: true,
  filter: (source) => !/\.(css|zip)$/.test(source),
})
