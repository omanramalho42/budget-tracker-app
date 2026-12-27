import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chosenReaction } from './reaction-tool'

test('aceita só os emojis da lista', () => {
  assert.equal(chosenReaction({ emoji: '🎉' }), '🎉')
  for (const input of [{ emoji: '💩' }, { emoji: 1 }, {}, null, 'x'])
    assert.equal(chosenReaction(input), null)
})
