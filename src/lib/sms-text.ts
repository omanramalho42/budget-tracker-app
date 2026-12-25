/**
 * Sem acentos, que algumas operadoras do Brasil não aceitam e que fazem a
 * mensagem ocupar mais SMS.
 */
export const smsText = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7e¡¿]/g, '')
