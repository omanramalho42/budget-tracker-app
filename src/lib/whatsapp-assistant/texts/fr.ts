import type { Texts } from './pt'

export const fr: Texts = {
  locale: 'fr',

  languageSaved:
    'C’est noté ! Je vous parlerai en français. Pour changer, envoyez « langue ».',
  news: (credits: number, days: number, link: string) =>
    [
      'Du nouveau dans Budget Tracker !',
      'Découvrez *Monny*, votre assistant financier. Parlez-lui dans l’application par écrit ou à voix haute : il montre où économiser, aide pour vos objectifs et vos placements, et se souvient de ce que vous lui avez dit.',
      'L’application importe aussi votre relevé de carte, réunit plusieurs comptes et exporte vos opérations.',
      `L’essai gratuit vous donne ${credits} crédits pendant ${days} jours. Abonnez-vous à Premium ou Deluxe pour obtenir plus de crédits et lui parler à voix haute.`,
      `Parler à Monny : ${link}`,
    ].join('\n\n'),
  howTo:
    'Dites-moi par texte ou par audio ce que vous avez dépensé ou reçu, par exemple « j’ai déjeuné et dépensé 25 réaux », ou envoyez la photo d’un ticket, d’une facture, d’un relevé de carte ou d’un reçu Pix. Je le lis et l’enregistre dans l’application.\n\nVous pouvez aussi envoyer le relevé en PDF, jusqu’à 15 Mo. Un fichier plus lourd ne me parvient pas et reste sans réponse : dans ce cas, importez-le dans l’application.\n\nJe réponds aussi aux questions, comme « combien ai-je dépensé hier ? », « où ai-je le plus dépensé ce mois-ci ? » ou « quel est le solde de mes comptes ? ».',
  notLinked:
    'Ce numéro n’est pas encore associé à un compte. Dans l’application, ouvrez Manage > WhatsApp, générez un code et envoyez « VINCULAR <code> » ici.',
  linked: 'Numéro associé !',
  linkInvalid:
    'Code invalide ou expiré. Générez-en un nouveau dans Manage > WhatsApp dans l’application.',
  linkTaken:
    'Ce numéro est déjà associé à un autre compte. Dissociez-le là-bas avant d’utiliser ce code.',
  planExpired: (link: string) =>
    `Votre accès à l’assistant est terminé. Choisissez une offre dans l’application pour continuer : ${link}`,
  planCredits: (link: string) =>
    `Vous n’avez pas assez de crédits pour ce message. Consultez votre solde et les offres dans l’application : ${link}`,
  pdfUnread: (link) =>
    `Je n’ai pas pu ouvrir ce PDF. S’il dépasse 15 Mo, WhatsApp ne me transmet pas le fichier. Importez-le dans l’application, qui accepte les PDF de toute taille : ${link}`,
  fileTooLarge: (link) =>
    `Ce fichier dépasse 15 Mo et WhatsApp ne me le transmet pas. Si c’est votre relevé, importez-le dans l’application, qui accepte les PDF de toute taille : ${link}`,
  unsupportedMedia:
    'Envoyez un audio disant ce que vous avez dépensé ou reçu, ou une photo lisible du document (ticket, facture, relevé ou reçu) en JPG, PNG, WEBP ou PDF.',

  draftWaiting: '⏳ L’opération précédente attend toujours votre réponse.',
  stillPending:
    'J’attends encore votre réponse sur la dernière opération. Touchez un des boutons, ou répondez « oui » pour confirmer ou « annuler » pour l’abandonner.',
  cancelled: 'D’accord, j’ai abandonné cette opération. Rien n’a été enregistré.',
  replaced: 'L’opération précédente, pas encore confirmée, a été abandonnée.',
  askAmount:
    'Très bien ! Quel était le montant, et pour quoi ? Par exemple : « 25 réaux pour le déjeuner ».',
  askPhoto:
    'Très bien ! Envoyez ici la photo du reçu, en JPG, PNG ou WEBP, et je l’enregistre après l’avoir lue.',
  oneAtATime:
    'J’ai remarqué plusieurs opérations dans le message. Envoyez-les une par une, pour confirmer chacune.',
  onlyBrl:
    'Sur WhatsApp, je n’enregistre que des montants en réaux (BRL), mais votre compte utilise une autre devise. Ajoutez l’opération dans l’application.',
  requestFailed:
    'Je n’ai pas pu traiter votre demande. Réessayez dans quelques minutes.',

  audioUnreadable:
    'Je n’ai pas pu ouvrir cet audio. Envoyez un court message vocal enregistré dans WhatsApp.',
  audioSilent:
    'Je n’ai pas compris. Enregistrez à nouveau, plus près du micro, par exemple : « j’ai déjeuné aujourd’hui et dépensé 25 réaux ».',
  audioFailed:
    'Je n’ai pas pu écouter votre audio. Réessayez dans quelques minutes, ou écrivez votre demande.',

  unreadable: {
    image:
      'Je n’ai pas pu ouvrir cette image. Envoyez la photo en JPG, PNG ou WEBP, de 10 Mo maximum.',
    document:
      'Je n’ai pas trouvé de ticket, de facture, de relevé ou de reçu dans cette image. Envoyez une photo plus nette, avec le document entier.',
    amount:
      'J’ai reconnu le document, mais je n’ai pas pu lire le total. Envoyez une autre photo avec le total visible, sans couper les bords.',
    date: 'J’ai reconnu le document, mais je n’ai pas pu lire la date. Envoyez une autre photo où la date est entière.',
  },
  documentFailed:
    'Je n’ai pas pu traiter le document. Renvoyez la photo dans quelques minutes.',
  savedWithoutReply:
    'Votre dépense a été enregistrée. Vérifiez les détails dans l’historique de l’application.',

  kinds: {
    receipt: '🧾 Ticket de caisse',
    invoice: '📄 Facture',
    card_statement: '💳 Relevé de carte',
    transfer: '💸 Reçu de virement',
    message: '📝 Nouvelle opération',
  },
  card: 'Carte',
  dueOn: (date) => `échéance le ${date}`,
  statementTotal: (count, total) => `${count} opérations • total ${total}`,
  suggestedAccount: (name) => `Compte suggéré : ${name}`,
  futureEntries:
    '⚠️ Certains achats ont une date future. Si c’est une erreur, annulez.',
  askImport: 'J’importe toutes les opérations comme dépenses ?',
  amountOn: (amount, date) => `${amount} le ${date}`,
  installments: (plan) => `En plusieurs fois : ${plan}`,
  equalInstallments: (count, each) => `${count} x ${each}`,
  unevenInstallments: (count, first, others) =>
    `${count} x (1re de ${first}, les autres de ${others})`,
  items: (count) => `${count} ${count < 2 ? 'article' : 'articles'}`,
  category: (name) => `Catégorie : ${name}`,
  noCategory: 'Sans catégorie',
  newCategory:
    '💡 Nouvelle catégorie, suggérée par l’activité de l’entreprise. Elle est créée si vous confirmez.',
  suggestedCategory: '💡 Catégorie suggérée par l’activité de l’entreprise.',
  tooManyInstallments: (count) =>
    `⚠️ J’ai lu ${count} échéances, au-delà de la limite. J’enregistrerai le total en une seule fois.`,
  amountFromItems:
    '⚠️ Le total n’était pas lisible : j’ai additionné les articles. Vérifiez le montant.',
  unusualDate: '⚠️ Cette date semble inhabituelle. Si elle est fausse, annulez.',
  askIncome: 'J’ai compris un *revenu*. Vous confirmez ?',
  askExpense: 'J’ai compris une *dépense*. Vous confirmez ?',

  askAccount:
    'Sur quel compte dois-je l’enregistrer ? Répondez avec le numéro ou le nom du compte.',
  suggestedMark: '(suggéré)',
  withoutAccount: 'Enregistrer sans compte',
  previousAccounts: 'Répondez « retour » pour voir les comptes précédents.',
  moreAccounts: 'Répondez « plus » pour voir d’autres comptes.',
  howToDiscard: 'Pour abandonner, répondez « annuler ».',
  accountUnavailable:
    'Ce compte n’est pas disponible. Choisissez une autre option.',

  statementImported: (count, total) =>
    `✅ J’ai importé ${count} opérations du relevé (${total}). Elles sont déjà dans l’application.`,
  expenseSaved: (amount, date) =>
    `✅ Dépense de ${amount} enregistrée au ${date}. Elle est déjà dans l’application.`,
  incomeSaved: (amount, date) =>
    `✅ Revenu de ${amount} enregistré au ${date}. Il est déjà dans l’application.`,
  amountInInstallments: (amount, plan) => `${amount} en ${plan}`,
  account: (name) => `Compte : ${name}.`,
  noAccount: 'aucun',

  upTo: (date) => `Jusqu’au ${date}`,
  between: (from, to) => `Du ${from} au ${to}`,
  today: (date) => `Aujourd’hui (${date})`,
  yesterday: (date) => `Hier (${date})`,
  onDate: (date) => `Le ${date}`,
  entries: (count) => `${count} ${count < 2 ? 'opération' : 'opérations'}`,
  nothingFound: {
    expanse: 'Je n’ai trouvé aucune dépense.',
    income: 'Je n’ai trouvé aucun revenu.',
    both: 'Je n’ai trouvé aucune opération.',
  },
  spent: 'Vous avez dépensé',
  received: 'Vous avez reçu',
  expectedExpenses: 'Dépenses prévues :',
  expectedIncome: 'Revenus prévus :',
  difference: 'Différence :',
  incomeBy: 'D’où cela vient :',
  expensesBy: 'Principales dépenses :',
  otherCategories: 'Autres',
  latestOf: (shown, total) =>
    `Voici les ${shown} plus récentes sur ${total}. Voyez-les toutes dans l’application.`,
  noAccounts:
    'Vous n’avez pas encore de compte. Ajoutez-en un dans l’application pour suivre son solde ici.',
  balanceTitle: '🏦 Solde actuel, d’après les opérations de l’application',
  cardMark: '(carte)',
  otherAccounts: (count) =>
    `Et ${count} de plus. Voyez-les tous dans l’application.`,
  product: {
    notFound:
      'Je n’ai trouvé aucun produit de ce type parmi vos achats. Ajoutez-le dans l’épargne, dans l’application, avec sa facture et sa garantie.',
    warrantyUntil: (date) => `🛡️ Garantie jusqu’au ${date}`,
    warrantyEnded: (date) => `⚠️ La garantie a pris fin le ${date}`,
    noWarranty: '🛡️ Aucune garantie enregistrée',
    photos: (count) =>
      `📎 Photos enregistrées : ${count}`,
    others: (count) =>
      `Et ${count} de plus. Indiquez le nom du produit pour trouver le bon.`,
  },
  receiptNotFound:
    'Je n’ai trouvé aucune photo de reçu jointe à une opération de ce type. Essayez avec le nom du magasin, le jour ou le montant.',
  receiptFailed:
    'La photo existe, mais je n’ai pas pu l’ouvrir. Redemandez-la dans quelques minutes.',
  moreReceipts: (count) =>
    `Autres opérations correspondantes avec photo : ${count}. Indiquez le magasin, le jour ou le montant pour trouver la bonne.`,
  accountNotFound: (name) =>
    `Je n’ai pas trouvé le compte « ${name} » dans l’application. Vérifiez le nom dans Manage.`,

  company: {
    notInCatalog: (name) =>
      `🏪 *${name}* n’est pas encore dans votre catalogue d’entreprises.`,
    activity: (activity) => `Activité : ${activity}`,
    askSave:
      'Voulez-vous l’ajouter pour comparer ses prix avec les autres magasins du catalogue ?',
    offerExpired:
      'Cette proposition a expiré. Vous pouvez ajouter l’entreprise avec son CNPJ dans Manage > Companies dans l’application.',
    alreadySaved: (name) =>
      `Vous avez déjà ajouté ${name}. Pour la voir ou la retirer, ouvrez Manage > Companies dans l’application.`,
    alreadyAnswered: (name) =>
      `Vous avez déjà répondu au sujet de ${name}. Pour l’ajouter, ouvrez Manage > Companies dans l’application.`,
    answerReceived: (name) =>
      `J’ai déjà reçu une réponse au sujet de ${name}. Vérifiez dans Manage > Companies dans l’application.`,
    saveFailed: (name) =>
      `Je n’ai pas pu ajouter ${name}. La dépense reste enregistrée. Répondez « ajouter » pour réessayer.`,
    saved: (name) =>
      `🏪 ${name} est dans votre catalogue. Voyez-la dans Manage > Companies dans l’application.`,
    declined: (name) =>
      `D’accord, je n’ajouterai pas ${name}. La dépense reste enregistrée.`,
    answerInText: 'Répondez « ajouter » ou « pas maintenant ».',
  },

  buttons: {
    confirmExpense: 'Confirmer la dépense',
    confirmIncome: 'Confirmer le revenu',
    isIncome: 'C’est un revenu',
    isExpense: 'C’est une dépense',
    importAll: 'Tout importer',
    cancel: 'Annuler',
    saveCompany: 'Ajouter',
    skipCompany: 'Pas maintenant',
  },
  replyWithNumber: 'Répondez avec le numéro :',

  words: {
    yes: ['oui', 'o', 'ok', 'd’accord', 'confirmer', 'je confirme'],
    no: ['non', 'n', 'annuler', 'annule'],
    more: ['plus'],
    back: ['retour'],
    noAccount: ['sans compte', 'aucun'],
  },
}
