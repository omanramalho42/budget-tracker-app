import 'server-only'
import { randomBytes } from 'node:crypto'

import { Prisma } from '@prisma/client'

import { isOpen } from '@/lib/bill-split'
import { prisma } from '@/lib/prisma'
import { formatDay, inviterName, parseDay } from '@/lib/reminders'
import {
  NO_NAME,
  socialNoticeData,
  socialNoticeKey,
} from '@/lib/social-notices'
import { notifyPeople } from '@/lib/social-notify'
import type {
  BillInput,
  InviteLinkInput,
  InviteTarget,
  SocialErrorCode,
} from '@/schema/social'

/** Erro que a tela sabe explicar. */
export class SocialError extends Error {
  constructor(readonly code: SocialErrorCode) {
    super(code)
  }
}
const fail = (code: SocialErrorCode): never => {
  throw new SocialError(code)
}

type Tx = Prisma.TransactionClient
const DAY_MS = 86_400_000
const LINK_DAYS = 7
/** Um convite recusado não pode ser repetido antes disso. */
const DECLINE_DAYS = 30
const MAX_PENDING = 30
/** Pessoas em um cofrinho, contando o dono. */
export const MAX_GOAL_PEOPLE = 10

const personFields = {
  id: true,
  firstName: true,
  lastName: true,
  username: true,
  imageUrl: true,
} as const
type PersonRow = Prisma.UserGetPayload<{ select: typeof personFields }>

/** O que uma pessoa vê da outra: nome, foto e @, nunca o email. */
export const toPerson = (user: PersonRow) => ({
  id: user.id,
  name: inviterName(user) || (user.username ? `@${user.username}` : ''),
  username: user.username,
  imageUrl: user.imageUrl,
})
export type Person = ReturnType<typeof toPerson>
export { personFields }

const pair = (a: string, b: string) =>
  a < b ? { lowId: a, highId: b } : { lowId: b, highId: a }

const befriend = (tx: Tx, a: string, b: string) =>
  tx.friendship.upsert({
    where: { lowId_highId: pair(a, b) },
    create: pair(a, b),
    update: {},
  })

export const areFriends = async (a: string, b: string) =>
  Boolean(
    await prisma.friendship.findUnique({
      where: { lowId_highId: pair(a, b) },
      select: { id: true },
    }),
  )

export async function nameOf(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: personFields,
  })
  return toPerson(user).name || NO_NAME
}

// ---------------------------------------------------------------- pessoas

export async function setUsername(userId: string, username: string | null) {
  try {
    await prisma.user.update({ where: { id: userId }, data: { username } })
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    )
      fail('taken')
    throw error
  }
}

/** Só encontra quem escolheu um @, por ele ou pelo nome. */
export async function searchPeople(userId: string, text: string) {
  const query = text.trim().replace(/^@/, '').slice(0, 60)
  if (query.length < 3) return []
  // no ILIKE, % e _ valem qualquer texto
  const term = query.replace(/[\\%_]/g, '\\$&')
  const words = term.split(/\s+/)
  const users = await prisma.user.findMany({
    where: {
      id: { not: userId },
      username: { not: null },
      OR: [
        { username: { startsWith: term.toLowerCase() } },
        {
          AND: words.map((word) => ({
            OR: [
              { firstName: { contains: word, mode: 'insensitive' as const } },
              { lastName: { contains: word, mode: 'insensitive' as const } },
            ],
          })),
        },
      ],
    },
    orderBy: { username: 'asc' },
    take: 8,
    select: personFields,
  })
  const ids = users.map(({ id }) => id)
  const [friends, invites] = await Promise.all([
    prisma.friendship.findMany({
      where: {
        OR: [
          { lowId: userId, highId: { in: ids } },
          { highId: userId, lowId: { in: ids } },
        ],
      },
    }),
    prisma.socialInvite.findMany({
      where: {
        ...openInvite(),
        kind: 'friend',
        senderId: userId,
        recipientId: { in: ids },
      },
      select: { recipientId: true },
    }),
  ])
  return users.map((user) => ({
    ...toPerson(user),
    relation: friends.some(
      ({ lowId, highId }) => lowId === user.id || highId === user.id,
    )
      ? ('friend' as const)
      : invites.some(({ recipientId }) => recipientId === user.id)
        ? ('invited' as const)
        : ('none' as const),
  }))
}

