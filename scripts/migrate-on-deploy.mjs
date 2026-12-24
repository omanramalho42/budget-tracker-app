// Aplica as migrations do Prisma no banco de produção antes do build da Vercel.
// Um preview nunca mexe no banco real. Se a migration falhar, o build para e a
// versão que já está no ar continua, porque o código novo depende das tabelas.
import { execFileSync } from 'node:child_process'

if (process.env.VERCEL_ENV === 'production') {
  const { DIRECT_URL, DATABASE_URL_UNPOOLED, DATABASE_URL = '' } = process.env
  // o Prisma trava a migration com um lock de sessão, que um pooler não segura
  const url =
    DIRECT_URL ||
    DATABASE_URL_UNPOOLED ||
    DATABASE_URL.replace(/-pooler(\.[^/?]*neon\.tech)/, '$1')
  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: url },
  })
} else console.log('Fora de produção: migrations não aplicadas.')
