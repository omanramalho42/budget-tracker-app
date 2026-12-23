import { getTranslations } from "next-intl/server"
import { prisma } from "@/lib/prisma"
import { getUserTranslator } from "@/i18n/region"

export async function GET(request: Request) {
  const token = new URL(request.url).searchParams.get("token")
  const confirmation = await prisma.accountLinkConfirmation.findUnique({ where: { token: token! } })

  if (confirmation && confirmation.status === "pending") {
    await prisma.accountLinkConfirmation.update({
      where: { id: confirmation.id },
      data: { status: "declined", respondedAt: new Date() },
    })
  }
  const declined = confirmation
    ? (await getUserTranslator(confirmation.userId))("AccountLinkEmail.declined")
    : (await getTranslations("AccountLinkEmail"))("declined")
  return new Response(`<html><body><h1>${declined}</h1></body></html>`, {
    headers: { "content-type": "text/html; charset=utf-8" },
  })
}