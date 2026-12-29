import { currentUser } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

import { isAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { blockchainEnabled } from "@/services/blockchain/client";
import { blockchainLink } from "@/services/blockchain/link";

/** Leva ao Blockchain Tracker com o convite para ligar as contas. */
export async function GET(request: Request) {
  const user = await currentUser();
  const account =
    user && blockchainEnabled() && (await isAdmin())
      ? await prisma.user.findUnique({
          where: { clerkUserId: user.id },
          select: { id: true },
        })
      : null;
  return NextResponse.redirect(
    account
      ? blockchainLink(
          process.env.BLOCKCHAIN_API_URL!,
          process.env.BLOCKCHAIN_API_KEY!,
          {
            id: account.id,
            name: user!.fullName || user!.firstName || "Budget",
          },
        )
      : new URL("/cofrinho", request.url),
  );
}
