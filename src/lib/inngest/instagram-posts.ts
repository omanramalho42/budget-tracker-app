import { inngest } from '@/lib/inngest/client'
import { InstagramRefusal } from '@/lib/instagram-api'
import {
  checkPost,
  claimDuePosts,
  failPost,
  preparePost,
  publishPost,
  syncConnectedPosts,
} from '@/lib/instagram-posts'
import { renewInstagramToken } from '@/lib/instagram-token'

const POST_DUE_EVENT = 'app/instagram.post.due'
/** Um Reel curto fica pronto em um ou dois minutos. */
const CHECKS = 20

/** A recusa da Meta não muda se for repetida: vira resultado, e não erro. */
const orRefusal = async <T>(action: () => Promise<T>) => {
  try {
    return { value: await action(), refused: null }
  } catch (error) {
    if (error instanceof InstagramRefusal)
      return { value: null, refused: error.code }
    throw error
  }
}

export const publishDueInstagramPosts = inngest.createFunction(
  {
    id: 'publish-due-instagram-posts',
    triggers: { cron: '*/5 * * * *' },
    concurrency: { limit: 1 },
  },
  async ({ step }) => {
    const ids = await step.run('claim-due-posts', () => claimDuePosts())
    if (ids.length)
      await step.sendEvent(
        'queue-posts',
        ids.map((id) => ({ name: POST_DUE_EVENT, data: { id } })),
      )
  },
)

export const publishInstagramPost = inngest.createFunction(
  {
    id: 'publish-instagram-post',
    triggers: { event: POST_DUE_EVENT },
    concurrency: { limit: 1 },
    onFailure: async ({ event }) => {
      await failPost(
        (event.data.event.data as { id: string }).id,
        'unavailable',
      )
    },
  },
  async ({ event, step }) => {
    const { id } = event.data as { id: string }
    const fail = (error: string) => step.run('fail', () => failPost(id, error))

    const prepared = await step.run('prepare', () =>
      orRefusal(() => preparePost(id)),
    )
    if (prepared.value === null) return fail(prepared.refused ?? 'unavailable')
    const containerId = prepared.value

    for (let check = 0; ; check++) {
      const status = await step.run(`check-${check}`, () =>
        checkPost(containerId),
      )
      if (status === 'FINISHED' || status === 'PUBLISHED') break
      if (status !== 'IN_PROGRESS') return fail('video')
      if (check === CHECKS) return fail('slow')
      await step.sleep(`wait-${check}`, '30s')
    }

    const published = await step.run('publish', () =>
      orRefusal(async () => {
        await publishPost(id, containerId)
        return true
      }),
    )
    if (published.refused) return fail(published.refused)
  },
)

export const syncInstagramPosts = inngest.createFunction(
  {
    id: 'sync-instagram-posts',
    triggers: { cron: '20 * * * *' },
    concurrency: { limit: 1 },
    retries: 1,
  },
  ({ step }) => step.run('sync-posts', syncConnectedPosts),
)

export const renewInstagramAccess = inngest.createFunction(
  {
    id: 'renew-instagram-token',
    // toda semana, bem antes dos 60 dias em que ele vence
    triggers: { cron: 'TZ=America/Fortaleza 0 4 * * 1' },
  },
  ({ step }) => step.run('renew-token', renewInstagramToken),
)
