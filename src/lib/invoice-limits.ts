// Limites da importação de fatura, compartilhados entre o navegador e o
// servidor para que nada seja cortado sem aviso.

// imagens por envio (fotos + páginas escaneadas de PDFs)
export const MAX_INVOICE_IMAGES = 20
// texto extraído dos PDFs no navegador
export const MAX_INVOICE_TEXT_CHARS = 120_000
