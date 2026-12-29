"use server";

import { currentUser } from "@clerk/nextjs/server";

import { isAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import {
  blockchainEnabled,
  blockchainSummary,
} from "@/services/blockchain/client";

/** Null esconde o atalho. Em teste, só o admin vê. */
export async function GetBlockchainShortcut() {
  if (!blockchainEnabled() || !(await isAdmin())) return null;
  const user = await currentUser();
  const account =
    user &&
    (await prisma.user.findUnique({
      where: { clerkUserId: user.id },
      select: { id: true },
    }));
  return account ? { summary: await blockchainSummary(account.id) } : null;
}
