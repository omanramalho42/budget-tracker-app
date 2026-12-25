import {
  AsYouType,
  getCountryCallingCode,
  type CountryCode,
} from 'libphonenumber-js/min'

export type PhoneCountry = CountryCode

const digitsOf = (text: string) => text.replace(/\D/g, '')

/**
 * Aplica a máscara do país ao que foi digitado. `value` leva o código do país.
 * Um número colado com o código, como `+351 912…`, troca o país. `previous` é o
 * texto de antes, para apagar um parêntese ou traço apagar também o dígito.
 */
export function maskPhone(
  typed: string,
  country: PhoneCountry,
  previous = '',
): { country: PhoneCountry; text: string; value: string } {
  let text = typed.trim().replace(/^00/, '+')
  // no Brasil é comum colar o 55 sem o +
  if (country === 'BR' && /^55\d{10,11}$/.test(digitsOf(text)))
    text = `+${digitsOf(text)}`
  else if (
    typed.length === previous.length - 1 &&
    previous.startsWith(typed) &&
    /\D$/.test(previous) &&
    digitsOf(typed) === digitsOf(previous)
  )
    text = text.replace(/\d\D*$/, '')

  if (!digitsOf(text))
    // só o + ainda é um número incompleto, e não um campo vazio
    return text.startsWith('+')
      ? { country, text: '+', value: '+' }
      : { country, text: '', value: '' }

  const mask = new AsYouType(country)
  const formatted = mask.input(text)
  if (!text.startsWith('+'))
    return { country, text: formatted, value: mask.getNumberValue() ?? '' }

  const found = mask.getCountry()
  const value = mask.getNumberValue() ?? ''
  const national = found && value.slice(getCountryCallingCode(found).length + 1)
  // com o código ainda incompleto, o texto fica como foi digitado
  if (!found || !national)
    return { country, text: formatted, value: `+${digitsOf(text)}` }
  const number = mask.getNumber()
  return {
    country: found,
    // completo, ganha o zero que alguns países usam: sem ele não há máscara
    text: number?.isPossible()
      ? number.formatNational()
      : new AsYouType(found).input(national),
    value,
  }
}

/** Onde o cursor fica: depois do mesmo número de dígitos que tinha antes. */
export function caretAfter(typed: string, caret: number | null, text: string) {
  if (caret === null || caret >= typed.length) return null
  const digits = digitsOf(typed.slice(0, caret)).length
  if (!digits) return 0
  let position = 0
  for (let seen = 0; position < text.length && seen < digits; position++)
    if (/\d/.test(text[position])) seen++
  return position
}
