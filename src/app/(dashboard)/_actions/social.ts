'use server'

import { z } from 'zod'

import { CreateTransaction } from '@/app/(dashboard)/transactions/_actions/transactions/transactions'
import { getNotificationUserId } from '@/lib/notifications'
import { prisma } from '@/lib/prisma'
import { formatDay, parseDay } from '@/lib/reminders'
import * as social from '@/lib/social'
import { todayInBrazil } from '@/lib/whatsapp-assistant/understand'
import {
  billSchema,
  linkSchema,
  targetSchema,
  usernameSchema,
  type BillInput,
  type InviteLinkInput,
  type InviteTarget,
  type SocialErrorCode,
} from '@/schema/social'

export type SocialResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: SocialErrorCode }

const id = z.string().uuid()
const token = z.string().regex(/^[\w-]{16,64}$/)

async function currentUserId() {
  const userId = await getNotificationUserId()
  if (!userId) throw new Error('Sign in again')
  return userId
}

/** Em produção, a mensagem de um erro não chega à tela: vai como resposta. */
async function run<T>(
  work: (userId: string) => Promise<T>,
): Promise<SocialResult<T>> {
  try {
    return { ok: true, data: await work(await currentUserId()) }
  } catch (error) {
    if (error instanceof social.SocialError)
      return { ok: false, error: error.code }
    if (error instanceof z.ZodError) return { ok: false, error: 'invalid' }
    console.error('Falha em amigos e contas divididas.', error)
    return { ok: false, error: 'failed' }
  }
}

export async function GetSocial() {
  return social.socialOverview(await currentUserId())
}

export async function GetSocialPending() {
  const userId = await getNotificationUserId()
  return userId ? social.socialPending(userId) : 0
}

export async function SearchPeople(query: string) {
  return social.searchPeople(await currentUserId(), z.string().parse(query))
}

/** Vazio, a pessoa deixa de aparecer na busca. */
export async function SetUsername(username: string) {
  return run((userId) =>
    social.setUsername(
      userId,
      username.trim() ? usernameSchema.parse(username) : null,
    ),
  )
}

export async function RequestFriend(target: InviteTarget) {
  return run((userId) =>
    social.requestFriend(userId, targetSchema.parse(target)),
  )
}

export async function RemoveFriend(friendId: string) {
  return run((userId) => social.removeFriend(userId, id.parse(friendId)))
}

export async function InviteToGoal(goalId: string, target: InviteTarget) {
  return run((userId) =>
    social.inviteToGoal(userId, id.parse(goalId), targetSchema.parse(target)),
  )
}

export async function CreateInviteLink(input: InviteLinkInput) {
  return run((userId) => social.inviteLink(userId, linkSchema.parse(input)))
}

/** Para a comemoração aberta pelo aviso de que alguém entrou no cofrinho. */
export async function GetGoalJoin(value: string) {
  return social.goalJoinOf(await currentUserId(), id.parse(value))
}

export async function AcceptInvite(value: string) {
  return run((userId) => social.acceptInvite(userId, token.parse(value)))
}

export async function CloseInvite(value: string) {
  return run((userId) => social.closeInvite(userId, token.parse(value)))
}

/** Sair do cofrinho ou, sendo o dono, tirar alguém dele. */
export async function LeaveGoal(goalId: string, personId?: string) {
  return run((userId) =>
    personId
      ? personId === userId
        ? Promise.reject(new social.SocialError('invalid'))
        : social.leaveGoal(id.parse(personId), id.parse(goalId), userId)
      : social.leaveGoal(userId, id.parse(goalId)),
  )
}

/** O gasto que a pessoa escolheu dividir. */
export async function GetExpenseToSplit(transactionId: string) {
  const userId = await currentUserId()
  const transaction = await prisma.transaction.findFirst({
    where: { id: id.parse(transactionId), userId, type: 'expanse' },
    include: { sharedBill: { select: { id: true } } },
  })
  return (
    transaction && {
      id: transaction.id,
      title: transaction.description.slice(0, 80),
      totalCents: Math.round(transaction.amount * 100),
      date: formatDay(transaction.date),
      split: Boolean(transaction.sharedBill),
    }
  )
}

/** Lança a transação sem derrubar o que já foi gravado. */
async function record(
  userId: string,
  type: 'income' | 'expanse',
  description: string,
  cents: number,
  currency: string,
  day: string,
) {
  const settings = await prisma.userSettings.findUnique({
    where: { userId },
    select: { currency: true },
  })
  // o app não converte moedas: o valor entraria errado
  if ((settings?.currency || 'BRL') !== currency) return false
  try {
    await CreateTransaction({
      type,
      description,
      amount: cents / 100,
      date: parseDay(day),
    })
    return true
  } catch (error) {
    console.error('A divisão foi salva, mas a transação não.', error)
    return false
  }
}

export async function CreateBill(input: BillInput) {
  return run(async (userId) => {
    const data = billSchema.parse(input)
    const bill = await social.createBill(userId, data)
    return {
      recorded:
        data.record && !data.transactionId
          ? await record(
              userId,
              'expanse',
              bill.title,
              bill.totalCents,
              bill.currency,
              data.date,
            )
          : null,
    }
  })
}

export async function DeleteBill(billId: string) {
  return run((userId) => social.deleteBill(userId, id.parse(billId)))
}

export async function ChangeShare(
  shareId: string,
  action: social.ShareAction,
  /** Também lança a minha parte ou o que recebi nas transações. */
  addTransaction = false,
) {
  return run(async (userId) => {
    if (!Object.hasOwn(social.SHARE_ACTIONS, action))
      throw new social.SocialError('invalid')
    const share = await social.changeShare(userId, id.parse(shareId), action)
    const field =
      action === 'claim'
        ? 'expenseRecorded'
        : action === 'settle'
          ? 'incomeRecorded'
          : null
    if (!addTransaction || !field) return { recorded: null }
    // marcado antes de lançar: repetir o pagamento não lança em dobro
    const { count } = await prisma.billShare.updateMany({
      where: { id: share.id, [field]: false },
      data: { [field]: true },
    })
    if (!count) return { recorded: null }
    const recorded = await record(
      userId,
      action === 'claim' ? 'expanse' : 'income',
      action === 'claim'
        ? share.bill.title
        : `${share.bill.title} · ${share.name}`,
      share.cents,
      share.bill.currency,
      todayInBrazil(),
    )
    if (!recorded)
      await prisma.billShare.updateMany({
        where: { id: share.id },
        data: { [field]: false },
      })
    return { recorded }
  })
}

export async function RemindShare(shareId: string) {
  return run((userId) =>
    social.remindShare(userId, id.parse(shareId), todayInBrazil()),
  )
}
