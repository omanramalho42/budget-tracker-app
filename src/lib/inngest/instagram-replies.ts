import { inngest } from '@/lib/inngest/client'
import type { InstagramComment } from '@/lib/instagram-api'
import { giveUpReply, replyToComment } from '@/lib/instagram-replies'

export const INSTAGRAM_COMMENT_EVENT = 'app/instagram.comment.received'

/** Direct para quem comentou uma das palavras-chave. Um de cada vez. */
export const replyInstagramComment = inngest.createFunction(
  {
    id: 'reply-instagram-comment',
    triggers: { event: INSTAGRAM_COMMENT_EVENT },
    concurrency: { limit: 1 },
    onFailure: async ({ event }) => {
      await giveUpReply((event.data.event.data as InstagramComment).id)
    },
  },
  ({ event, step }) =>
    step.run('send-reply', () =>
      replyToComment(event.data as InstagramComment),
    ),
)
