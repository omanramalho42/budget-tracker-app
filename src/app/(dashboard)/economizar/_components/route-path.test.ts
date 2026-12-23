import assert from 'node:assert/strict'
import test from 'node:test'

import { travelled } from './route-path'

const line: [number, number][] = [
  [0, 0],
  [1, 0],
  [1, 3],
]

test('anda pelo trajeto na proporção da distância', () => {
  assert.deepEqual(travelled(line, 0), [
    [0, 0],
    [0, 0],
  ])
  assert.deepEqual(travelled(line, 0.5), [
    [0, 0],
    [1, 0],
    [1, 1],
  ])
  assert.deepEqual(travelled(line, 1), line)
})

test('aceita pontos repetidos e trajeto de um ponto só', () => {
  assert.deepEqual(travelled([[2, 2]], 0.3), [[2, 2]])
  const [last] = travelled(
    [
      [2, 2],
      [2, 2],
    ],
    0.5,
  ).slice(-1)
  assert.deepEqual(last, [2, 2])
})
