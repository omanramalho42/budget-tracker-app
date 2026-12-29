import assert from 'node:assert/strict'
import { test } from 'node:test'

import { planTotals, readPlan, readQuestions, savedPlan } from './goal-plan'

const raw = {
  summary: 'Dá para ir.',
  items: [
    {
      icon: '✈️',
      name: 'Passagem',
      amount: 1200.004,
      note: null,
      options: [
        {
          name: 'Voo direto',
          price: 1200,
          detail: null,
          url: 'https://www.exemplo.com/voo/?utm_source=x',
        },
        {
          name: 'Inventado',
          price: 900,
          detail: null,
          url: 'https://inventado.com/voo',
        },
        { name: 'Ruim', price: null, detail: null, url: 'javascript:alert(1)' },
      ],
    },
  ],
  steps: [
    { title: 'Comprar', detail: null, month: 30 },
    { title: 'Pesquisar', detail: '', month: 0 },
  ],
  tips: ['Compre antes.'],
}
const context = {
  months: 8,
  sources: ['https://exemplo.com/voo'],
  now: new Date('2026-12-29T12:00:00Z'),
}

test('só mantém links de páginas que a busca abriu', () => {
  const plan = readPlan(raw, context)
  assert.deepEqual(
    plan.items[0].options.map(({ url }) => url !== null),
    [true, false, false],
  )
  assert.equal(plan.searched, true)
  assert.equal(readPlan(raw, { ...context, sources: [] }).searched, false)
})

test('os passos ficam em ordem e dentro do prazo', () => {
  const plan = readPlan(raw, context)
  assert.deepEqual(
    plan.steps.map(({ title, month }) => [title, month]),
    [
      ['Pesquisar', 1],
      ['Comprar', 8],
    ],
  )
  // o que foi guardado volta igual
  assert.deepEqual(savedPlan(JSON.parse(JSON.stringify(plan))), plan)
  assert.equal(savedPlan({ summary: 'x' }), null)
})

test('compara a soma das partes com o teto', () => {
  assert.deepEqual(planTotals([{ amount: 1200.5 }, { amount: 3000 }], 4000), {
    total: 4200.5,
    left: -200.5,
  })
})

test('pergunta de escolha sem opções vira texto', () => {
  const [question] = readQuestions({
    questions: [{ text: 'Quantos dias?', kind: 'choice', options: ['5'] }],
  })
  assert.equal(question.kind, 'text')
})
