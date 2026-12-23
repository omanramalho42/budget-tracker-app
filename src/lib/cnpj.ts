import type { Translate } from '@/i18n/types'

// Regras de CNPJ e de ramo de atividade (CNAE). É cálculo puro, sem rede nem
// banco, para poder ser testado.

/** Tira a pontuação e deixa as letras (CNPJ alfanumérico) em maiúsculas. */
export function normalizeCnpj(value: string) {
  return value.replace(/[.\s/-]/g, '').toUpperCase()
}

/** Confere o formato e os dígitos verificadores, também no alfanumérico. */
export function isValidCnpj(cnpj: string) {
  if (!/^[A-Z0-9]{12}\d{2}$/.test(cnpj) || /^(\d)\1{13}$/.test(cnpj))
    return false
  const digit = (base: string) => {
    let weight = 2
    let sum = 0
    for (let index = base.length - 1; index >= 0; index--) {
      // regra da Receita: o valor de cada caractere é o código ASCII menos 48
      sum += (base.charCodeAt(index) - 48) * weight
      weight = weight === 9 ? 2 : weight + 1
    }
    const rest = sum % 11
    return rest < 2 ? 0 : 11 - rest
  }
  const first = digit(cnpj.slice(0, 12))
  return cnpj.endsWith(`${first}${digit(cnpj.slice(0, 12) + first)}`)
}

export function formatCnpj(cnpj: string) {
  return cnpj.replace(/^(.{2})(.{3})(.{3})(.{4})(.{2})$/, '$1.$2.$3/$4-$5')
}

/** Situação da Receita em texto. Null se for desconhecida. */
export function describeStatus(
  status: string | null | undefined,
  t: Translate<'CompanyStatus'>,
) {
  if (!status) return null
  const active = status.toUpperCase() === 'ATIVA'
  return {
    active,
    label: active
      ? t('activeInTheTaxRegistry')
      : t('otherStatus', { value: status.charAt(0).toUpperCase(), value2: status.slice(1).toLowerCase() }),
  }
}

type Niche = {
  name: string
  icon: string
  /** Começo do CNAE. O prefixo mais longo entre todos os ramos vence. */
  cnae: string[]
  /** Começo das palavras que identificam uma categoria do usuário. */
  words: string[]
}

const niches: Niche[] = [
  {
    name: 'Vestuário',
    icon: '👕',
    cnae: ['14', '15', '4641', '4642', '4643', '4781', '4782'],
    words: ['vestuario', 'roupa', 'moda', 'calcado'],
  },
  {
    name: 'Mercado',
    icon: '🛒',
    cnae: ['463', '4691', '4711', '4712', '472'],
    words: [
      'mercado',
      'supermercado',
      'mercearia',
      'feira',
      'aliment',
      'comida',
    ],
  },
  {
    name: 'Restaurantes',
    icon: '🍽️',
    cnae: ['56'],
    words: ['restaurante', 'lanche', 'delivery', 'aliment', 'comida'],
  },
  {
    name: 'Saúde',
    icon: '💊',
    cnae: ['4771', '4773', '4774', '86'],
    words: ['saude', 'farmacia', 'remedio', 'medic'],
  },
  {
    name: 'Beleza',
    icon: '💇',
    cnae: ['4772', '9602'],
    words: ['beleza', 'cosmetico', 'cuidado', 'estetica'],
  },
  {
    name: 'Transporte',
    icon: '🚗',
    cnae: ['45', '4731', '4732', '49', '5223', '7711'],
    words: ['transporte', 'combustivel', 'gasolina', 'carro', 'veiculo'],
  },
  {
    name: 'Casa',
    icon: '🏠',
    cnae: ['474', '4754', '4755', '4759'],
    words: ['casa', 'moradia', 'lar', 'reforma'],
  },
  {
    name: 'Eletrônicos',
    icon: '💻',
    cnae: ['4751', '4752', '4753'],
    words: ['eletronico', 'tecnologia', 'informatica'],
  },
  {
    name: 'Educação',
    icon: '📚',
    cnae: ['85', '4761'],
    words: ['educacao', 'estudo', 'escola', 'livro', 'curso', 'faculdade'],
  },
  {
    name: 'Lazer',
    icon: '🎉',
    cnae: ['4763', '5914', '90', '91', '93'],
    words: ['lazer', 'entretenimento', 'diversao', 'hobb', 'esporte'],
  },
  {
    name: 'Viagem',
    icon: '✈️',
    cnae: ['51', '55', '79'],
    words: ['viage', 'viagem', 'turismo', 'hotel'],
  },
  {
    name: 'Pets',
    icon: '🐾',
    cnae: ['4789004', '75', '9609207', '9609208'],
    words: ['pet', 'cachorro', 'gato', 'veterinari'],
  },
  {
    name: 'Internet e telefone',
    icon: '📱',
    cnae: ['61'],
    words: ['internet', 'telefon', 'celular', 'telecom'],
  },
]

/** Ramo da empresa pelo CNAE principal, ou null se for amplo demais. */
export function nicheForCnae(cnae: string | null) {
  if (!cnae) return null
  let best: { niche: Niche; length: number } | null = null
  for (const niche of niches)
    for (const prefix of niche.cnae)
      if (cnae.startsWith(prefix) && prefix.length > (best?.length ?? 0))
        best = { niche, length: prefix.length }
  return best?.niche ?? null
}

const wordsOf = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)

export type SuggestedCategory = { name: string; icon: string; isNew: boolean }

/**
 * Categoria para o ramo: uma que o usuário já tenha, ou uma nova com o nome do
 * ramo, que só é criada se ele confirmar o gasto.
 */
export function suggestCategory(
  cnae: string | null,
  categories: { name: string; icon: string }[],
): SuggestedCategory | null {
  const niche = nicheForCnae(cnae)
  if (!niche) return null
  for (const word of niche.words) {
    const found = categories.find((category) =>
      wordsOf(category.name).some((part) =>
        // palavras curtas ("lar", "pet") precisam bater inteiras
        word.length <= 4
          ? part === word || part === `${word}s`
          : part.startsWith(word),
      ),
    )
    if (found) return { name: found.name, icon: found.icon, isNew: false }
  }
  return { name: niche.name, icon: niche.icon, isNew: true }
}
