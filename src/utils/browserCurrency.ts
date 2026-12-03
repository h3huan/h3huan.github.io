// Primary currencies by territory, from Unicode CLDR 49 supplemental currency data.
// Keep the keys in the order used by the converter's currency selectors.
const currencyRegions: Record<string, readonly string[]> = {
  CNY: ['CN'],
  USD: ['AS', 'BQ', 'DG', 'EC', 'FM', 'GU', 'IO', 'MH', 'MP', 'PR', 'PW', 'SV', 'TC', 'TL', 'UM', 'US', 'VG', 'VI'],
  EUR: [
    'AD', 'AT', 'AX', 'BE', 'BG', 'BL', 'CY', 'DE', 'EA', 'EE', 'ES', 'EU', 'FI', 'FR',
    'GF', 'GP', 'GR', 'HR', 'IC', 'IE', 'IT', 'LT', 'LU', 'LV', 'MC', 'ME', 'MF', 'MQ',
    'MT', 'NL', 'PM', 'PT', 'RE', 'SI', 'SK', 'SM', 'TF', 'VA', 'XK', 'YT',
  ],
  GBP: ['GB', 'GG', 'GS', 'IM', 'JE', 'TA'],
  JPY: ['JP'],
  HKD: ['HK'],
  KRW: ['KR'],
  SGD: ['SG'],
  AUD: ['AU', 'CC', 'CX', 'HM', 'KI', 'NF', 'NR', 'TV'],
  CAD: ['CA'],
  CHF: ['CH', 'LI'],
  THB: ['TH'],
  MYR: ['MY'],
  INR: ['IN'],
  MXN: ['MX'],
  BRL: ['BR'],
  NZD: ['CK', 'NU', 'NZ', 'PN', 'TK'],
  SEK: ['SE'],
  NOK: ['BV', 'NO', 'SJ'],
  ZAR: ['LS', 'ZA'],
}

export const currencies = Object.keys(currencyRegions)

export function browserCurrency(languages: readonly string[]): string {
  for (const tag of languages) {
    try {
      const locale = new Intl.Locale(tag)
      const region = locale.region ||
        (locale.language && locale.language !== 'und' && locale.maximize().region)
      if (!region) continue
      return currencies.find(code => currencyRegions[code]?.includes(region)) ?? 'USD'
    } catch {
      // A malformed preference should not hide the next browser language.
    }
  }
  return 'USD'
}
