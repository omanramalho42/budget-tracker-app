// Aplica as migrations do Prisma no banco de produção durante o deploy da
// Vercel. Só roda em produção, para um preview nunca alterar o banco real.
// Se falhar, o deploy segue e o erro fica no log do build.
import { execSync } from 'node:child_process'

if (process.env.VERCEL_ENV !== 'production') {
  console.log('[migrate] fora da produção, migrations ignoradas')
  process.exit(0)
}

try {
  execSync('npx prisma migrate deploy', { stdio: 'inherit' })
} catch {
  console.warn(
    '[migrate] prisma migrate deploy falhou; confira o DATABASE_URL (sem pooler) e rode as migrations manualmente',
  )
}
