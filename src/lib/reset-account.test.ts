import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Prisma } from '@prisma/client'

import { KEPT_MODELS, resetAccount } from './reset-account'

async function deletions() {
  const calls: { model: string; args: unknown }[] = []
  const db = new Proxy(
    {},
    {
      get: (_, name: string) =>
        name === '$transaction'
          ? async () => {}
          : {
              deleteMany: (args: unknown) =>
                calls.push({
                  model: name[0].toUpperCase() + name.slice(1),
                  args,
                }),
            },
    },
  )
  await resetAccount(db as Parameters<typeof resetAccount>[0], 'user-1')
  return calls
}

test('toda tabela com dados da pessoa é apagada ou mantida de propósito', async () => {
  const owned = Prisma.dmmf.datamodel.models
    .filter(({ fields }) => fields.some(({ name }) => name === 'userId'))
    .map(({ name }) => name)
  const deleted = (await deletions()).map(({ model }) => model)
  assert.deepEqual([...deleted, ...KEPT_MODELS].sort(), owned.sort())
})

test('apaga só os dados da própria pessoa', async () => {
  for (const { args } of await deletions())
    assert.deepEqual(args, { where: { userId: 'user-1' } })
})