export async function removeFriend(userId: string, friendId: string) {
  await prisma.$transaction([
    prisma.friendship.deleteMany({ where: pair(userId, friendId) }),
    prisma.socialInvite.updateMany({
      where: {
        status: 'pending',
        OR: [
          { senderId: userId, recipientId: friendId },
          { senderId: friendId, recipientId: userId },
        ],
      },
      data: { status: 'canceled', respondedAt: new Date() },
    }),
  ])
}

// --------------------------------------------------------------- convites

const openInvite = () => ({ status: 'pending', expiresAt: { gt: new Date() } })
const newInvite = () => ({
  token: randomBytes(16).toString('base64url'),
  expiresAt: new Date(Date.now() + LINK_DAYS * DAY_MS),
})

async function findTarget(userId: string, target: InviteTarget) {
  const user = await prisma.user.findUnique({
    where:
      'username' in target
        ? { username: target.username }
        : { id: target.friendId },
    select: { id: true },
  })
  if (!user) return fail('notFound')
  if (user.id === userId) return fail('own')
  // o id só vale para quem já é amigo; os outros são achados pelo @
  if ('friendId' in target && !(await areFriends(userId, user.id)))
    return fail('notFriend')
  return user.id
}

async function sendInvite(
  senderId: string,
  recipientId: string,
  subject: { kind: 'friend' } | { kind: 'goal'; goalId: string },
) {
  const same = { senderId, recipientId, ...subject }
  const [open, declined, pending] = await Promise.all([
    prisma.socialInvite.findFirst({ where: { ...same, ...openInvite() } }),
    prisma.socialInvite.findFirst({
      where: {
        ...same,
        status: 'declined',
        respondedAt: { gt: new Date(Date.now() - DECLINE_DAYS * DAY_MS) },
      },
    }),
    prisma.socialInvite.count({
      where: { senderId, recipientId: { not: null }, ...openInvite() },
    }),
  ])
  if (open) return null
  if (declined) return fail('recently')
  if (pending >= MAX_PENDING) return fail('tooMany')
  return prisma.socialInvite.create({ data: { ...same, ...newInvite() } })
}

/** Pede amizade. Se a outra pessoa já tinha pedido, os dois viram amigos. */
export async function requestFriend(userId: string, target: InviteTarget) {
  const recipientId = await findTarget(userId, target)
  if (await areFriends(userId, recipientId)) return 'friend' as const
  const theirs = await prisma.socialInvite.findFirst({
    where: {
      ...openInvite(),
      kind: 'friend',
      senderId: recipientId,
      recipientId: userId,
    },
  })
  if (theirs) {
    await acceptInvite(userId, theirs.token)
    return 'friend' as const
  }
  const invite = await sendInvite(userId, recipientId, { kind: 'friend' })
  if (invite)
    await notifyPeople(
      [recipientId],
      { event: 'friend_request', person: await nameOf(userId) },
      invite.id,
    )
  return 'invited' as const
}

async function ownGoal(userId: string, goalId: string) {
  const goal = await prisma.savingsGoal.findFirst({
    where: { id: goalId, userId, archived: false },
    include: { members: { select: { userId: true } } },
  })
  if (!goal) return fail('notFound')
  return goal
}

export async function inviteToGoal(
  userId: string,
  goalId: string,
  target: InviteTarget,
) {
  const [goal, recipientId] = await Promise.all([
    ownGoal(userId, goalId),
    findTarget(userId, target),
  ])
  if (goal.members.some((member) => member.userId === recipientId))
    return fail('alreadyIn')
  if (goal.members.length + 1 >= MAX_GOAL_PEOPLE) return fail('full')
  const invite = await sendInvite(userId, recipientId, { kind: 'goal', goalId })
  if (invite)
    await notifyPeople(
      [recipientId],
      {
        event: 'goal_invite',
        person: await nameOf(userId),
        title: goal.name,
      },
      invite.id,
    )
}

