import assert from 'node:assert/strict'
import test from 'node:test'

import { Currencies } from '@/lib/currencies'

import { COUNTRIES, detectRegion, LANGUAGES, parseLocale } from './config'
import { MESSAGES } from './messages'

const flatten = (value: object, prefix = ''): [string, string][] =>
  Object.entries(value).flatMap(([key, child]) =>
    typeof child === 'string'
      ? [[prefix + key, child] as [string, string]]
      : flatten(child, `${prefix}${key}.`),
  )

// nomes usados em {valor} e {total, plural, …}
const variables = (text: string) =>
  Array.from(
    new Set(Array.from(text.matchAll(/\{(\w+)\s*[,}]/g), (match) => match[1])),
  ).sort()

test('todos os idiomas têm os mesmos textos e as mesmas variáveis', () => {
  const reference = flatten(MESSAGES.pt)
  for (const language of LANGUAGES) {
    const messages = new Map(flatten(MESSAGES[language]))
    assert.deepEqual(
      Array.from(messages.keys()).sort(),
      reference.map(([key]) => key).sort(),
      language,
    )
    for (const [key, text] of reference) {
      const translated = messages.get(key)!
      assert.ok(translated.trim(), `${language}: ${key} está vazio`)
      assert.deepEqual(
        variables(translated),
        variables(text),
        `${language}: ${key}`,
      )
    }
  }
})

test('todo país sugere uma moeda e um idioma que o app tem', () => {
  for (const { currency, language } of Object.values(COUNTRIES)) {
    assert.ok(Currencies.some(({ value }) => value === currency))
    assert.ok(LANGUAGES.includes(language))
  }
})

test('sugere a região pelo país da conexão e pelo idioma do navegador', () => {
  assert.deepEqual(detectRegion('pt-BR,pt;q=0.9,en;q=0.8', null), {
    country: 'BR',
    language: 'pt',
  })
  // brasileiro em Portugal
  assert.deepEqual(detectRegion('pt-BR,pt;q=0.9', 'PT'), {
    country: 'PT',
    language: 'pt',
  })
  assert.deepEqual(detectRegion('en;q=0.5,es-MX;q=0.9', null), {
    country: 'MX',
    language: 'es',
  })
  // idioma sem tradução: vale o sugerido pelo país
  assert.deepEqual(detectRegion('de-DE,de;q=0.9', null), {
    country: 'DE',
    language: 'en',
  })
  assert.deepEqual(detectRegion(null, null), { country: 'BR', language: 'pt' })
})

test('ignora idioma ou país desconhecido no cookie', () => {
  assert.deepEqual(parseLocale('es-AR'), { language: 'es', country: 'AR' })
  assert.equal(parseLocale('xx-AR'), null)
  assert.equal(parseLocale('pt-ZZ'), null)
  assert.equal(parseLocale(undefined), null)
})
