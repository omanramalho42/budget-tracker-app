import type { Texts } from './pt'

export const zh: Texts = {
  locale: 'zh-CN',

  languageSaved: '好的！我会用中文和您交流。如需更改，请发送“语言”。',
  news: (credits: number, days: number, link: string) =>
    [
      'Budget Tracker 新功能！',
      '认识一下您的理财助手 *Monny*。在应用中用文字或语音与他交流：他会告诉您哪里可以省钱，帮助您规划目标和投资，并记住您说过的话。',
      '应用还能导入信用卡账单、汇总多个账户并导出交易记录。',
      `免费试用提供 ${credits} 个积分，有效期 ${days} 天。订阅 Premium 或 Deluxe，可获得更多积分，并与他语音对话。`,
      `与 Monny 对话： ${link}`,
    ].join('\n\n'),
  howTo:
    '用文字或语音告诉我您的支出或收入，例如“午饭花了25雷亚尔”，或发送小票、发票、信用卡账单或 Pix 转账凭证的照片。我会读取并记录到应用中。\n\n账单也可以用 PDF 发送，最大 15 MB。更大的文件我收不到，也就无法回复，请改在应用中导入。\n\n我也能回答问题，例如“我昨天花了多少？”、“这个月哪里花得最多？”或“我的账户余额是多少？”。',
  notLinked:
    '此号码尚未关联账户。请在应用中打开 Manage > WhatsApp，生成代码，然后在此发送“VINCULAR <代码>”。',
  linked: '号码已关联！',
  linkInvalid:
    '代码无效或已过期。请在应用的 Manage > WhatsApp 中重新生成。',
  linkTaken: '此号码已关联到另一个账户。请先在那里取消关联，再使用此代码。',
  planExpired: (link: string) =>
    `您的助手使用权限已到期。请在应用中选择方案以继续使用：${link}`,
  planCredits: (link: string) =>
    `您的积分不足以处理此消息。请在应用中查看余额和方案：${link}`,
  pdfUnread: (link) =>
    `无法打开此 PDF。超过 15 MB 的文件，WhatsApp 不会传给我。请在应用中导入，应用支持任意大小的 PDF：${link}`,
  fileTooLarge: (link) =>
    `该文件超过 15 MB，WhatsApp 不会传给我。如果是账单，请在应用中导入，应用支持任意大小的 PDF：${link}`,
  unsupportedMedia:
    '请发送语音说明您的支出或收入，或发送清晰的单据照片（小票、发票、账单或转账凭证），格式为 JPG、PNG、WEBP 或 PDF。',

  draftWaiting: '⏳ 上一笔记录仍在等待您的答复。',
  stillPending:
    '我仍在等待您对上一笔记录的答复。请点击按钮，或回复“是”确认，回复“取消”放弃。',
  cancelled: '好的，已放弃这笔记录，没有保存任何内容。',
  replaced: '上一笔尚未确认的记录已被放弃。',
  askAmount: '好的！金额是多少，用在什么上？例如：“午饭25雷亚尔”。',
  askPhoto:
    '好的！请在此发送凭证照片（JPG、PNG 或 WEBP），我会读取并记录。',
  oneAtATime: '这条消息包含多笔记录。请一次发送一笔，以便逐一确认。',
  onlyBrl:
    '通过 WhatsApp 我只能记录巴西雷亚尔（BRL）金额，而您的账户使用其他货币。请在应用中添加。',
  requestFailed: '暂时无法处理您的请求。请几分钟后再试。',

  audioUnreadable: '无法打开该音频。请发送一条直接在 WhatsApp 中录制的简短语音。',
  audioSilent:
    '没有听清内容。请靠近麦克风重新录制，例如：“今天午饭花了25雷亚尔”。',
  audioFailed: '暂时无法收听您的语音。请几分钟后再试，或改用文字。',

  unreadable: {
    image: '无法打开该图片。请发送 JPG、PNG 或 WEBP 格式、不超过 10 MB 的照片。',
    document:
      '图片中没有识别到小票、发票、信用卡账单或转账凭证。请发送更清晰、包含完整单据的照片。',
    amount:
      '已识别单据，但无法读取总金额。请重新拍照，确保总金额可见且边缘完整。',
    date: '已识别单据，但无法读取日期。请重新拍照，确保日期完整可见。',
  },
  documentFailed: '暂时无法处理该单据。请几分钟后重新发送照片。',
  savedWithoutReply: '您的支出已记录。请在应用的历史记录中核对。',

  kinds: {
    receipt: '🧾 小票',
    invoice: '📄 发票',
    card_statement: '💳 信用卡账单',
    transfer: '💸 转账凭证',
    message: '📝 新记录',
  },
  card: '信用卡',
  dueOn: (date) => `到期日 ${date}`,
  statementTotal: (count, total) => `${count} 笔记录 • 合计 ${total}`,
  suggestedAccount: (name) => `建议账户：${name}`,
  futureEntries: '⚠️ 有日期在未来的消费。如有误，请取消。',
  askImport: '将所有记录作为支出导入吗？',
  amountOn: (amount, date) => `${amount}，${date}`,
  installments: (plan) => `分期：${plan}`,
  equalInstallments: (count, each) => `${count} 期，每期 ${each}`,
  unevenInstallments: (count, first, others) =>
    `${count} 期（首期 ${first}，其余每期 ${others}）`,
  items: (count) => `${count} 件商品`,
  category: (name) => `类别：${name}`,
  noCategory: '无类别',
  newCategory: '💡 根据公司行业建议的新类别。确认后将自动创建。',
  suggestedCategory: '💡 根据公司行业建议的类别。',
  tooManyInstallments: (count) =>
    `⚠️ 读取到 ${count} 期，超出上限。我会将总额记为一次性付款。`,
  amountFromItems: '⚠️ 总金额无法辨认，我将商品金额相加。请核对金额。',
  unusualDate: '⚠️ 该日期看起来不寻常。如有误，请取消。',
  askIncome: '我理解为*收入*。确认吗？',
  askExpense: '我理解为*支出*。确认吗？',

  askAccount: '要记录到哪个账户？请回复账户的编号或名称。',
  suggestedMark: '（建议）',
  withoutAccount: '保存但不关联账户',
  previousAccounts: '回复“返回”查看前面的账户。',
  moreAccounts: '回复“更多”查看其他账户。',
  howToDiscard: '如需放弃，请回复“取消”。',
  accountUnavailable: '该账户不可用。请选择其他选项。',

  statementImported: (count, total) =>
    `✅ 已从账单导入 ${count} 笔记录（${total}）。现在可在应用中查看。`,
  expenseSaved: (amount, date) =>
    `✅ 已记录支出 ${amount}，日期 ${date}。现在可在应用中查看。`,
  incomeSaved: (amount, date) =>
    `✅ 已记录收入 ${amount}，日期 ${date}。现在可在应用中查看。`,
  amountInInstallments: (amount, plan) => `${amount}（${plan}）`,
  account: (name) => `账户：${name}。`,
  noAccount: '未关联',

  upTo: (date) => `截至 ${date}`,
  between: (from, to) => `${from} 至 ${to}`,
  today: (date) => `今天（${date}）`,
  yesterday: (date) => `昨天（${date}）`,
  onDate: (date) => date,
  entries: (count) => `${count} 笔`,
  nothingFound: {
    expanse: '没有找到支出记录。',
    income: '没有找到收入记录。',
    both: '没有找到记录。',
  },
  spent: '您支出了',
  received: '您收入了',
  expectedExpenses: '预计支出：',
  expectedIncome: '预计收入：',
  difference: '差额：',
  incomeBy: '收入来源：',
  expensesBy: '主要支出：',
  otherCategories: '其他',
  latestOf: (shown, total) =>
    `显示最近 ${shown} 笔，共 ${total} 笔。请在应用中查看全部。`,
  noAccounts: '您还没有账户。请在应用中添加，以便在此查看余额。',
  balanceTitle: '🏦 当前余额（根据应用中的记录）',
  cardMark: '（信用卡）',
  otherAccounts: (count) => `另有 ${count} 个账户。请在应用中查看全部。`,
  product: {
    notFound:
      '在您购买的商品中没有找到这样的产品。请在应用的储蓄页面中登记，并附上发票和保修信息。',
    warrantyUntil: (date) => `🛡️ 保修至 ${date}`,
    warrantyEnded: (date) => `⚠️ 保修已于 ${date} 到期`,
    noWarranty: '🛡️ 未登记保修',
    photos: (count) =>
      `📎 已保存照片：${count} 张`,
    others: (count) =>
      `还有 ${count} 件。请告诉我商品名称，以便找到正确的那一件。`,
  },
  receiptNotFound:
    '没有找到附有小票照片的相关记录。请试试商店名称、日期或金额。',
  receiptFailed:
    '照片存在，但现在无法打开。请几分钟后再试。',
  moreReceipts: (count) =>
    `还有 ${count} 笔带照片的记录符合条件。请告诉我商店、日期或金额，以便找到正确的那一张。`,
  accountNotFound: (name) =>
    `在应用中找不到账户“${name}”。请在 Manage 中核对名称。`,

  company: {
    notInCatalog: (name) => `🏪 *${name}* 还不在您的公司目录中。`,
    activity: (activity) => `行业：${activity}`,
    askSave: '要添加它，以便与目录中的其他商店比较价格吗？',
    offerExpired:
      '该提议已过期。您可以在应用的 Manage > Companies 中通过 CNPJ 添加公司。',
    alreadySaved: (name) =>
      `您已添加 ${name}。如需查看或移除，请在应用中打开 Manage > Companies。`,
    alreadyAnswered: (name) =>
      `您已答复过关于 ${name} 的问题。如需添加，请在应用中打开 Manage > Companies。`,
    answerReceived: (name) =>
      `已收到关于 ${name} 的答复。请在应用的 Manage > Companies 中核对。`,
    saveFailed: (name) =>
      `暂时无法添加 ${name}。支出仍已记录。回复“添加公司”可重试。`,
    saved: (name) =>
      `🏪 ${name} 已在您的目录中。请在应用的 Manage > Companies 中查看。`,
    declined: (name) => `好的，不添加 ${name}。支出仍已记录。`,
    answerInText: '请回复“添加公司”或“暂不”。',
  },

  buttons: {
    confirmExpense: '确认支出',
    confirmIncome: '确认收入',
    isIncome: '这是收入',
    isExpense: '这是支出',
    importAll: '全部导入',
    cancel: '取消',
    saveCompany: '添加公司',
    skipCompany: '暂不',
  },
  replyWithNumber: '请回复编号：',

  words: {
    yes: ['是', '是的', '对', '好', '好的', '可以', '确认', 'ok'],
    no: ['不', '不是', '否', '取消'],
    more: ['更多'],
    back: ['返回'],
    noAccount: ['无账户', '不关联'],
  },
}
