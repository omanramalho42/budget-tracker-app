import type { Texts } from './pt'

export const es: Texts = {
  locale: 'es',

  languageSaved:
    '¡Listo! Te hablaré en español. Para cambiarlo, envía “idioma”.',
  news: (credits: number, days: number, link: string) =>
    [
      '¡Novedades en Budget Tracker!',
      'Conoce a *Monny*, tu asistente de finanzas. Conversa con él en la app por texto o por voz: te muestra dónde ahorrar, ayuda con metas e inversiones y recuerda lo que le contaste.',
      'La app también importa el extracto de tu tarjeta, reúne varias cuentas y exporta tus movimientos.',
      `La prueba gratis te da ${credits} créditos por ${days} días. Suscríbete a Premium o Deluxe para tener más créditos y hablar con él por voz.`,
      `Habla con Monny: ${link}`,
    ].join('\n\n'),
  howTo:
    'Cuéntame por texto o audio lo que gastaste o recibiste, por ejemplo “almorcé y gasté 25 reales”, o envía la foto de un recibo, una factura, el estado de cuenta de la tarjeta o un comprobante de Pix. Yo lo leo y lo registro en la app.\n\nTambién puedes enviar el estado de cuenta en PDF de hasta 15 MB. Un archivo más grande no me llega y se queda sin respuesta: en ese caso, usa *Importar factura* en la app.\n\nTambién respondo preguntas, como “¿cuánto gasté ayer?”, “¿en qué gasté más este mes?” o “¿cuál es el saldo de mis cuentas?”.',
  notLinked:
    'Este número todavía no está vinculado a una cuenta. En la app, abre Administrar > WhatsApp, genera un código y envía “VINCULAR <código>” aquí.',
  linked: '¡Número vinculado!',
  linkInvalid:
    'Código inválido o vencido. Genera uno nuevo en Administrar > WhatsApp en la app.',
  linkTaken:
    'Este número ya está vinculado a otra cuenta. Desvincúlalo allí antes de usar este código.',
  planExpired: (link: string) =>
    `Tu acceso al asistente terminó. Elige un plan en la app para continuar: ${link}`,
  planCredits: (link: string) =>
    `No tienes créditos suficientes para este mensaje. Consulta tu saldo y los planes en la app: ${link}`,
  pdfUnread: (link) =>
    `No pude abrir este PDF. Si pesa más de 15 MB, WhatsApp no me entrega el archivo. Impórtalo en la app, en *Importar factura*, que acepta PDF de cualquier tamaño: ${link}`,
  fileTooLarge: (link) =>
    `Ese archivo pesa más de 15 MB y WhatsApp no me lo entrega. Si es la factura, usa *Importar factura* en la app, que acepta PDF de cualquier tamaño: ${link}`,
  unsupportedMedia:
    'Envía un audio diciendo lo que gastaste o recibiste, o una foto legible del documento (recibo, factura, estado de cuenta o comprobante) en JPG, PNG, WEBP o PDF.',

  draftWaiting: '⏳ El movimiento anterior sigue esperando tu respuesta.',
  stillPending:
    'Todavía espero tu respuesta sobre el último movimiento. Toca uno de los botones, o responde “sí” para confirmar o “cancelar” para descartarlo.',
  cancelled: 'De acuerdo, descarté ese movimiento. No se registró nada.',
  replaced: 'El movimiento anterior, aún sin confirmar, fue descartado.',
  askAmount:
    '¡Bien! ¿Cuánto fue y en qué? Por ejemplo: “25 reales en el almuerzo”.',
  askPhoto:
    '¡Bien! Envía aquí la foto del comprobante, en JPG, PNG o WEBP, y yo lo leo y lo registro.',
  oneAtATime:
    'Noté más de un movimiento en el mensaje. Envía uno a la vez, para que confirmes cada uno.',
  onlyBrl:
    'Por WhatsApp solo registro montos en reales (BRL), pero la moneda de tu cuenta es otra. Regístralo en la app.',
  requestFailed:
    'No pude procesar tu pedido ahora. Inténtalo de nuevo en unos minutos.',

  audioUnreadable:
    'No pude abrir ese audio. Envía un mensaje de voz corto, grabado en el propio WhatsApp.',
  audioSilent:
    'No entendí lo que dijiste. Graba de nuevo, más cerca del micrófono, por ejemplo: “hoy almorcé y gasté 25 reales”.',
  audioFailed:
    'No pude escuchar tu audio ahora. Inténtalo de nuevo en unos minutos, o escribe el pedido.',

  unreadable: {
    image:
      'No pude abrir esa imagen. Envía la foto en JPG, PNG o WEBP, de hasta 10 MB.',
    document:
      'No pude identificar un recibo, una factura, un estado de cuenta o un comprobante en esta imagen. Envía una foto más nítida, con el documento completo.',
    amount:
      'Reconocí el documento, pero no pude leer el total. Envía otra foto con el total visible, sin cortar los bordes.',
    date: 'Reconocí el documento, pero no pude leer la fecha. Envía otra foto en la que la fecha se vea completa.',
  },
  documentFailed:
    'No pude procesar el documento ahora. Intenta enviar la foto de nuevo en unos minutos.',
  savedWithoutReply:
    'Tu gasto fue registrado. Revisa los datos en el historial de la app.',

  kinds: {
    receipt: '🧾 Recibo',
    invoice: '📄 Factura',
    card_statement: '💳 Estado de cuenta de la tarjeta',
    transfer: '💸 Comprobante de transferencia',
    message: '📝 Nuevo movimiento',
  },
  card: 'Tarjeta',
  dueOn: (date) => `vence el ${date}`,
  statementTotal: (count, total) => `${count} movimientos • total ${total}`,
  suggestedAccount: (name) => `Cuenta sugerida: ${name}`,
  futureEntries: '⚠️ Hay compras con fecha futura. Si es un error, cancela.',
  askImport: '¿Importo todos los movimientos como gastos?',
  amountOn: (amount, date) => `${amount} el ${date}`,
  installments: (plan) => `En cuotas: ${plan}`,
  equalInstallments: (count, each) => `${count}x de ${each}`,
  unevenInstallments: (count, first, others) =>
    `${count}x (1.ª de ${first}, las demás de ${others})`,
  items: (count) => `${count} ${count === 1 ? 'artículo' : 'artículos'}`,
  category: (name) => `Categoría: ${name}`,
  noCategory: 'Sin categoría',
  newCategory:
    '💡 Categoría nueva, sugerida por el rubro de la empresa. Se crea si confirmas.',
  suggestedCategory: '💡 Categoría sugerida por el rubro de la empresa.',
  tooManyInstallments: (count) =>
    `⚠️ Leí ${count} cuotas, por encima del límite. Registraré el total en un solo pago.`,
  amountFromItems:
    '⚠️ El total no se podía leer, así que sumé los artículos. Revisa el monto.',
  unusualDate: '⚠️ Esa fecha parece inusual. Si es un error, cancela.',
  askIncome: 'Lo entendí como un *ingreso*. ¿Confirmas?',
  askExpense: 'Lo entendí como un *gasto*. ¿Confirmas?',

  askAccount:
    '¿En qué cuenta debo registrarlo? Responde con el número o el nombre de la cuenta.',
  suggestedMark: '(sugerida)',
  withoutAccount: 'Guardar sin vincular a una cuenta',
  previousAccounts: 'Responde “volver” para ver las cuentas anteriores.',
  moreAccounts: 'Responde “más” para ver otras cuentas.',
  howToDiscard: 'Para descartarlo, responde “cancelar”.',
  accountUnavailable: 'Esa cuenta no está disponible. Elige otra opción.',

  statementImported: (count, total) =>
    `✅ Importé ${count} movimientos del estado de cuenta (${total}). Ya aparecen en la app.`,
  expenseSaved: (amount, date) =>
    `✅ Gasto de ${amount} registrado el ${date}. Ya aparece en la app.`,
  incomeSaved: (amount, date) =>
    `✅ Ingreso de ${amount} registrado el ${date}. Ya aparece en la app.`,
  amountInInstallments: (amount, plan) => `${amount} en ${plan}`,
  account: (name) => `Cuenta: ${name}.`,
  noAccount: 'sin vincular',

  upTo: (date) => `Hasta el ${date}`,
  between: (from, to) => `Del ${from} al ${to}`,
  today: (date) => `Hoy (${date})`,
  yesterday: (date) => `Ayer (${date})`,
  onDate: (date) => `El ${date}`,
  entries: (count) => `${count} ${count === 1 ? 'movimiento' : 'movimientos'}`,
  nothingFound: {
    expanse: 'No encontré gastos registrados.',
    income: 'No encontré ingresos registrados.',
    both: 'No encontré movimientos registrados.',
  },
  spent: 'Gastaste',
  received: 'Recibiste',
  expectedExpenses: 'Gastos previstos:',
  expectedIncome: 'Ingresos previstos:',
  difference: 'Diferencia:',
  incomeBy: 'De dónde vino:',
  expensesBy: 'En qué gastaste más:',
  otherCategories: 'Otras',
  latestOf: (shown, total) =>
    `Mostré los ${shown} más recientes de ${total}. Míralos todos en la app.`,
  noAccounts:
    'Todavía no tienes cuentas registradas. Agrega una en la app para seguir el saldo por aquí.',
  balanceTitle: '🏦 Saldo actual, según los movimientos de la app',
  cardMark: '(tarjeta)',
  otherAccounts: (count) => `Y ${count} más. Míralas todas en la app.`,
  product: {
    notFound:
      'No encontré un producto así entre los que compraste. Regístralo en Alcancía, en la app, con la factura y la garantía.',
    warrantyUntil: (date) => `🛡️ Garantía hasta ${date}`,
    warrantyEnded: (date) => `⚠️ La garantía terminó el ${date}`,
    noWarranty: '🛡️ Sin garantía registrada',
    photos: (count) =>
      `📎 ${count} ${count === 1 ? 'foto guardada' : 'fotos guardadas'}`,
    others: (count) =>
      `Y ${count} más. Dime el nombre del producto para encontrar el correcto.`,
  },
  receiptNotFound:
    'No encontré ninguna foto de recibo adjunta a un movimiento así. Prueba con el nombre de la tienda, el día o el monto.',
  receiptFailed:
    'La foto existe, pero no pude abrirla ahora. Pídela de nuevo en unos minutos.',
  moreReceipts: (count) =>
    `Hay ${count} más con foto que coinciden. Dime la tienda, el día o el monto para encontrar la correcta.`,
  accountNotFound: (name) =>
    `No encontré la cuenta “${name}” en la app. Revisa el nombre en Administrar.`,

  company: {
    notInCatalog: (name) =>
      `🏪 *${name}* todavía no está en tu catálogo de empresas.`,
    activity: (activity) => `Rubro: ${activity}`,
    askSave:
      '¿Quieres agregarla para comparar sus precios con las otras tiendas del catálogo?',
    offerExpired:
      'Esa oferta venció. Puedes agregar la empresa por su CNPJ en Administrar > Empresas en la app.',
    alreadySaved: (name) =>
      `Ya agregaste ${name}. Para verla o quitarla, abre Administrar > Empresas en la app.`,
    alreadyAnswered: (name) =>
      `Ya respondiste sobre ${name}. Para agregarla, abre Administrar > Empresas en la app.`,
    answerReceived: (name) =>
      `Ya recibí una respuesta sobre ${name}. Revísala en Administrar > Empresas en la app.`,
    saveFailed: (name) =>
      `No pude agregar ${name} ahora. El gasto sigue registrado. Responde “agregar empresa” para intentarlo de nuevo.`,
    saved: (name) =>
      `🏪 ${name} está en tu catálogo. Mírala en Administrar > Empresas en la app.`,
    declined: (name) =>
      `De acuerdo, no agregaré ${name}. El gasto sigue registrado.`,
    answerInText: 'Responde “agregar empresa” o “ahora no”.',
  },

  buttons: {
    confirmExpense: 'Confirmar gasto',
    confirmIncome: 'Confirmar ingreso',
    isIncome: 'Es un ingreso',
    isExpense: 'Es un gasto',
    importAll: 'Importar todo',
    cancel: 'Cancelar',
    saveCompany: 'Agregar empresa',
    skipCompany: 'Ahora no',
  },
  replyWithNumber: 'Responde con el número:',

  words: {
    yes: ['sí', 's', 'ok', 'vale', 'dale', 'claro', 'confirmar', 'confirmo'],
    no: ['no', 'n', 'cancelar', 'cancela', 'descartar'],
    more: ['más'],
    back: ['volver'],
    noAccount: ['sin cuenta'],
  },
}