/** Token do link em aberto para o mesmo assunto, ou de um novo. */
export async function inviteLink(userId: string, input: InviteLinkInput) {
  const subject: Pick<
    Prisma.SocialInviteUncheckedCreateInput,
    'kind' | 'goalId' | 'shareId' | 'itemsId'
  > = { kind: input.kind }
  if (input.kind === 'goal') {
    const goal = await ownGoal(userId, input.goalId)
    if (goal.members.length + 1 >= MAX_GOAL_PEOPLE) return fail('full')
    subject.goalId = goal.id
  }
  if (input.kind === 'bill') {
    const share = await prisma.billShare.findFirst({
      where: {
        id: input.shareId,
        personId: null,
        status: 'pending',
        bill: { ownerId: userId },
      },
    })
    if (!share) return fail('changed')
    subject.shareId = share.id
  }
  if (input.kind === 'items') {
    const items = await prisma.itemShare.findFirst({
      where: {
        id: input.itemsId,
        senderId: userId,
        recipientId: null,
        status: 'pending',
      },
    })
    if (!items) return fail('changed')
    subject.itemsId = items.id
  }
  const same = { senderId: userId, recipientId: null, ...subject }
  const open = await prisma.socialInvite.findFirst({
    where: {
      ...same,
      status: 'pending',
      // perto de vencer, quem recebe teria pouco tempo para abrir
      expiresAt: { gt: new Date(Date.now() + DAY_MS) },
    },
  })
  const { token } =
    open ??
    (await prisma.socialInvite.create({ data: { ...same, ...newInvite() } }))
  return token
}

const inviteDetails = {
  sender: { select: personFields },
  goal: {
    include: { _count: { select: { members: true } } },
  },
  share: { include: { bill: true } },
  items: true,
} as const

/** O convite como a página pública o mostra; null se não serve mais. */
export async function readInvite(token: string, viewerId: string | null) {
  const invite = await prisma.socialInvite.findUnique({
    where: { token },
    include: inviteDetails,
  })
  if (!invite) return null
  // convite para uma pessoa certa: ninguém mais vê o que há nele
  if (invite.recipientId && invite.recipientId !== viewerId) return null
  const { goal, share, items, sender } = invite
  const joined =
    viewerId !== null &&
    viewerId !== sender.id &&
    (invite.kind === 'goal'
      ? goal?.userId === viewerId ||
        Boolean(
          goal &&
          (await prisma.goalMember.findUnique({
            where: { goalId_userId: { goalId: goal.id, userId: viewerId } },
          })),
        )
      : invite.kind === 'bill'
        ? share?.personId === viewerId
        : invite.kind === 'items'
          ? items?.recipientId === viewerId
          : await areFriends(viewerId, sender.id))
  const open =
    invite.status === 'pending' &&
    invite.expiresAt > new Date() &&
    (invite.kind !== 'goal' ||
      Boolean(goal && !goal.archived && goal.userId === sender.id)) &&
    (invite.kind !== 'bill' || Boolean(share && !share.personId)) &&
    (invite.kind !== 'items' || Boolean(items && !items.recipientId))
  if (!open && !joined) return null
  return {
    kind: invite.kind as InviteKind,
    sender: toPerson(sender),
    own: viewerId === sender.id,
    joined,
    goal: goal && {
      name: goal.name,
      icon: goal.icon,
      people: goal._count.members + 1,
    },
    bill: share && {
      title: share.bill.title,
      cents: share.cents,
      currency: share.bill.currency,
      date: formatDay(share.bill.date),
    },
    items: items && {
      count: Array.isArray(items.entries) ? items.entries.length : 0,
    },
  }
}

type InviteKind = 'friend' | 'goal' | 'bill' | 'items'

