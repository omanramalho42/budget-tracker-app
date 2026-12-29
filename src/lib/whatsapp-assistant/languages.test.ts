import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  asksForLanguage,
  chatLanguageOf,
  chatLanguages,
  isGreeting,
  languageFromNumber,
  languageOptionId,
  languageQuestion,
  normalizeReply,
  pickedLanguage,
  typedLanguage,
} from './languages'
import { TEXTS } from './texts'

test('a lista cabe nos limites do WhatsApp', () => {
  assert.equal(chatLanguages.length, 10)
  assert.ok(languageQuestion.button.length <= 20)
  for (const { name, description } of chatLanguages) {
    assert.ok(name.length <= 24)
    assert.ok(description.length <= 72)
  }
  for (const [language, { buttons }] of Object.entries(TEXTS)) {
    for (const title of Object.values(buttons))
      assert.ok(title.length <= 20, `${language}: ${title}`)
    assert.equal(new Set(Object.values(buttons)).size, 8, language)
  }
})

test('entende o idioma tocado, digitado ou pelo número', () => {
  const typed = (text: string, numbers = true) =>
    typedLanguage(text, { numbers })
  assert.equal(pickedLanguage(undefined, languageOptionId('zh_CN')), 'zh_CN')
  assert.equal(pickedLanguage('confirm', 'oi'), undefined)
  for (const [index, { code, name, description }] of Array.from(
    chatLanguages.entries(),
  )) {
    assert.equal(typed(name), code)
    assert.equal(typed(description), code)
    assert.equal(typed(String(index + 1)), code)
  }
  assert.equal(typed('ingles'), 'en')
  assert.equal(typed('Português!'), 'pt_BR')
  assert.equal(typed('२'), 'en')
  assert.equal(typed('Deutsch'), 'de')
  assert.equal(typed('alemão'), 'de')
  assert.equal(typed('2', false), null)
  for (const text of ['11', '0', 'oi', 'sim', 'Nubank', 'gastei 25 reais', ''])
    assert.equal(typed(text), null, text)
})

test('conversa em inglês quando não tem os textos do idioma', () => {
  assert.equal(chatLanguageOf('pt_PT'), 'pt')
  assert.equal(chatLanguageOf('zh_TW'), 'zh')
  assert.equal(chatLanguageOf('de'), 'en')
})

test('reconhece saudações e o pedido para trocar o idioma', () => {
  for (const text of ['oi', 'Oii!', 'Olá', 'bom dia', 'oi, Budge', 'hi', '你好'])
    assert.equal(isGreeting(text), true, text)
  for (const text of ['oi gastei 25 reais', 'oitenta', 'sim', '', undefined])
    assert.equal(isGreeting(text), false, String(text))
  for (const text of ['Idioma', 'language', 'اللغة', '语言', 'भाषा', 'язык'])
    assert.equal(asksForLanguage(text), true, text)
  assert.equal(asksForLanguage('gastei 20 no curso de idioma'), false)
})

test('supõe o idioma pelo país do número', () => {
  assert.equal(languageFromNumber('whatsapp:+5585999999999'), 'pt_BR')
  assert.equal(languageFromNumber('whatsapp:+351912345678'), 'pt_BR')
  assert.equal(languageFromNumber('whatsapp:+525512345678'), 'es')
  assert.equal(languageFromNumber('whatsapp:+14155238886'), 'en')
})

test('as palavras citadas nas mensagens são aceitas como resposta', () => {
  for (const [language, t] of Object.entries(TEXTS)) {
    const accepts = (text: string, words: string[]) => {
      const known = words.map(normalizeReply)
      const quoted = Array.from(
        text.matchAll(/[“"«]\s?([^”"»]+?)\s?[”"»]/g),
        (match) => normalizeReply(match[1]),
      )
      assert.ok(quoted.length, `${language}: ${text}`)
      for (const word of quoted)
        assert.ok(known.includes(word), `${language}: ${word}`)
    }
    const { words, buttons } = t
    accepts(t.stillPending, [...words.yes, ...words.no, buttons.cancel])
    accepts(t.howToDiscard, [...words.no, buttons.cancel])
    accepts(t.moreAccounts, words.more)
    accepts(t.previousAccounts, words.back)
    accepts(t.company.answerInText, [buttons.saveCompany, buttons.skipCompany])
    accepts(t.company.saveFailed('X'), [buttons.saveCompany])
    const change = t.languageSaved.match(/[“«]\s?(.+?)\s?[”»]/)?.[1]
    assert.ok(asksForLanguage(change), `${language}: ${change}`)
    for (const yes of words.yes)
      assert.ok(!words.no.map(normalizeReply).includes(normalizeReply(yes)))
  }
})

test('a legenda do vídeo de boas-vindas cabe no WhatsApp', () => {
  const link = 'https://exemplo.vercel.app/assistente/conversa'
  for (const [language, { news }] of Object.entries(TEXTS)) {
    const caption = news(50, 14, link)
    assert.ok(caption.length <= 1024, `${language}: ${caption.length}`)
    assert.ok(caption.includes(link) && caption.includes('50'), language)
  }
})

test('as instruções avisam o limite do PDF e cabem em uma mensagem', () => {
  for (const [language, { howTo }] of Object.entries(TEXTS)) {
    assert.match(howTo, /PDF/, language)
    assert.match(howTo, /15/, language)
    assert.ok(howTo.length <= 1024, `${language}: ${howTo.length}`)
  }
})
