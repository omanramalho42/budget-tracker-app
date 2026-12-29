import type { Texts } from './pt'

export const en: Texts = {
  locale: 'en-US',

  languageSaved:
    'Done! I’ll talk to you in English. To change it, send “language”.',
  news: (credits: number, days: number, link: string) =>
    [
      'What’s new in Budget Tracker!',
      'Meet *Monny*, your finance assistant. Talk to him in the app by text or voice: he shows you where to save, helps with goals and investments, and remembers what you told him.',
      'The app also imports your card statement, brings several accounts together and exports your transactions.',
      `The free trial gives you ${credits} credits for ${days} days. Subscribe to Premium or Deluxe to get more credits and talk to him by voice.`,
      `Talk to Monny: ${link}`,
    ].join('\n\n'),
  howTo:
    'Tell me by text or voice what you spent or received, for example “I had lunch and spent 25 reais”, or send a photo of a receipt, invoice, card statement or Pix transfer. I read it and save it in the app.\n\nYou can also send the statement as a PDF of up to 15 MB. A larger file never reaches me, so you won’t get a reply: in that case, use *Import statement* in the app.\n\nI also answer questions, like “how much did I spend yesterday?”, “where did I spend the most this month?” or “what are my account balances?”.',
  notLinked:
    'This number isn’t linked to an account yet. In the app, open Manage > WhatsApp, generate a code and send “VINCULAR <code>” here.',
  linked: 'Number linked!',
  linkInvalid:
    'Invalid or expired code. Generate a new one in Manage > WhatsApp in the app.',
  linkTaken:
    'This number is already linked to another account. Unlink it there before using this code.',
  planExpired: (link: string) =>
    `Your access to the assistant has ended. Choose a plan in the app to continue: ${link}`,
  planCredits: (link: string) =>
    `You don’t have enough credits for this message. See your balance and the plans in the app: ${link}`,
  pdfUnread: (link) =>
    `I couldn’t open this PDF. If it’s over 15 MB, WhatsApp doesn’t deliver the file to me. Use *Import statement* in the app, which takes PDFs of any size: ${link}`,
  fileTooLarge: (link) =>
    `That file is over 15 MB, so WhatsApp doesn’t deliver it to me. If it’s your statement, use *Import statement* in the app, which takes PDFs of any size: ${link}`,
  unsupportedMedia:
    'Send a voice message saying what you spent or received, or a clear photo of the document (receipt, invoice, statement or transfer) in JPG, PNG, WEBP or PDF.',

  draftWaiting: '⏳ The previous entry is still waiting for your answer.',
  stillPending:
    'I’m still waiting for your answer about the last entry. Tap one of the buttons, or reply “yes” to confirm or “cancel” to discard it.',
  cancelled: 'All right, I discarded that entry. Nothing was saved.',
  replaced: 'The previous entry, not confirmed yet, was discarded.',
  askAmount:
    'Got it! How much was it, and on what? For example: “25 reais on lunch”.',
  askPhoto:
    'Got it! Send the photo of the receipt here, in JPG, PNG or WEBP, and I’ll read it and save it.',
  oneAtATime:
    'I noticed more than one entry in the message. Send one at a time, so you can confirm each one.',
  onlyBrl:
    'On WhatsApp I only save amounts in Brazilian reais (BRL), but your account uses another currency. Please add it in the app.',
  requestFailed:
    'I couldn’t process your request right now. Try again in a few minutes.',

  audioUnreadable:
    'I couldn’t open that audio. Send a short voice message recorded in WhatsApp itself.',
  audioSilent:
    'I didn’t catch that. Record it again closer to the microphone, for example: “I had lunch today and spent 25 reais”.',
  audioFailed:
    'I couldn’t listen to your audio right now. Try again in a few minutes, or type your request.',

  unreadable: {
    image:
      'I couldn’t open that image. Send the photo in JPG, PNG or WEBP, up to 10 MB.',
    document:
      'I couldn’t find a receipt, invoice, card statement or transfer in this image. Send a sharper photo showing the whole document.',
    amount:
      'I recognized the document but couldn’t read the total. Send another photo with the total visible and the edges not cut off.',
    date: 'I recognized the document but couldn’t read the date. Send another photo showing the full date.',
  },
  documentFailed:
    'I couldn’t process the document right now. Try sending the photo again in a few minutes.',
  savedWithoutReply:
    'Your expense was saved. Check the details in the app’s history.',

  kinds: {
    receipt: '🧾 Receipt',
    invoice: '📄 Invoice',
    card_statement: '💳 Card statement',
    transfer: '💸 Transfer receipt',
    message: '📝 New entry',
  },
  card: 'Card',
  dueOn: (date) => `due ${date}`,
  statementTotal: (count, total) => `${count} entries • total ${total}`,
  suggestedAccount: (name) => `Suggested account: ${name}`,
  futureEntries:
    '⚠️ Some purchases have a future date. If that’s wrong, cancel.',
  askImport: 'Import all entries as expenses?',
  amountOn: (amount, date) => `${amount} on ${date}`,
  installments: (plan) => `Installments: ${plan}`,
  equalInstallments: (count, each) => `${count}x ${each}`,
  unevenInstallments: (count, first, others) =>
    `${count}x (1st ${first}, others ${others})`,
  items: (count) => `${count} ${count === 1 ? 'item' : 'items'}`,
  category: (name) => `Category: ${name}`,
  noCategory: 'No category',
  newCategory:
    '💡 New category, suggested by the company’s line of business. It’s created if you confirm.',
  suggestedCategory:
    '💡 Category suggested by the company’s line of business.',
  tooManyInstallments: (count) =>
    `⚠️ I read ${count} installments, above the limit. I’ll save the total as a single payment.`,
  amountFromItems:
    '⚠️ The total wasn’t readable, so I added up the items. Check the amount.',
  unusualDate: '⚠️ That date looks unusual. If it’s wrong, cancel.',
  askIncome: 'I read this as *income*. Confirm?',
  askExpense: 'I read this as an *expense*. Confirm?',

  askAccount:
    'Which account should I save this to? Reply with the account’s number or name.',
  suggestedMark: '(suggested)',
  withoutAccount: 'Save without an account',
  previousAccounts: 'Reply “back” to see the previous accounts.',
  moreAccounts: 'Reply “more” to see other accounts.',
  howToDiscard: 'To discard it, reply “cancel”.',
  accountUnavailable: 'That account isn’t available. Choose another option.',

  statementImported: (count, total) =>
    `✅ I imported ${count} entries from the statement (${total}). They’re in the app now.`,
  expenseSaved: (amount, date) =>
    `✅ Expense of ${amount} saved for ${date}. It’s in the app now.`,
  incomeSaved: (amount, date) =>
    `✅ Income of ${amount} saved for ${date}. It’s in the app now.`,
  amountInInstallments: (amount, plan) => `${amount} in ${plan}`,
  account: (name) => `Account: ${name}.`,
  noAccount: 'none',

  upTo: (date) => `Up to ${date}`,
  between: (from, to) => `From ${from} to ${to}`,
  today: (date) => `Today (${date})`,
  yesterday: (date) => `Yesterday (${date})`,
  onDate: (date) => `On ${date}`,
  entries: (count) => `${count} ${count === 1 ? 'entry' : 'entries'}`,
  nothingFound: {
    expanse: 'I found no expenses.',
    income: 'I found no income.',
    both: 'I found no entries.',
  },
  spent: 'You spent',
  received: 'You received',
  expectedExpenses: 'Expected expenses:',
  expectedIncome: 'Expected income:',
  difference: 'Difference:',
  incomeBy: 'Where it came from:',
  expensesBy: 'Where most of it went:',
  otherCategories: 'Others',
  latestOf: (shown, total) =>
    `Showing the latest ${shown} of ${total}. See them all in the app.`,
  noAccounts:
    'You don’t have any accounts yet. Add one in the app to follow its balance here.',
  balanceTitle: '🏦 Current balance, from the entries in the app',
  cardMark: '(card)',
  otherAccounts: (count) => `And ${count} more. See them all in the app.`,
  product: {
    notFound:
      'I couldn’t find a product like that among the ones you bought. Add it in Savings, in the app, with its invoice and warranty.',
    warrantyUntil: (date) => `🛡️ Warranty until ${date}`,
    warrantyEnded: (date) => `⚠️ The warranty ended on ${date}`,
    noWarranty: '🛡️ No warranty on record',
    photos: (count) =>
      `📎 ${count} ${count === 1 ? 'photo saved' : 'photos saved'}`,
    others: (count) =>
      `And ${count} more. Tell me the product’s name to find the right one.`,
  },
  receiptNotFound:
    'I found no receipt photo attached to an entry like that. Try the store name, the day or the amount.',
  receiptFailed:
    'The photo exists, but I couldn’t open it right now. Ask again in a few minutes.',
  moreReceipts: (count) =>
    `There are ${count} more matches with a photo. Tell me the store, the day or the amount to find the right one.`,
  accountNotFound: (name) =>
    `I couldn’t find the account “${name}” in the app. Check the name in Manage.`,

  company: {
    notInCatalog: (name) => `🏪 *${name}* isn’t in your company catalog yet.`,
    activity: (activity) => `Business: ${activity}`,
    askSave:
      'Do you want to add it, to compare its prices with the other stores in the catalog?',
    offerExpired:
      'That offer has expired. You can add the company by its CNPJ in Manage > Companies in the app.',
    alreadySaved: (name) =>
      `You already added ${name}. To see or remove it, open Manage > Companies in the app.`,
    alreadyAnswered: (name) =>
      `You already answered about ${name}. To add it, open Manage > Companies in the app.`,
    answerReceived: (name) =>
      `I already got an answer about ${name}. Check it in Manage > Companies in the app.`,
    saveFailed: (name) =>
      `I couldn’t add ${name} right now. The expense is still saved. Reply “add company” to try again.`,
    saved: (name) =>
      `🏪 ${name} is in your catalog. See it in Manage > Companies in the app.`,
    declined: (name) =>
      `All right, I won’t add ${name}. The expense is still saved.`,
    answerInText: 'Reply “add company” or “not now”.',
  },

  buttons: {
    confirmExpense: 'Confirm expense',
    confirmIncome: 'Confirm income',
    isIncome: 'It’s income',
    isExpense: 'It’s an expense',
    importAll: 'Import all',
    cancel: 'Cancel',
    saveCompany: 'Add company',
    skipCompany: 'Not now',
  },
  replyWithNumber: 'Reply with the number:',

  words: {
    yes: ['yes', 'y', 'yeah', 'yep', 'ok', 'okay', 'sure', 'confirm'],
    no: ['no', 'n', 'nope', 'cancel', 'discard'],
    more: ['more'],
    back: ['back'],
    noAccount: ['no account', 'none'],
  },
}
