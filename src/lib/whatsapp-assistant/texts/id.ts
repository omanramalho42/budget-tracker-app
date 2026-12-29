import type { Texts } from './pt'

export const id: Texts = {
  locale: 'id',

  languageSaved:
    'Siap! Saya akan berbicara dalam bahasa Indonesia. Untuk mengganti, kirim “bahasa”.',
  news: (credits: number, days: number, link: string) =>
    [
      'Yang baru di Budget Tracker!',
      'Kenalkan *Monny*, asisten keuangan Anda. Mengobrollah dengannya di aplikasi lewat teks atau suara: ia menunjukkan di mana Anda bisa berhemat, membantu soal target dan investasi, serta mengingat yang Anda ceritakan.',
      'Aplikasi ini juga mengimpor tagihan kartu, menyatukan beberapa rekening, dan mengekspor transaksi Anda.',
      `Uji coba gratis memberi ${credits} kredit selama ${days} hari. Berlangganan Premium atau Deluxe untuk mendapat lebih banyak kredit dan berbicara dengannya lewat suara.`,
      `Bicara dengan Monny: ${link}`,
    ].join('\n\n'),
  howTo:
    'Ceritakan lewat teks atau pesan suara apa yang Anda belanjakan atau terima, misalnya “makan siang habis 25 real”, atau kirim foto struk, faktur, tagihan kartu, atau bukti transfer Pix. Saya baca dan catat di aplikasi.\n\nTagihan juga bisa dikirim dalam PDF hingga 15 MB. Berkas yang lebih besar tidak sampai ke saya, jadi tidak akan dibalas: impor lewat aplikasi.\n\nSaya juga menjawab pertanyaan, seperti “berapa pengeluaran saya kemarin?”, “pengeluaran terbesar bulan ini di mana?”, atau “berapa saldo rekening saya?”.',
  notLinked:
    'Nomor ini belum terhubung ke akun. Di aplikasi, buka Manage > WhatsApp, buat kode, lalu kirim “VINCULAR <kode>” ke sini.',
  linked: 'Nomor terhubung!',
  linkInvalid:
    'Kode tidak valid atau kedaluwarsa. Buat kode baru di Manage > WhatsApp di aplikasi.',
  linkTaken:
    'Nomor ini sudah terhubung ke akun lain. Putuskan dulu di sana sebelum memakai kode ini.',
  planExpired: (link: string) =>
    `Akses Anda ke asisten telah berakhir. Pilih paket di aplikasi untuk melanjutkan: ${link}`,
  planCredits: (link: string) =>
    `Kredit Anda tidak cukup untuk pesan ini. Lihat saldo dan paket di aplikasi: ${link}`,
  pdfUnread: (link) =>
    `Saya tidak bisa membuka PDF ini. Jika lebih dari 15 MB, WhatsApp tidak mengirimkan berkasnya kepada saya. Impor lewat aplikasi, yang menerima PDF ukuran apa pun: ${link}`,
  fileTooLarge: (link) =>
    `Berkas itu lebih dari 15 MB, jadi WhatsApp tidak mengirimkannya kepada saya. Jika itu tagihan, impor lewat aplikasi, yang menerima PDF ukuran apa pun: ${link}`,
  unsupportedMedia:
    'Kirim pesan suara tentang apa yang Anda belanjakan atau terima, atau foto dokumen yang jelas (struk, faktur, tagihan, atau bukti transfer) dalam JPG, PNG, WEBP, atau PDF.',

  draftWaiting: '⏳ Transaksi sebelumnya masih menunggu jawaban Anda.',
  stillPending:
    'Saya masih menunggu jawaban Anda tentang transaksi terakhir. Ketuk salah satu tombol, atau balas “ya” untuk konfirmasi atau “batal” untuk membuangnya.',
  cancelled: 'Baik, transaksi itu saya buang. Tidak ada yang dicatat.',
  replaced: 'Transaksi sebelumnya, yang belum dikonfirmasi, telah dibuang.',
  askAmount:
    'Baik! Berapa jumlahnya, dan untuk apa? Misalnya: “25 real untuk makan siang”.',
  askPhoto:
    'Baik! Kirim foto buktinya di sini, dalam JPG, PNG, atau WEBP, lalu saya baca dan catat.',
  oneAtATime:
    'Ada lebih dari satu transaksi dalam pesan itu. Kirim satu per satu, supaya Anda bisa mengonfirmasi masing-masing.',
  onlyBrl:
    'Lewat WhatsApp saya hanya mencatat jumlah dalam real Brasil (BRL), tetapi akun Anda memakai mata uang lain. Catat lewat aplikasi.',
  requestFailed:
    'Saya tidak bisa memproses permintaan Anda sekarang. Coba lagi beberapa menit lagi.',

  audioUnreadable:
    'Saya tidak bisa membuka audio itu. Kirim pesan suara singkat yang direkam langsung di WhatsApp.',
  audioSilent:
    'Saya tidak menangkap ucapannya. Rekam lagi lebih dekat ke mikrofon, misalnya: “tadi makan siang habis 25 real”.',
  audioFailed:
    'Saya tidak bisa mendengarkan audio Anda sekarang. Coba lagi beberapa menit lagi, atau tulis permintaannya.',

  unreadable: {
    image:
      'Saya tidak bisa membuka gambar itu. Kirim foto dalam JPG, PNG, atau WEBP, maksimal 10 MB.',
    document:
      'Saya tidak menemukan struk, faktur, tagihan kartu, atau bukti transfer di gambar ini. Kirim foto yang lebih tajam dengan dokumen utuh.',
    amount:
      'Saya mengenali dokumennya, tetapi totalnya tidak terbaca. Kirim foto lain dengan total terlihat dan tepi tidak terpotong.',
    date: 'Saya mengenali dokumennya, tetapi tanggalnya tidak terbaca. Kirim foto lain dengan tanggal terlihat lengkap.',
  },
  documentFailed:
    'Saya tidak bisa memproses dokumen sekarang. Coba kirim fotonya lagi beberapa menit lagi.',
  savedWithoutReply:
    'Pengeluaran Anda sudah dicatat. Periksa datanya di riwayat aplikasi.',

  kinds: {
    receipt: '🧾 Struk',
    invoice: '📄 Faktur',
    card_statement: '💳 Tagihan kartu',
    transfer: '💸 Bukti transfer',
    message: '📝 Transaksi baru',
  },
  card: 'Kartu',
  dueOn: (date) => `jatuh tempo ${date}`,
  statementTotal: (count, total) => `${count} transaksi • total ${total}`,
  suggestedAccount: (name) => `Saran rekening: ${name}`,
  futureEntries:
    '⚠️ Ada pembelian bertanggal di masa depan. Jika salah, batalkan.',
  askImport: 'Impor semua transaksi sebagai pengeluaran?',
  amountOn: (amount, date) => `${amount} pada ${date}`,
  installments: (plan) => `Cicilan: ${plan}`,
  equalInstallments: (count, each) => `${count}x ${each}`,
  unevenInstallments: (count, first, others) =>
    `${count}x (pertama ${first}, lainnya ${others})`,
  items: (count) => `${count} barang`,
  category: (name) => `Kategori: ${name}`,
  noCategory: 'Tanpa kategori',
  newCategory:
    '💡 Kategori baru, disarankan dari bidang usaha perusahaan. Dibuat jika Anda mengonfirmasi.',
  suggestedCategory: '💡 Kategori disarankan dari bidang usaha perusahaan.',
  tooManyInstallments: (count) =>
    `⚠️ Terbaca ${count} cicilan, melebihi batas. Totalnya akan saya catat sebagai satu pembayaran.`,
  amountFromItems:
    '⚠️ Totalnya tidak terbaca, jadi saya menjumlahkan barangnya. Periksa jumlahnya.',
  unusualDate: '⚠️ Tanggal itu tampak tidak biasa. Jika salah, batalkan.',
  askIncome: 'Saya membacanya sebagai *pemasukan*. Konfirmasi?',
  askExpense: 'Saya membacanya sebagai *pengeluaran*. Konfirmasi?',

  askAccount:
    'Dicatat di rekening mana? Balas dengan nomor atau nama rekening.',
  suggestedMark: '(disarankan)',
  withoutAccount: 'Simpan tanpa rekening',
  previousAccounts: 'Balas “kembali” untuk melihat rekening sebelumnya.',
  moreAccounts: 'Balas “lagi” untuk melihat rekening lain.',
  howToDiscard: 'Untuk membuangnya, balas “batal”.',
  accountUnavailable: 'Rekening itu tidak tersedia. Pilih opsi lain.',

  statementImported: (count, total) =>
    `✅ Saya mengimpor ${count} transaksi dari tagihan (${total}). Sudah muncul di aplikasi.`,
  expenseSaved: (amount, date) =>
    `✅ Pengeluaran ${amount} dicatat pada ${date}. Sudah muncul di aplikasi.`,
  incomeSaved: (amount, date) =>
    `✅ Pemasukan ${amount} dicatat pada ${date}. Sudah muncul di aplikasi.`,
  amountInInstallments: (amount, plan) => `${amount}, cicilan ${plan},`,
  account: (name) => `Rekening: ${name}.`,
  noAccount: 'tidak ada',

  upTo: (date) => `Sampai ${date}`,
  between: (from, to) => `Dari ${from} sampai ${to}`,
  today: (date) => `Hari ini (${date})`,
  yesterday: (date) => `Kemarin (${date})`,
  onDate: (date) => `Pada ${date}`,
  entries: (count) => `${count} transaksi`,
  nothingFound: {
    expanse: 'Tidak ada pengeluaran yang tercatat.',
    income: 'Tidak ada pemasukan yang tercatat.',
    both: 'Tidak ada transaksi yang tercatat.',
  },
  spent: 'Pengeluaran Anda',
  received: 'Pemasukan Anda',
  expectedExpenses: 'Perkiraan pengeluaran:',
  expectedIncome: 'Perkiraan pemasukan:',
  difference: 'Selisih:',
  incomeBy: 'Sumbernya:',
  expensesBy: 'Paling banyak untuk:',
  otherCategories: 'Lainnya',
  latestOf: (shown, total) =>
    `Ini ${shown} transaksi terbaru dari ${total}. Lihat semuanya di aplikasi.`,
  noAccounts:
    'Anda belum punya rekening. Tambahkan di aplikasi untuk memantau saldonya di sini.',
  balanceTitle: '🏦 Saldo saat ini, dari transaksi di aplikasi',
  cardMark: '(kartu)',
  otherAccounts: (count) => `Dan ${count} lagi. Lihat semuanya di aplikasi.`,
  product: {
    notFound:
      'Saya tidak menemukan produk seperti itu di antara pembelian Anda. Catat di bagian tabungan di aplikasi, lengkap dengan faktur dan garansinya.',
    warrantyUntil: (date) => `🛡️ Garansi sampai ${date}`,
    warrantyEnded: (date) => `⚠️ Garansi berakhir pada ${date}`,
    noWarranty: '🛡️ Tidak ada garansi tercatat',
    photos: (count) =>
      `📎 Foto tersimpan: ${count}`,
    others: (count) =>
      `Dan ${count} lainnya. Sebutkan nama produknya agar saya menemukan yang tepat.`,
  },
  receiptNotFound:
    'Saya tidak menemukan foto struk pada transaksi seperti itu. Coba sebutkan nama toko, tanggal, atau jumlahnya.',
  receiptFailed:
    'Fotonya ada, tetapi belum bisa saya buka sekarang. Minta lagi beberapa menit lagi.',
  moreReceipts: (count) =>
    `Ada ${count} transaksi lain yang cocok dan memiliki foto. Sebutkan toko, tanggal, atau jumlahnya agar saya menemukan yang tepat.`,
  accountNotFound: (name) =>
    `Saya tidak menemukan rekening “${name}” di aplikasi. Periksa namanya di Manage.`,

  company: {
    notInCatalog: (name) =>
      `🏪 *${name}* belum ada di katalog perusahaan Anda.`,
    activity: (activity) => `Bidang usaha: ${activity}`,
    askSave:
      'Mau ditambahkan untuk membandingkan harganya dengan toko lain di katalog?',
    offerExpired:
      'Penawaran itu sudah kedaluwarsa. Anda bisa menambahkan perusahaan dengan CNPJ di Manage > Companies di aplikasi.',
    alreadySaved: (name) =>
      `Anda sudah menambahkan ${name}. Untuk melihat atau menghapusnya, buka Manage > Companies di aplikasi.`,
    alreadyAnswered: (name) =>
      `Anda sudah menjawab tentang ${name}. Untuk menambahkannya, buka Manage > Companies di aplikasi.`,
    answerReceived: (name) =>
      `Saya sudah menerima jawaban tentang ${name}. Periksa di Manage > Companies di aplikasi.`,
    saveFailed: (name) =>
      `Saya tidak bisa menambahkan ${name} sekarang. Pengeluarannya tetap tercatat. Balas “tambah perusahaan” untuk mencoba lagi.`,
    saved: (name) =>
      `🏪 ${name} ada di katalog Anda. Lihat di Manage > Companies di aplikasi.`,
    declined: (name) =>
      `Baik, ${name} tidak saya tambahkan. Pengeluarannya tetap tercatat.`,
    answerInText: 'Balas “tambah perusahaan” atau “nanti saja”.',
  },

  buttons: {
    confirmExpense: 'Ya, pengeluaran',
    confirmIncome: 'Ya, pemasukan',
    isIncome: 'Ini pemasukan',
    isExpense: 'Ini pengeluaran',
    importAll: 'Impor semua',
    cancel: 'Batal',
    saveCompany: 'Tambah perusahaan',
    skipCompany: 'Nanti saja',
  },
  replyWithNumber: 'Balas dengan nomor:',

  words: {
    yes: ['ya', 'y', 'iya', 'ok', 'oke', 'setuju', 'konfirmasi'],
    no: ['tidak', 'nggak', 'gak', 'batal', 'batalkan'],
    more: ['lagi'],
    back: ['kembali'],
    noAccount: ['tanpa rekening'],
  },
}