export async function acceptInvite(userId: string, token: string) {
  const invite = await prisma.socialInvite.findUnique({
    where: { token },
    include: inviteDetails,
  })
  if (!invite || (invite.recipientId && invite.recipientId !== userId))
    return fail('expired')
  const { senderId, goal, share, items } = invite
  if (senderId === userId) return fail('own')

  await prisma.$transaction(async (tx) => {
    // travado, o convite não pode ser cancelado nem usado duas vezes no meio
    await tx.$queryRaw`SELECT "id" FROM "SocialInvite" WHERE "id" = ${invite.id} FOR UPDATE`
    const current = await tx.socialInvite.findUniqueOrThrow({
      where: { id: invite.id },
    })
    if (current.status !== 'pending' || current.expiresAt <= new Date())
      return fail('expired')
    if (invite.kind === 'goal') {
      if (!goal) return fail('expired')
      // com a linha travada, dois aceites não passam do limite de pessoas
      await tx.$queryRaw`SELECT "id" FROM "SavingsGoal" WHERE "id" = ${goal.id} FOR UPDATE`
      const { userId: ownerId, archived } =
        await tx.savingsGoal.findUniqueOrThrow({ where: { id: goal.id } })
      if (archived || ownerId !== senderId) return fail('expired')
      const members = await tx.goalMember.findMany({
        where: { goalId: goal.id },
      })
      if (members.some((member) => member.userId === userId))
        return fail('alreadyIn')
      if (members.length + 1 >= MAX_GOAL_PEOPLE) return fail('full')
      await tx.goalMember.create({ data: { goalId: goal.id, userId } })
    }
    if (invite.kind === 'bill') {
      if (!share) return fail('expired')
      const already = await tx.billShare.count({
        where: { billId: share.billId, personId: userId },
      })
      if (already) return fail('alreadyIn')
      const { count } = await tx.billShare.updateMany({
        where: { id: share.id, personId: null },
        data: { personId: userId },
      })
      if (!count) return fail('expired')
    }
    if (invite.kind === 'items') {
      const { count } = await tx.itemShare.updateMany({
        where: { id: items?.id ?? '', recipientId: null, status: 'pending' },
        data: { recipientId: userId },
      })
      if (!count) return fail('expired')
    }
    await befriend(tx, senderId, userId)
    // o link de amizade ou de cofrinho serve para mais de uma pessoa
    await tx.socialInvite.updateMany({
      where: {
        status: 'pending',
        OR: [
          ...(invite.recipientId ||
          invite.kind === 'bill' ||
          invite.kind === 'items'
            ? [{ id: invite.id }]
            : []),
          // os pedidos de amizade entre os dois já estão resolvidos
          { kind: 'friend', senderId, recipientId: userId },
          { kind: 'friend', senderId: userId, recipientId: senderId },
          ...(goal
            ? [{ kind: 'goal', goalId: goal.id, recipientId: userId }]
            : []),
        ],
      },
      data: { status: 'accepted', respondedAt: new Date() },
    })
  })
  const person = await nameOf(userId)
  await notifyPeople(
    [senderId],
    invite.kind === 'goal' && goal
      ? { event: 'goal_joined', person, title: goal.name }
      : { event: 'friend_joined', person },
    invite.id,
    userId,
  )
  return invite.kind as InviteKind
}

/** Quem entrou em qual cofrinho, a partir do aviso que a própria pessoa recebeu. */
export async function goalJoinOf(userId: string, noticeId: string) {
  const notice = await prisma.budgetNotification.findFirst({
    where: {
      id: noticeId,
      userId,
      dedupeKey: { startsWith: socialNoticeKey('goal_joined', userId) },
    },
    select: { dedupeKey: true, data: true },
  })
  const data = socialNoticeData.safeParse(notice?.data)
  if (!notice || !data.success) return null
  // o nome é o do dia em que a pessoa entrou; a foto, a de agora
  const joinerId = notice.dedupeKey.split(':').pop()
  const joiner = await prisma.user.findUnique({
    where: { id: joinerId },
    select: personFields,
  })
  const { person } = data.data
  return {
    person: {
      name: person === NO_NAME ? (joiner ? toPerson(joiner).name : '') : person,
      imageUrl: joiner?.imageUrl ?? null,
    },
    goal: data.data.title ?? '',
    me: false,
  }
}

/** Quem recebeu recusa; quem enviou cancela. */
export async function closeInvite(userId: string, token: string) {
  await prisma.socialInvite.updateMany({
    where: { token, status: 'pending', recipientId: userId },
    data: { status: 'declined', respondedAt: new Date() },
  })
  await prisma.socialInvite.updateMany({
    where: { token, status: 'pending', senderId: userId },
    data: { status: 'canceled', respondedAt: new Date() },
  })
}

// --------------------------------------------------------------- cofrinho

