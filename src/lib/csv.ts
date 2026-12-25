/** Uma planilha não pode ler o texto de um visitante como fórmula. */
function cell(value: string | number) {
  const text = String(value)
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return `"${safe.replace(/"/g, '""')}"`
}

/** Com a marca de UTF-8, o Excel mostra os acentos. */
export const toCsv = (rows: (string | number)[][]) =>
  '\uFEFF' + rows.map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
