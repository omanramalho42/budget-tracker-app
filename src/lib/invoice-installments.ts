type InstallmentInput = {
  installmentCurrent?: unknown
  installmentTotal?: unknown
  installmentLabel?: unknown
}

function validPair(current: unknown, total: unknown) {
  const number = (value: unknown) =>
    typeof value === 'number' ||
    (typeof value === 'string' && /^\d+$/.test(value))
      ? Number(value)
      : NaN
  const installmentCurrent = number(current)
  const installmentTotal = number(total)
  if (
    Number.isSafeInteger(installmentCurrent) &&
    Number.isSafeInteger(installmentTotal) &&
    installmentCurrent >= 1 &&
    installmentTotal > 1 &&
    installmentCurrent <= installmentTotal
  ) {
    return { installmentCurrent, installmentTotal }
  }
}

export function readInstallment(raw: InstallmentInput, description: string) {
  // Só aceite frações sem prefixo na coluna de parcela, pois podem ser datas.
  const label =
    typeof raw.installmentLabel === 'string' ? raw.installmentLabel.trim() : ''
  const marker =
    /\b(?:parc(?:ela)?\.?|pcl)\s*[:#-]?\s*(\d{1,3})\s*(?:\/|de|-)\s*(\d{1,3})\b(?!\s*[/-]\d)/i
  const inDescription = description.match(marker)
  const match =
    label.match(marker) ??
    label.match(/^(\d{1,3})\s*(?:\/|de|-)\s*(\d{1,3})$/i) ??
    inDescription
  const pair =
    validPair(match?.[1], match?.[2]) ??
    validPair(raw.installmentCurrent, raw.installmentTotal)
  if (!pair) {
    return { description, installmentCurrent: null, installmentTotal: null }
  }
  const clean =
    inDescription &&
    Number(inDescription[1]) === pair.installmentCurrent &&
    Number(inDescription[2]) === pair.installmentTotal
      ? description.replace(marker, '').trim()
      : description
  return { ...pair, description: clean || description }
}
