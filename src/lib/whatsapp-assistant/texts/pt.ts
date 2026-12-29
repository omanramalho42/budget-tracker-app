// Todas as respostas da conversa no WhatsApp. O português é a referência: os
// outros idiomas têm o tipo `Texts`, então nenhum texto pode faltar.
export const pt = {
  /** Formato de números e datas. */
  locale: 'pt-BR',

  languageSaved:
    'Pronto! Vou falar com você em português. Para trocar, envie “idioma”.',
  news: (credits: number, days: number, link: string) =>
    [
      'Novidades no Budget Tracker!',
      'Conheça o *Monny*, seu assistente de finanças. Converse com ele no app por texto ou por voz: ele mostra onde economizar, ajuda com metas e investimentos e lembra do que você contou.',
      'O app também importa a fatura do cartão, reúne várias contas e exporta seus lançamentos.',
      `O teste grátis dá ${credits} créditos por ${days} dias. Assine o Premium ou o Deluxe para ter mais créditos e conversar com ele por voz.`,
      `Fale com o Monny: ${link}`,
    ].join('\n\n'),
  howTo:
    'Conte por texto ou áudio o que você gastou ou recebeu, por exemplo “almocei e gastei 25 reais”, ou envie a foto de um cupom, nota fiscal, fatura do cartão ou comprovante de Pix. Eu leio e registro no app.\n\nA fatura também pode vir em PDF de até 15 MB. Um arquivo maior não chega até mim e fica sem resposta: nesse caso, use *Importar fatura* no app.\n\nTambém respondo perguntas, como “quanto gastei ontem?”, “onde gastei mais este mês?” ou “qual o saldo das minhas contas?”.',
  notLinked:
    'Este número ainda não está vinculado a uma conta. No app, abra Gerenciar > WhatsApp, gere um código e envie "VINCULAR <código>" para cá.',
  linked: 'Número vinculado!',
  linkInvalid:
    'Código inválido ou expirado. Gere um novo em Gerenciar > WhatsApp no app.',
  linkTaken:
    'Este número já está vinculado a outra conta. Desvincule-o por lá antes de usar este código.',
  planExpired: (link: string) =>
    `Seu acesso ao assistente terminou. Escolha um plano no app para continuar: ${link}`,
  planCredits: (link: string) =>
    `Seus créditos não são suficientes para esta mensagem. Veja o saldo e os planos no app: ${link}`,
  pdfUnread: (link: string) =>
    `Não consegui abrir esse PDF. Se ele tiver mais de 15 MB, o WhatsApp não me entrega o arquivo. Importe pelo app, em *Importar fatura*, que aceita PDF de qualquer tamanho: ${link}`,
  fileTooLarge: (link: string) =>
    `Esse arquivo passa de 15 MB e o WhatsApp não me entrega. Se for a fatura, use *Importar fatura* no app, que aceita PDF de qualquer tamanho: ${link}`,
  unsupportedMedia:
    'Envie um áudio dizendo o que você gastou ou recebeu, ou uma foto legível do documento (cupom, nota fiscal, fatura ou comprovante) em JPG, PNG, WEBP ou PDF.',

  draftWaiting: '⏳ O lançamento anterior continua aguardando sua resposta.',
  stillPending:
    'Ainda aguardo sua resposta sobre o último lançamento. Toque em um dos botões, ou responda "sim" para confirmar ou "cancelar" para descartar.',
  cancelled: 'Tudo bem, descartei esse lançamento. Nada foi registrado.',
  replaced: 'O lançamento anterior, ainda sem confirmação, foi descartado.',
  askAmount:
    'Certo! Qual foi o valor, e com o quê? Por exemplo: “25 reais no almoço”.',
  askPhoto:
    'Certo! Envie aqui a foto do comprovante, em JPG, PNG ou WEBP, que eu leio e registro.',
  oneAtATime:
    'Percebi mais de um lançamento na mensagem. Envie um de cada vez, para você confirmar cada um.',
  onlyBrl:
    'Pelo WhatsApp só registro valores em reais (BRL), mas a moeda da sua conta é outra. Lance pelo app.',
  requestFailed:
    'Não consegui processar seu pedido agora. Tente de novo em alguns minutos.',

  audioUnreadable:
    'Não consegui abrir esse áudio. Envie uma mensagem de voz curta, gravada no próprio WhatsApp.',
  audioSilent:
    'Não entendi o que foi dito. Grave de novo, mais perto do microfone, por exemplo: “almocei hoje e gastei 25 reais”.',
  audioFailed:
    'Não consegui ouvir seu áudio agora. Tente de novo em alguns minutos, ou escreva o pedido.',

  unreadable: {
    image:
      'Não consegui abrir essa imagem. Envie a foto em JPG, PNG ou WEBP, de até 10 MB.',
    document:
      'Não consegui identificar um cupom, nota fiscal, fatura de cartão ou comprovante nesta imagem. Envie uma foto mais nítida, com o documento inteiro.',
    amount:
      'Reconheci o documento, mas não consegui ler o valor total. Envie outra foto com o total visível, sem cortar as bordas.',
    date: 'Reconheci o documento, mas não consegui ler a data. Envie outra foto em que a data apareça inteira.',
  },
  documentFailed:
    'Não consegui processar o documento agora. Tente enviar a foto de novo em alguns minutos.',
  savedWithoutReply:
    'Sua despesa foi registrada. Confira os dados no histórico do app.',

  kinds: {
    receipt: '🧾 Cupom fiscal',
    invoice: '📄 Nota fiscal',
    card_statement: '💳 Fatura do cartão',
    transfer: '💸 Comprovante de transferência',
    message: '📝 Novo lançamento',
  },
  card: 'Cartão',
  dueOn: (date: string) => `vence ${date}`,
  statementTotal: (count: number, total: string) =>
    `${count} lançamentos • total ${total}`,
  suggestedAccount: (name: string) => `Conta sugerida: ${name}`,
  futureEntries: '⚠️ Há compras com data futura. Se estiver errado, cancele.',
  askImport: 'Importo todos os lançamentos como gastos?',
  amountOn: (amount: string, date: string) => `${amount} em ${date}`,
  installments: (plan: string) => `Parcelado em ${plan}`,
  equalInstallments: (count: number, each: string) => `${count}x de ${each}`,
  unevenInstallments: (count: number, first: string, others: string) =>
    `${count}x (1ª de ${first}, demais de ${others})`,
  items: (count: number) => `${count} ${count === 1 ? 'item' : 'itens'}`,
  category: (name: string) => `Categoria: ${name}`,
  noCategory: 'Sem categoria',
  newCategory:
    '💡 Categoria nova, sugerida pelo ramo da empresa. Ela é criada se você confirmar.',
  suggestedCategory: '💡 Categoria sugerida pelo ramo da empresa.',
  tooManyInstallments: (count: number) =>
    `⚠️ Li ${count} parcelas, acima do limite. Vou registrar o total à vista.`,
  amountFromItems:
    '⚠️ O total não estava legível: somei os itens. Confira o valor.',
  unusualDate: '⚠️ Essa data parece incomum. Se estiver errada, cancele.',
  askIncome: 'Entendi como uma *entrada*. Confirma?',
  askExpense: 'Entendi como um *gasto*. Confirma?',

  askAccount:
    'Em qual conta devo registrar o lançamento? Responda com o número ou o nome da conta.',
  suggestedMark: '(sugerida)',
  withoutAccount: 'Salvar sem vincular a uma conta',
  previousAccounts: 'Responda “voltar” para ver as contas anteriores.',
  moreAccounts: 'Responda “mais” para ver outras contas.',
  howToDiscard: 'Para descartar, responda “cancelar”.',
  accountUnavailable: 'Essa conta está indisponível. Escolha outra opção.',

  statementImported: (count: number, total: string) =>
    `✅ Importei ${count} lançamentos da fatura (${total}). Já aparecem no app.`,
  expenseSaved: (amount: string, date: string) =>
    `✅ Gasto de ${amount} registrado em ${date}. Já aparece no app.`,
  incomeSaved: (amount: string, date: string) =>
    `✅ Entrada de ${amount} registrada em ${date}. Já aparece no app.`,
  amountInInstallments: (amount: string, plan: string) => `${amount} em ${plan}`,
  account: (name: string) => `Conta: ${name}.`,
  noAccount: 'sem vínculo',

  upTo: (date: string) => `Até ${date}`,
  between: (from: string, to: string) => `De ${from} a ${to}`,
  today: (date: string) => `Hoje (${date})`,
  yesterday: (date: string) => `Ontem (${date})`,
  onDate: (date: string) => `Em ${date}`,
  entries: (count: number) =>
    `${count} ${count === 1 ? 'lançamento' : 'lançamentos'}`,
  nothingFound: {
    expanse: 'Não encontrei gastos registrados.',
    income: 'Não encontrei entradas registradas.',
    both: 'Não encontrei lançamentos registrados.',
  },
  spent: 'Você gastou',
  received: 'Você recebeu',
  expectedExpenses: 'Gastos previstos:',
  expectedIncome: 'Entradas previstas:',
  difference: 'Diferença:',
  incomeBy: 'De onde veio:',
  expensesBy: 'Onde foi mais:',
  otherCategories: 'Outras',
  latestOf: (shown: number, total: number) =>
    `Mostrei os ${shown} mais recentes de ${total}. Veja todos no app.`,
  noAccounts:
    'Você ainda não tem contas cadastradas. Cadastre no app para acompanhar o saldo por aqui.',
  balanceTitle: '🏦 Saldo atual, pelos lançamentos do app',
  cardMark: '(cartão)',
  otherAccounts: (count: number) => `E mais ${count}. Veja todas no app.`,
  product: {
    notFound:
      'Não encontrei um produto assim entre os que você comprou. Registre em Cofrinho, no app, com a nota e a garantia.',
    warrantyUntil: (date: string) => `🛡️ Garantia até ${date}`,
    warrantyEnded: (date: string) => `⚠️ A garantia terminou em ${date}`,
    noWarranty: '🛡️ Sem garantia informada',
    photos: (count: number) =>
      `📎 ${count} ${count === 1 ? 'foto guardada' : 'fotos guardadas'}`,
    others: (count: number) =>
      `E mais ${count}. Diga o nome do produto para eu achar o certo.`,
  },
  receiptNotFound:
    'Não encontrei foto de nota ou comprovante anexada a um lançamento assim. Tente com o nome da loja, o dia ou o valor.',
  receiptFailed:
    'A foto existe, mas não consegui abrir agora. Peça de novo em alguns minutos.',
  moreReceipts: (count: number) =>
    `Há mais ${count} com foto que combinam. Diga a loja, o dia ou o valor para eu achar a certa.`,
  accountNotFound: (name: string) =>
    `Não encontrei a conta “${name}” no app. Confira o nome em Gerenciar.`,

  company: {
    notInCatalog: (name: string) =>
      `🏪 *${name}* ainda não está no seu catálogo de empresas.`,
    activity: (activity: string) => `Ramo: ${activity}`,
    askSave:
      'Quer cadastrar para comparar os preços dela com as outras lojas do catálogo?',
    offerExpired:
      'Essa oferta de cadastro expirou. Você pode cadastrar a empresa pelo CNPJ em Gerenciar > Empresas no app.',
    alreadySaved: (name: string) =>
      `Você já cadastrou ${name}. Para ver ou remover, abra Gerenciar > Empresas no app.`,
    alreadyAnswered: (name: string) =>
      `Você já respondeu sobre ${name}. Para cadastrar, abra Gerenciar > Empresas no app.`,
    answerReceived: (name: string) =>
      `Já recebi uma resposta sobre ${name}. Confira em Gerenciar > Empresas no app.`,
    saveFailed: (name: string) =>
      `Não consegui cadastrar ${name} agora. O gasto continua registrado. Responda “cadastrar empresa” para tentar de novo.`,
    saved: (name: string) =>
      `🏪 ${name} está no seu catálogo. Veja em Gerenciar > Empresas no app.`,
    declined: (name: string) =>
      `Tudo bem, não vou cadastrar ${name}. O gasto continua registrado.`,
    answerInText: 'Responda “cadastrar empresa” ou “agora não”.',
  },

  /** Títulos dos botões: no máximo 20 caracteres no WhatsApp. */
  buttons: {
    confirmExpense: 'Confirmar gasto',
    confirmIncome: 'Confirmar entrada',
    isIncome: 'É uma entrada',
    isExpense: 'É um gasto',
    importAll: 'Importar tudo',
    cancel: 'Cancelar',
    saveCompany: 'Cadastrar empresa',
    skipCompany: 'Agora não',
  },
  replyWithNumber: 'Responda com o número:',

  /** Palavras aceitas no lugar dos botões e na lista de contas. */
  words: {
    yes: ['sim', 's', 'ok', 'confirmar', 'confirma', 'pode', 'isso', 'quero'],
    no: ['não', 'n', 'cancelar', 'cancela', 'descartar'],
    more: ['mais'],
    back: ['voltar'],
    noAccount: ['sem conta'],
  },
}

export type Texts = typeof pt
