import type { Texts } from './pt'

export const ar: Texts = {
  // algarismos 0-9, para a pessoa responder com o mesmo número que lê
  locale: 'ar-u-nu-latn',

  languageSaved: 'تم! سأتحدث معك بالعربية. لتغييرها، أرسل «اللغة».',
  news: (credits: number, days: number, link: string) =>
    [
      'جديد Budget Tracker!',
      'تعرّف على *Monny*، مساعدك المالي. تحدّث معه في التطبيق كتابةً أو بالصوت: يوضح لك أين يمكنك التوفير، ويساعدك في الأهداف والاستثمارات، ويتذكر ما أخبرته به.',
      'يمكن للتطبيق أيضًا استيراد كشف البطاقة وجمع عدة حسابات وتصدير معاملاتك.',
      `تمنحك التجربة المجانية ${credits} رصيدًا لمدة ${days} يومًا. اشترك في Premium أو Deluxe للحصول على رصيد أكبر والتحدث معه بالصوت.`,
      `تحدّث مع Monny: ${link}`,
    ].join('\n\n'),
  howTo:
    'أخبرني كتابةً أو بالصوت بما أنفقته أو استلمته، مثل «تغديت وأنفقت 25 ريالًا برازيليًا»، أو أرسل صورة إيصال أو فاتورة أو كشف بطاقة أو تحويل Pix. سأقرؤها وأسجلها في التطبيق.\n\nأجيب أيضًا عن أسئلة مثل «كم أنفقت أمس؟» أو «أين أنفقت أكثر هذا الشهر؟» أو «ما رصيد حساباتي؟».',
  notLinked:
    'هذا الرقم غير مرتبط بحساب بعد. في التطبيق، افتح Manage > WhatsApp وأنشئ رمزًا ثم أرسل إلى هنا:\nVINCULAR <الرمز>',
  linked: 'تم ربط الرقم!',
  linkInvalid:
    'الرمز غير صالح أو منتهي الصلاحية. أنشئ رمزًا جديدًا من Manage > WhatsApp في التطبيق.',
  linkTaken:
    'هذا الرقم مرتبط بحساب آخر. ألغِ ربطه هناك قبل استخدام هذا الرمز.',
  planExpired: (link: string) =>
    `انتهت صلاحية وصولك إلى المساعد. اختر خطة في التطبيق للمتابعة: ${link}`,
  planCredits: (link: string) =>
    `رصيدك لا يكفي لهذه الرسالة. اطّلع على رصيدك والخطط في التطبيق: ${link}`,
  unsupportedMedia:
    'أرسل رسالة صوتية بما أنفقته أو استلمته، أو صورة واضحة للمستند (إيصال أو فاتورة أو كشف أو تحويل) بصيغة JPG أو PNG أو WEBP.',

  draftWaiting: '⏳ المعاملة السابقة ما زالت تنتظر ردك.',
  stillPending:
    'ما زلت أنتظر ردك بشأن المعاملة الأخيرة. اضغط أحد الأزرار، أو أجب «نعم» للتأكيد أو «إلغاء» لتجاهلها.',
  cancelled: 'حسنًا، ألغيت هذه المعاملة. لم يُسجَّل شيء.',
  replaced: 'أُلغيت المعاملة السابقة التي لم تُؤكَّد بعد.',
  askAmount: 'حسنًا! كم كان المبلغ، وعلى ماذا؟ مثال: «25 ريالًا على الغداء».',
  askPhoto:
    'حسنًا! أرسل صورة الإيصال هنا بصيغة JPG أو PNG أو WEBP، وسأقرؤها وأسجلها.',
  oneAtATime:
    'لاحظت أكثر من معاملة في الرسالة. أرسل واحدة في كل مرة لتؤكد كل معاملة.',
  onlyBrl:
    'عبر واتساب أسجل المبالغ بالريال البرازيلي (BRL) فقط، لكن عملة حسابك مختلفة. أضف المعاملة من التطبيق.',
  requestFailed: 'لم أتمكن من معالجة طلبك الآن. حاول مجددًا بعد بضع دقائق.',

  audioUnreadable:
    'لم أتمكن من فتح هذا الصوت. أرسل رسالة صوتية قصيرة مسجلة في واتساب نفسه.',
  audioSilent:
    'لم أفهم ما قيل. سجّل مرة أخرى بالقرب من الميكروفون، مثل: «تغديت اليوم وأنفقت 25 ريالًا».',
  audioFailed:
    'لم أتمكن من سماع رسالتك الصوتية الآن. حاول مجددًا بعد بضع دقائق، أو اكتب طلبك.',

  unreadable: {
    image:
      'لم أتمكن من فتح هذه الصورة. أرسلها بصيغة JPG أو PNG أو WEBP وبحجم لا يتجاوز 10 ميغابايت.',
    document:
      'لم أجد إيصالًا أو فاتورة أو كشف بطاقة أو تحويلًا في هذه الصورة. أرسل صورة أوضح تُظهر المستند كاملًا.',
    amount:
      'تعرفت على المستند لكن لم أتمكن من قراءة الإجمالي. أرسل صورة أخرى يظهر فيها الإجمالي دون قص الحواف.',
    date: 'تعرفت على المستند لكن لم أتمكن من قراءة التاريخ. أرسل صورة أخرى يظهر فيها التاريخ كاملًا.',
  },
  documentFailed:
    'لم أتمكن من معالجة المستند الآن. أعد إرسال الصورة بعد بضع دقائق.',
  savedWithoutReply: 'تم تسجيل مصروفك. راجع البيانات في سجل التطبيق.',

  kinds: {
    receipt: '🧾 إيصال',
    invoice: '📄 فاتورة',
    card_statement: '💳 كشف البطاقة',
    transfer: '💸 إيصال تحويل',
    message: '📝 معاملة جديدة',
  },
  card: 'بطاقة',
  dueOn: (date) => `تاريخ الاستحقاق ${date}`,
  statementTotal: (count, total) =>
    `عدد المعاملات: ${count} • الإجمالي ${total}`,
  suggestedAccount: (name) => `الحساب المقترح: ${name}`,
  futureEntries: '⚠️ توجد مشتريات بتاريخ مستقبلي. إن كان ذلك خطأ، فألغِ.',
  askImport: 'هل أستورد كل المعاملات كمصروفات؟',
  amountOn: (amount, date) => `${amount} بتاريخ ${date}`,
  installments: (plan) => `بالتقسيط: ${plan}`,
  equalInstallments: (count, each) => `${count} × ${each}`,
  unevenInstallments: (count, first, others) =>
    `${count} × (الأول ${first}، والبقية ${others})`,
  items: (count) => `عدد الأصناف: ${count}`,
  category: (name) => `الفئة: ${name}`,
  noCategory: 'بلا فئة',
  newCategory:
    '💡 فئة جديدة مقترحة حسب نشاط الشركة. تُنشأ إذا أكدت المعاملة.',
  suggestedCategory: '💡 فئة مقترحة حسب نشاط الشركة.',
  tooManyInstallments: (count) =>
    `⚠️ عدد الأقساط ${count} يتجاوز الحد. سأسجل الإجمالي دفعة واحدة.`,
  amountFromItems:
    '⚠️ لم يكن الإجمالي مقروءًا، فجمعت الأصناف. تحقق من المبلغ.',
  unusualDate: '⚠️ يبدو هذا التاريخ غير معتاد. إن كان خطأ، فألغِ.',
  askIncome: 'فهمتها على أنها *دخل*. هل تؤكد؟',
  askExpense: 'فهمتها على أنها *مصروف*. هل تؤكد؟',

  askAccount: 'في أي حساب أسجل المعاملة؟ أجب برقم الحساب أو اسمه.',
  suggestedMark: '(مقترح)',
  withoutAccount: 'الحفظ دون ربط بحساب',
  previousAccounts: 'أجب «رجوع» لعرض الحسابات السابقة.',
  moreAccounts: 'أجب «المزيد» لعرض حسابات أخرى.',
  howToDiscard: 'للإلغاء، أجب «إلغاء».',
  accountUnavailable: 'هذا الحساب غير متاح. اختر خيارًا آخر.',

  statementImported: (count, total) =>
    `✅ تم استيراد معاملات الكشف. العدد: ${count} (${total}). تجدها الآن في التطبيق.`,
  expenseSaved: (amount, date) =>
    `✅ تم تسجيل مصروف ${amount} بتاريخ ${date}. تجده الآن في التطبيق.`,
  incomeSaved: (amount, date) =>
    `✅ تم تسجيل دخل ${amount} بتاريخ ${date}. تجده الآن في التطبيق.`,
  amountInInstallments: (amount, plan) => `${amount} بالتقسيط ${plan}`,
  account: (name) => `الحساب: ${name}.`,
  noAccount: 'غير مرتبط',

  upTo: (date) => `حتى ${date}`,
  between: (from, to) => `من ${from} إلى ${to}`,
  today: (date) => `اليوم (${date})`,
  yesterday: (date) => `أمس (${date})`,
  onDate: (date) => `بتاريخ ${date}`,
  entries: (count) => `المعاملات: ${count}`,
  nothingFound: {
    expanse: 'لم أجد مصروفات مسجلة.',
    income: 'لم أجد دخلًا مسجلًا.',
    both: 'لم أجد معاملات مسجلة.',
  },
  spent: 'أنفقت',
  received: 'استلمت',
  expectedExpenses: 'المصروفات المتوقعة:',
  expectedIncome: 'الدخل المتوقع:',
  difference: 'الفرق:',
  incomeBy: 'مصدر الدخل:',
  expensesBy: 'أكثر ما أنفقت عليه:',
  otherCategories: 'أخرى',
  latestOf: (shown, total) =>
    `هذه أحدث ${shown} من أصل ${total}. شاهدها كلها في التطبيق.`,
  noAccounts:
    'ليس لديك حسابات بعد. أضف حسابًا في التطبيق لمتابعة رصيده هنا.',
  balanceTitle: '🏦 الرصيد الحالي حسب معاملات التطبيق',
  cardMark: '(بطاقة)',
  otherAccounts: (count) => `حسابات أخرى: ${count}. شاهدها كلها في التطبيق.`,
  accountNotFound: (name) =>
    `لم أجد الحساب «${name}» في التطبيق. تحقق من الاسم في Manage.`,

  company: {
    notInCatalog: (name) => `🏪 *${name}* ليست في دليل شركاتك بعد.`,
    activity: (activity) => `النشاط: ${activity}`,
    askSave: 'هل تريد إضافتها لمقارنة أسعارها مع متاجر الدليل الأخرى؟',
    offerExpired:
      'انتهت صلاحية هذا العرض. يمكنك إضافة الشركة برقم CNPJ من Manage > Companies في التطبيق.',
    alreadySaved: (name) =>
      `أضفت ${name} من قبل. لعرضها أو إزالتها، افتح Manage > Companies في التطبيق.`,
    alreadyAnswered: (name) =>
      `أجبت بشأن ${name} من قبل. لإضافتها، افتح Manage > Companies في التطبيق.`,
    answerReceived: (name) =>
      `وصلني رد بشأن ${name} من قبل. تحقق من Manage > Companies في التطبيق.`,
    saveFailed: (name) =>
      `لم أتمكن من إضافة ${name} الآن. ما زال المصروف مسجلًا. أجب «إضافة الشركة» للمحاولة مجددًا.`,
    saved: (name) =>
      `🏪 ${name} موجودة في دليلك. شاهدها في Manage > Companies في التطبيق.`,
    declined: (name) => `حسنًا، لن أضيف ${name}. ما زال المصروف مسجلًا.`,
    answerInText: 'أجب «إضافة الشركة» أو «ليس الآن».',
  },

  buttons: {
    confirmExpense: 'تأكيد المصروف',
    confirmIncome: 'تأكيد الدخل',
    isIncome: 'هذا دخل',
    isExpense: 'هذا مصروف',
    importAll: 'استيراد الكل',
    cancel: 'إلغاء',
    saveCompany: 'إضافة الشركة',
    skipCompany: 'ليس الآن',
  },
  replyWithNumber: 'أجب بالرقم:',

  words: {
    yes: ['نعم', 'أجل', 'ايوه', 'موافق', 'تأكيد', 'أؤكد', 'ok'],
    no: ['لا', 'إلغاء', 'الغاء', 'ألغ'],
    more: ['المزيد'],
    back: ['رجوع'],
    noAccount: ['بدون حساب', 'بلا حساب'],
  },
}
