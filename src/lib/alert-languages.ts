// Idiomas dos avisos de orçamento enviados por WhatsApp, SMS, e-mail e push.
// São os que o WhatsApp aceita em templates. Cada Content SID da Twilio guarda
// um idioma só, então há um template por linha desta lista (ver
// src/lib/alert-templates.ts). O código é o da Meta.

/** código: [assunto, texto] */
const TEXTS = {
  af: ['Begrotingswaarskuwing', 'Jy het ’n nuwe begrotingswaarskuwing. Maak die app oop om die besonderhede te sien.'],
  ar: ['تنبيه الميزانية', 'لديك تنبيه جديد بشأن الميزانية. افتح التطبيق للاطلاع على التفاصيل.'],
  az: ['Büdcə bildirişi', 'Yeni büdcə bildirişiniz var. Təfərrüatları görmək üçün tətbiqi açın.'],
  bg: ['Известие за бюджета', 'Имате ново известие за бюджета. Отворете приложението, за да видите подробностите.'],
  bn: ['বাজেট সতর্কতা', 'আপনার একটি নতুন বাজেট সতর্কতা আছে। বিস্তারিত দেখতে অ্যাপটি খুলুন।'],
  ca: ['Avís de pressupost', 'Tens un nou avís de pressupost. Obre l’aplicació per veure’n els detalls.'],
  cs: ['Upozornění na rozpočet', 'Máte nové upozornění na rozpočet. Podrobnosti najdete v aplikaci.'],
  da: ['Budgetadvarsel', 'Du har en ny budgetadvarsel. Åbn appen for at se detaljerne.'],
  de: ['Budgetwarnung', 'Du hast eine neue Budgetwarnung. Öffne die App, um die Details zu sehen.'],
  el: ['Ειδοποίηση προϋπολογισμού', 'Έχετε μια νέα ειδοποίηση προϋπολογισμού. Ανοίξτε την εφαρμογή για να δείτε τις λεπτομέρειες.'],
  en: ['Budget alert', 'You have a new budget alert. Open the app to see the details.'],
  es: ['Aviso de presupuesto', 'Tienes una nueva alerta de presupuesto. Abre la app para ver los detalles.'],
  et: ['Eelarve hoiatus', 'Teil on uus eelarve hoiatus. Üksikasjade nägemiseks avage rakendus.'],
  fa: ['هشدار بودجه', 'یک هشدار بودجه جدید دارید. برای دیدن جزئیات، برنامه را باز کنید.'],
  fi: ['Budjettihälytys', 'Sinulla on uusi budjettihälytys. Avaa sovellus nähdäksesi tiedot.'],
  fil: ['Alerto sa badyet', 'Mayroon kang bagong alerto sa badyet. Buksan ang app para makita ang mga detalye.'],
  fr: ['Alerte de budget', 'Vous avez une nouvelle alerte de budget. Ouvrez l’application pour voir les détails.'],
  ga: ['Foláireamh buiséid', 'Tá foláireamh buiséid nua agat. Oscail an aip chun na sonraí a fheiceáil.'],
  gu: ['બજેટ ચેતવણી', 'તમારી પાસે નવી બજેટ ચેતવણી છે. વિગતો જોવા માટે ઍપ ખોલો.'],
  ha: ['Faɗakarwar kasafin kuɗi', 'Kana da sabuwar faɗakarwar kasafin kuɗi. Buɗe manhajar don ganin cikakken bayani.'],
  he: ['התראת תקציב', 'יש לך התראת תקציב חדשה. יש לפתוח את האפליקציה כדי לראות את הפרטים.'],
  hi: ['बजट अलर्ट', 'आपके लिए एक नया बजट अलर्ट है। विवरण देखने के लिए ऐप खोलें।'],
  hr: ['Upozorenje o proračunu', 'Imate novo upozorenje o proračunu. Otvorite aplikaciju da biste vidjeli pojedinosti.'],
  hu: ['Költségvetési értesítés', 'Új költségvetési értesítése érkezett. A részletekért nyissa meg az alkalmazást.'],
  id: ['Peringatan anggaran', 'Anda memiliki peringatan anggaran baru. Buka aplikasi untuk melihat detailnya.'],
  it: ['Avviso di budget', 'Hai un nuovo avviso di budget. Apri l’app per vedere i dettagli.'],
  ja: ['予算のお知らせ', '予算に関する新しいお知らせがあります。アプリを開いて詳細をご確認ください。'],
  ka: ['ბიუჯეტის შეტყობინება', 'თქვენ გაქვთ ახალი შეტყობინება ბიუჯეტის შესახებ. დეტალების სანახავად გახსენით აპი.'],
  kk: ['Бюджет ескертуі', 'Сізде жаңа бюджет ескертуі бар. Толық ақпаратты көру үшін қолданбаны ашыңыз.'],
  kn: ['ಬಜೆಟ್ ಎಚ್ಚರಿಕೆ', 'ನಿಮಗೆ ಹೊಸ ಬಜೆಟ್ ಎಚ್ಚರಿಕೆ ಇದೆ. ವಿವರಗಳನ್ನು ನೋಡಲು ಆ್ಯಪ್ ತೆರೆಯಿರಿ.'],
  ko: ['예산 알림', '새로운 예산 알림이 있습니다. 앱을 열어 자세한 내용을 확인하세요.'],
  ky_KG: ['Бюджет эскертүүсү', 'Сизде жаңы бюджет эскертүүсү бар. Чоо-жайын көрүү үчүн колдонмону ачыңыз.'],
  lo: ['ແຈ້ງເຕືອນງົບປະມານ', 'ທ່ານມີການແຈ້ງເຕືອນງົບປະມານໃໝ່. ເປີດແອັບເພື່ອເບິ່ງລາຍລະອຽດ.'],
  lt: ['Biudžeto įspėjimas', 'Turite naują biudžeto įspėjimą. Atidarykite programėlę, kad pamatytumėte išsamią informaciją.'],
  lv: ['Budžeta brīdinājums', 'Jums ir jauns budžeta brīdinājums. Atveriet lietotni, lai skatītu informāciju.'],
  mk: ['Известување за буџетот', 'Имате ново известување за буџетот. Отворете ја апликацијата за да ги видите деталите.'],
  ml: ['ബജറ്റ് മുന്നറിയിപ്പ്', 'നിങ്ങൾക്ക് പുതിയൊരു ബജറ്റ് മുന്നറിയിപ്പുണ്ട്. വിശദാംശങ്ങൾ കാണാൻ ആപ്പ് തുറക്കുക.'],
  mr: ['बजेट सूचना', 'तुमच्यासाठी बजेटची नवीन सूचना आहे. तपशील पाहण्यासाठी ॲप उघडा.'],
  ms: ['Makluman bajet', 'Anda mempunyai makluman bajet baharu. Buka aplikasi untuk melihat butirannya.'],
  nb: ['Budsjettvarsel', 'Du har et nytt budsjettvarsel. Åpne appen for å se detaljene.'],
  nl: ['Budgetmelding', 'Je hebt een nieuwe budgetmelding. Open de app om de details te bekijken.'],
  pa: ['ਬਜਟ ਚੇਤਾਵਨੀ', 'ਤੁਹਾਡੇ ਲਈ ਇੱਕ ਨਵੀਂ ਬਜਟ ਚੇਤਾਵਨੀ ਹੈ। ਵੇਰਵੇ ਦੇਖਣ ਲਈ ਐਪ ਖੋਲ੍ਹੋ।'],
  pl: ['Alert budżetowy', 'Masz nowy alert budżetowy. Otwórz aplikację, aby zobaczyć szczegóły.'],
  pt_BR: ['Aviso de orçamento', 'Você tem um novo alerta de orçamento. Abra o app para ver os detalhes.'],
  pt_PT: ['Aviso de orçamento', 'Tem um novo alerta de orçamento. Abra a aplicação para ver os detalhes.'],
  ro: ['Alertă de buget', 'Aveți o nouă alertă de buget. Deschideți aplicația pentru a vedea detaliile.'],
  ru: ['Уведомление о бюджете', 'У вас новое уведомление о бюджете. Откройте приложение, чтобы посмотреть подробности.'],
  rw_RW: ['Imenyesha ry’ingengo y’imari', 'Ufite imenyesha rishya ry’ingengo y’imari. Fungura porogaramu urebe ibisobanuro birambuye.'],
  sk: ['Upozornenie na rozpočet', 'Máte nové upozornenie na rozpočet. Podrobnosti nájdete v aplikácii.'],
  sl: ['Opozorilo o proračunu', 'Imate novo opozorilo o proračunu. Odprite aplikacijo za ogled podrobnosti.'],
  sq: ['Njoftim për buxhetin', 'Keni një njoftim të ri për buxhetin. Hapni aplikacionin për të parë hollësitë.'],
  sr: ['Упозорење о буџету', 'Имате ново упозорење о буџету. Отворите апликацију да бисте видели детаље.'],
  sv: ['Budgetvarning', 'Du har en ny budgetvarning. Öppna appen för att se detaljerna.'],
  sw: ['Arifa ya bajeti', 'Una arifa mpya ya bajeti. Fungua programu ili kuona maelezo.'],
  ta: ['பட்ஜெட் எச்சரிக்கை', 'உங்களுக்குப் புதிய பட்ஜெட் எச்சரிக்கை உள்ளது. விவரங்களைப் பார்க்க ஆப்ஸைத் திறக்கவும்.'],
  te: ['బడ్జెట్ హెచ్చరిక', 'మీకు కొత్త బడ్జెట్ హెచ్చరిక ఉంది. వివరాలు చూడటానికి యాప్‌ను తెరవండి.'],
  th: ['แจ้งเตือนงบประมาณ', 'คุณมีการแจ้งเตือนงบประมาณใหม่ เปิดแอปเพื่อดูรายละเอียด'],
  tr: ['Bütçe uyarısı', 'Yeni bir bütçe uyarınız var. Ayrıntıları görmek için uygulamayı açın.'],
  uk: ['Сповіщення про бюджет', 'У вас нове сповіщення про бюджет. Відкрийте застосунок, щоб переглянути подробиці.'],
  ur: ['بجٹ الرٹ', 'آپ کے لیے ایک نیا بجٹ الرٹ ہے۔ تفصیلات دیکھنے کے لیے ایپ کھولیں۔'],
  uz: ['Budjet ogohlantirishi', 'Sizda yangi budjet ogohlantirishi bor. Tafsilotlarni ko‘rish uchun ilovani oching.'],
  vi: ['Cảnh báo ngân sách', 'Bạn có một cảnh báo ngân sách mới. Hãy mở ứng dụng để xem chi tiết.'],
  zh_CN: ['预算提醒', '您有一条新的预算提醒。请打开应用查看详情。'],
  zh_HK: ['預算提示', '你有一則新的預算提示。請開啟應用程式查看詳情。'],
  zh_TW: ['預算提醒', '您有一則新的預算提醒。請開啟應用程式查看詳細資訊。'],
  zu: ['Isexwayiso sesabelomali', 'Unesexwayiso esisha sesabelomali. Vula uhlelo lokusebenza ukuze ubone imininingwane.'],
} as const satisfies Record<string, readonly [title: string, text: string]>

