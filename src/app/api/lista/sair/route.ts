import { leaveList } from '@/lib/leads'

/** Botão "cancelar inscrição" do próprio leitor de email (RFC 8058). */
export async function POST(request: Request) {
  const token = new URL(request.url).searchParams.get('c')
  if (token) await leaveList(token)
  return new Response(null, { status: 204 })
}
