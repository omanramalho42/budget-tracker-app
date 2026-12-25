import { stopDebtorReminders } from '@/lib/debtor-invites'

/** Botão "cancelar inscrição" do próprio leitor de email (RFC 8058). */
export async function POST(request: Request) {
  const code = new URL(request.url).searchParams.get('c')
  if (code) await stopDebtorReminders(code)
  return new Response(null, { status: 204 })
}
