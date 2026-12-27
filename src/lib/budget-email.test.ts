import assert from 'node:assert/strict'
import test from 'node:test'
import { budgetEmail } from './budget-email'
import { newsEmail } from './news-email'

test('lembretes ficam separados e escapam texto vindo de transações', () => {
  const previous = process.env.APP_URL
  process.env.APP_URL = 'https://budget-tracker.com.br'
  try {
    const result = budgetEmail({
      title: 'Lembrete de contas',
      message: 'Pagar Luz. Receber João.',
      language: 'pt_BR',
      unsubscribeUrl:
        'https://budget-tracker.com.br/api/email/unsubscribe?token=abc',
      data: {
        type: 'reminder',
        items: [
          {
            kind: 'payable',
            stage: 'due',
            title: '<script>Luz</script>',
            amount: 100,
            currency: 'BRL',
            dueDate: '2026-12-25',
          },
          {
            kind: 'receivable',
            stage: 'late',
            title: 'João',
            amount: 30,
            currency: 'BRL',
            dueDate: '2026-12-25',
          },
        ],
      },
    })
    assert.match(result.html, /&lt;script&gt;Luz&lt;\/script&gt;/)
    assert.doesNotMatch(result.html, /<script>/)
    assert.match(result.html, /João/)
    assert.match(result.html, /Cancelar avisos por e-mail/)
    assert.match(result.text, /api\/email\/unsubscribe/)
  } finally {
    if (previous === undefined) delete process.env.APP_URL
    else process.env.APP_URL = previous
  }
})

test('novidades não interpretam HTML do conteúdo recebido', () => {
  const previous = process.env.APP_URL
  process.env.APP_URL = 'https://budget-tracker.com.br'
  try {
    const result = newsEmail(
      '26/12/2026',
      '<img src=x onerror=alert(1)>',
      'https://budget-tracker.com.br/stop',
    )
    assert.match(result.html, /&lt;img/)
    assert.doesNotMatch(result.html, /<img/)
  } finally {
    if (previous === undefined) delete process.env.APP_URL
    else process.env.APP_URL = previous
  }
})