export type AlertLanguage = keyof typeof TEXTS
export const ALERT_LANGUAGES = Object.keys(TEXTS) as AlertLanguage[]

export const isAlertLanguage = (value: unknown): value is AlertLanguage =>
  typeof value === 'string' && Object.hasOwn(TEXTS, value)

export function alertText(language: AlertLanguage) {
  const [title, text] = TEXTS[language]
  // fora do app o aviso precisa dizer de quem é
  return { title, text, message: `Budget Tracker: ${text}` }
}

const SUMMARY = {
  pt: ['Resumo diário de gastos', 'Seu resumo diário de gastos está pronto. Abra o app para ver os detalhes.'],
  en: ['Daily spending summary', 'Your daily spending summary is ready. Open the app to see the details.'],
  es: ['Resumen diario de gastos', 'Tu resumen diario de gastos está listo. Abre la app para ver los detalles.'],
} as const

const CREDITS = {
  pt: ['Créditos renovados', 'Seus créditos de IA foram renovados. Abra o app para usar.'],
  en: ['Credits renewed', 'Your AI credits have been renewed. Open the app to use them.'],
  es: ['Créditos renovados', 'Tus créditos de IA se renovaron. Abre la app para usarlos.'],
} as const

/** Textos só nos idiomas do app. Nos demais, o aviso vai em inglês. */
const appText =
  (texts: Record<'pt' | 'en' | 'es', readonly [string, string]>) =>
  (language: AlertLanguage) => {
    const base = language.split('_')[0]
    const [title, text] = texts[base === 'pt' || base === 'es' ? base : 'en']
    return { title, text, message: `Budget Tracker: ${text}` }
  }

export const dailySummaryText = appText(SUMMARY)
export const creditsRenewedText = appText(CREDITS)

/** Sem escolha própria, os avisos seguem o idioma do app. */
export function alertLanguageFor(region: {
  language: 'pt' | 'en' | 'es'
  country: string
}): AlertLanguage {
  if (region.language !== 'pt') return region.language
  return region.country === 'BR' ? 'pt_BR' : 'pt_PT'
}

/** Nome do idioma na língua de quem lê e no próprio idioma. */
export function alertLanguageOptions(locale: string) {
  const name = (code: AlertLanguage, inLocale: string) =>
    new Intl.DisplayNames(inLocale, {
      type: 'language',
      languageDisplay: 'standard',
    }).of(code.replace('_', '-')) ?? code
  return ALERT_LANGUAGES.map((code) => ({
    code,
    name: name(code, locale),
    nativeName: name(code, code.replace('_', '-')),
  })).sort((a, b) => a.name.localeCompare(b.name, locale))
}
export type AlertLanguageOption = ReturnType<typeof alertLanguageOptions>[number]