/** Tudo o que a pessoa pode ver no cofrinho: os dela e os em conjunto. */
export const visibleGoals = (userId: string) => ({
  OR: [{ userId }, { members: { some: { userId } } }],
})

/**
 * Tira a pessoa do cofrinho. O dinheiro dela está na conta dela, então o valor
 * que ela guardou sai junto. Se for o dono, quem entrou primeiro assume.
 */
export async function leaveGoal(
  userId: string,
  goalId: string,
  removedBy?: string,
) {
  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "SavingsGoal" WHERE "id" = ${goalId} FOR UPDATE`
    const goal = await tx.savingsGoal.findUnique({
      where: { id: goalId },
      include: { members: { orderBy: { createdAt: 'asc' } } },
    })
    if (!goal || (removedBy && goal.userId !== removedBy))
      return fail('notFound')
    const isOwner = goal.userId === userId
    if (!isOwner && !goal.members.some((member) => member.userId === userId))
      return fail('notFound')
    const [heir] = goal.members
    if (isOwner && !heir) return fail('changed')

    if (isOwner) {
      // sem autor, a movimentação é do dono, que vai mudar
      await tx.savingsDeposit.updateMany({
        where: { goalId, authorId: null },
        data: { authorId: userId },
      })
      await tx.savingsGoal.update({
        where: { id: goalId },
        data: { userId: heir.userId },
      })
      // o desejo de compra é do antigo dono, e o cofrinho agora não é
      await tx.wishItem.updateMany({
        where: { goalId, userId },
        data: { goalId: null },
      })
      await tx.socialInvite.updateMany({
        where: { goalId, status: 'pending' },
        data: { status: 'canceled', respondedAt: new Date() },
      })
      await tx.goalMember.delete({ where: { id: heir.id } })
    } else
      await tx.goalMember.delete({
        where: { goalId_userId: { goalId, userId } },
      })

    const { _sum } = await tx.savingsDeposit.aggregate({
      where: { goalId, authorId: userId },
      _sum: { amount: true },
    })
    const mine = Math.round((_sum.amount ?? 0) * 100) / 100
    // concluído, o dinheiro já foi usado e o histórico fica como está
    if (mine > 0 && !goal.archived)
      await tx.savingsDeposit.create({
        data: { goalId, authorId: userId, amount: -mine },
      })
    return {
      name: goal.name,
      heir: isOwner ? heir.userId : null,
      others: [goal.userId, ...goal.members.map((member) => member.userId)],
    }
  })
  const person = await nameOf(removedBy ?? userId)
  const { name: title, heir, others } = result
  const at = String(Date.now())
  if (removedBy)
    await notifyPeople(
      [userId],
      { event: 'goal_removed', person, title },
      goalId,
      at,
    )
  else
    await notifyPeople(
      others.filter((id) => id !== userId && id !== heir),
      { event: 'goal_left', person, title },
      goalId,
      at,
    )
  if (heir)
    await notifyPeople(
      [heir],
      { event: 'goal_owner', person, title },
      goalId,
      at,
    )
}

// ----------------------------------------------------------------- contas

export async function createBill(
  userId: string,
  { title, totalCents, date, people, transactionId }: BillInput,
) {
  const friendIds = people.flatMap((person) =>
    'friendId' in person ? [person.friendId] : [],
  )
  if (new Set(friendIds).size !== friendIds.length) return fail('invalid')
  const [friends, settings, transaction] = await Promise.all([
    prisma.friendship.findMany({
      where: {
        OR: [
          { lowId: userId, highId: { in: friendIds } },
          { highId: userId, lowId: { in: friendIds } },
        ],
      },
      include: {
        low: { select: personFields },
        high: { select: personFields },
      },
    }),
    prisma.userSettings.findUnique({
      where: { userId },
      select: { currency: true },
    }),
    transactionId
      ? prisma.transaction.findFirst({
          where: { id: transactionId, userId, type: 'expanse' },
          include: { sharedBill: { select: { id: true } } },
        })
      : null,
  ])
  if (transactionId && !transaction) return fail('notFound')
  if (transaction?.sharedBill) return fail('alreadySplit')
  const byId = new Map(
    friends.map(({ low, high }) => {
      const friend = low.id === userId ? high : low
      return [friend.id, toPerson(friend)]
    }),
  )
  const shares = people.map((person) => {
    if (!('friendId' in person))
      return { personId: null, name: person.name, cents: person.cents }
    const friend = byId.get(person.friendId)
    if (!friend) return fail('notFriend')
    return { personId: friend.id, name: friend.name, cents: person.cents }
  })
  const currency = settings?.currency || 'BRL'
  const bill = await prisma.sharedBill.create({
    data: {
      ownerId: userId,
      title,
      totalCents,
      currency,
      date: parseDay(date),
      transactionId: transaction?.id,
      shares: { create: shares },
    },
  })
  const person = await nameOf(userId)
  await Promise.all(
    shares.map(({ personId, cents }) =>
      personId
        ? notifyPeople(
            [personId],
            { event: 'bill_new', person, title, cents, currency },
            bill.id,
          )
        : null,
    ),
  )
  return bill
}

export async function deleteBill(userId: string, id: string) {
  const bill = await prisma.sharedBill.findFirst({
    where: { id, ownerId: userId },
    include: { shares: true },
  })
  if (!bill) return
  await prisma.sharedBill.deleteMany({ where: { id, ownerId: userId } })
  await notifyPeople(
    bill.shares.flatMap(({ personId, status }) =>
      personId && isOpen(status) ? [personId] : [],
    ),
    {
      event: 'bill_canceled',
      person: await nameOf(userId),
      title: bill.title,
    },
    id,
  )
}

export const SHARE_ACTIONS = {
  // quem deve
  claim: {
    by: 'person',
    from: ['pending'],
    to: 'claimed',
    event: 'bill_claimed',
  },
  decline: {
    by: 'person',
    from: ['pending'],
    to: 'declined',
    event: 'bill_declined',
  },
  // quem pagou a conta
  settle: {
    by: 'owner',
    from: ['pending', 'claimed'],
    to: 'settled',
    event: 'bill_settled',
  },
  reopen: {
    by: 'owner',
    from: ['claimed', 'settled', 'declined'],
    to: 'pending',
    event: 'bill_reopened',
  },
} as const
export type ShareAction = keyof typeof SHARE_ACTIONS

/** Muda a situação de uma parte e devolve os dados para lançar a transação. */
export async function changeShare(
  userId: string,
  shareId: string,
  action: ShareAction,
) {
  const { by, from, to, event } = SHARE_ACTIONS[action]
  const share = await prisma.billShare.findFirst({
    where: {
      id: shareId,
      ...(by === 'owner'
        ? { bill: { ownerId: userId } }
        : { personId: userId }),
    },
    include: { bill: true },
  })
  if (!share) return fail('notFound')
  // a condição evita que duas telas abertas mudem a mesma parte duas vezes
  const { count } = await prisma.billShare.updateMany({
    where: { id: shareId, status: { in: [...from] } },
    data: { status: to },
  })
  if (!count) return fail('changed')
  const { bill } = share
  await notifyPeople(
    by === 'owner' ? (share.personId ? [share.personId] : []) : [bill.ownerId],
    {
      // recusada antes, a parte volta como uma cobrança nova
      event: share.status === 'declined' ? 'bill_new' : event,
      person: await nameOf(userId),
      title: bill.title,
      cents: share.cents,
      currency: bill.currency,
    },
    shareId,
    String(Date.now()),
  )
  return share
}

/** Lembra quem ainda não pagou, no máximo uma vez por dia. */
export async function remindShare(
  userId: string,
  shareId: string,
  day: string,
) {
  const share = await prisma.billShare.findFirst({
    where: {
      id: shareId,
      status: 'pending',
      personId: { not: null },
      bill: { ownerId: userId },
    },
    include: { bill: true },
  })
  if (!share?.personId) return fail('changed')
  await notifyPeople(
    [share.personId],
    {
      event: 'bill_reminder',
      person: await nameOf(userId),
      title: share.bill.title,
      cents: share.cents,
      currency: share.bill.currency,
    },
    shareId,
    day,
  )
}

// ------------------------------------------------------------------ telas

export async function socialOverview(userId: string) {
  const [me, friendships, invites, bills] = await Promise.all([
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { ...personFields, settings: { select: { currency: true } } },
    }),
    prisma.friendship.findMany({
      where: { OR: [{ lowId: userId }, { highId: userId }] },
      include: {
        low: { select: personFields },
        high: { select: personFields },
      },
    }),
    prisma.socialInvite.findMany({
      where: {
        ...openInvite(),
        OR: [
          { recipientId: userId },
          { senderId: userId, recipientId: { not: null } },
        ],
      },
      orderBy: { createdAt: 'desc' },
      include: {
        sender: { select: personFields },
        recipient: { select: personFields },
        goal: { select: { name: true, icon: true } },
      },
    }),
    prisma.sharedBill.findMany({
      where: {
        OR: [{ ownerId: userId }, { shares: { some: { personId: userId } } }],
      },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
      take: 100,
      include: {
        owner: { select: personFields },
        shares: {
          // criadas juntas: o nome mantém a ordem na tela
          orderBy: [{ createdAt: 'asc' }, { name: 'asc' }],
          include: { person: { select: personFields } },
        },
      },
    }),
  ])
  return {
    me: toPerson(me),
    currency: me.settings?.currency || 'BRL',
    friends: friendships
      .map(({ low, high }) => toPerson(low.id === userId ? high : low))
      .sort((a, b) => a.name.localeCompare(b.name)),
    invites: invites.map((invite) => ({
      token: invite.token,
      kind: invite.kind as 'friend' | 'goal',
      received: invite.recipientId === userId,
      person: toPerson(
        invite.recipientId === userId ? invite.sender : invite.recipient!,
      ),
      goal: invite.goal,
    })),
    bills: bills.map((bill) => ({
      id: bill.id,
      title: bill.title,
      totalCents: bill.totalCents,
      currency: bill.currency,
      date: formatDay(bill.date),
      mine: bill.ownerId === userId,
      owner: toPerson(bill.owner),
      // quem não pagou a conta recebe só a própria parte
      shares: bill.shares
        .filter(
          ({ personId }) => bill.ownerId === userId || personId === userId,
        )
        .map((share) => ({
          id: share.id,
          personId: share.personId,
          name: (share.person && toPerson(share.person).name) || share.name,
          imageUrl: share.person?.imageUrl ?? null,
          cents: share.cents,
          status: share.status,
          expenseRecorded: share.expenseRecorded,
          incomeRecorded: share.incomeRecorded,
        })),
    })),
  }
}
export type SocialOverview = Awaited<ReturnType<typeof socialOverview>>

/** Convites e partes que esperam uma resposta, para o número no menu. */
export async function socialPending(userId: string) {
  const [invites, toPay, toConfirm, toRead] = await Promise.all([
    prisma.socialInvite.count({
      where: { ...openInvite(), recipientId: userId },
    }),
    prisma.billShare.count({ where: { personId: userId, status: 'pending' } }),
    prisma.billShare.count({
      where: { status: 'claimed', bill: { ownerId: userId } },
    }),
    prisma.itemShare.count({
      where: { recipientId: userId, status: 'pending', seenAt: null },
    }),
  ])
  return invites + toPay + toConfirm + toRead
}

/** Ao zerar a conta: sai de tudo o que é dividido sem apagar o dos outros. */
export async function leaveEverything(userId: string) {
  const goals = await prisma.savingsGoal.findMany({
    where: {
      OR: [
        { userId, members: { some: {} } },
        { members: { some: { userId } } },
      ],
    },
    select: { id: true },
  })
  for (const { id } of goals) await leaveGoal(userId, id)
  await prisma.$transaction([
    prisma.sharedBill.deleteMany({ where: { ownerId: userId } }),
    prisma.itemShare.deleteMany({ where: { senderId: userId } }),
    // o que esperava uma resposta volta para quem enviou
    prisma.itemShare.updateMany({
      where: { recipientId: userId, status: 'pending' },
      data: { status: 'declined' },
    }),
    prisma.billShare.updateMany({
      where: { personId: userId },
      data: { personId: null },
    }),
    prisma.socialInvite.deleteMany({
      where: { OR: [{ senderId: userId }, { recipientId: userId }] },
    }),
    prisma.friendship.deleteMany({
      where: { OR: [{ lowId: userId }, { highId: userId }] },
    }),
    prisma.user.update({ where: { id: userId }, data: { username: null } }),
  ])
}
