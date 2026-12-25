import { inngest } from '@/lib/inngest/client'
import type { InstagramComment } from '@/lib/instagram-api'
import {
  findUnanswered,
  giveUpReply,
  replyPublicly,
  replyToComment,
} from '@/lib/instagram-replies'

const INSTAGRAM_COMMENT_EVENT = 'app/instagram.comment.received'

/** O mesmo comentário pode chegar pelo aviso da Meta e pela busca: entra uma vez só. */
export const commentEvent = (comment: InstagramComment) => ({
  id: `instagram-comment-${comment.id}`,
  name: INSTAGRAM_COMMENT_EVENT,
  data: comment,
})

/** Direct e resposta pública para quem comentou uma das palavras-chave. Um de cada vez. */
export const replyInstagramComment = inngest.createFunction(
  {
    id: 'reply-instagram-comment',
    triggers: { event: INSTAGRAM_COMMENT_EVENT },
    concurrency: { limit: 1 },
    onFailure: async ({ event }) => {
      await giveUpReply((event.data.event.data as InstagramComment).id)
    },
  },
  async ({ event, step }) => {
    const comment = event.data as InstagramComment
    const status = await step.run('send-reply', () => replyToComment(comment))
    if (status === 'sent')
      await step.run('reply-in-public', () => replyPublicly(comment))
    return status
  },
)

export const findInstagramComments = inngest.createFunction(
  {
    id: 'find-instagram-comments',
    triggers: { cron: '*/5 * * * *' },
    concurrency: { limit: 1 },
    retries: 0,
  },
  async ({ step }) => {
    const comments = await step.run('find-comments', findUnanswered)
    if (comments.length)
      await step.sendEvent('queue-comments', comments.map(commentEvent))
  },
)
