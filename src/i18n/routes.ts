export const defaultLanguage = { code: 'en', tag: 'en', name: 'English', og: 'en_US' } as const

export const languages = [
  { code: 'zh', tag: 'zh-Hans', name: '中文', og: 'zh_CN' },
  defaultLanguage,
  { code: 'ja', tag: 'ja', name: '日本語', og: 'ja_JP' },
  { code: 'ko', tag: 'ko', name: '한국어', og: 'ko_KR' },
  { code: 'fr', tag: 'fr', name: 'Français', og: 'fr_FR' },
  { code: 'ru', tag: 'ru', name: 'Русский', og: 'ru_RU' },
  { code: 'es', tag: 'es', name: 'Español', og: 'es_ES' },
] as const

export type Language = typeof languages[number]['code']
export const biPath = (language: Language) => `/${language}/bi/`
export const biAlternates = [
  ...languages.map(language => ({ hreflang: language.tag, href: biPath(language.code) })),
  { hreflang: 'x-default', href: '/bi/' },
]
export const pagePaths = {
  home: '/', comma: '/comma-separator/', markdown: '/md-excel/', table: '/list-table/', csvclean: '/csv-cleaner/', jsontree: '/json-tree/',
  crypto: '/crypto-tools/', budget: '/calculator/', currency: '/currency/', units: '/unit-converter/', plot: '/function-plot/',
  compress: '/image-compressor/', ico: '/ico-generator/', snake: '/snake/',
} as const
export type PageId = keyof typeof pagePaths
export type DirectoryId = Exclude<PageId, 'home'>
export type ToolId = Exclude<DirectoryId, 'snake'>
export const toolGroups = [
  { title: 'textGroup', tools: ['comma', 'markdown', 'table', 'csvclean', 'jsontree', 'crypto'] },
  { title: 'calcGroup', tools: ['budget', 'currency', 'units', 'plot'] },
  { title: 'imageGroup', tools: ['compress', 'ico'] },
] as const satisfies ReadonlyArray<{ title: string; tools: readonly ToolId[] }>
export const pageIds = Object.keys(pagePaths) as PageId[]

export function recognizeLanguage(tag: string | null | undefined): Language | undefined {
  const base = tag?.toLowerCase().split(/[-_]/)[0]
  return languages.find(language => language.code === base)?.code
}

export function readPage(path: string) {
  const parts = path.split('/').filter(Boolean)
  const language = languages.find(language => language.code === parts[0])
  const rest = language ? parts.slice(1) : parts
  const base = rest.length ? '/' + rest.join('/') + '/' : '/'
  const id = pageIds.find(page => pagePaths[page] === base)
  return { id, language }
}

export function pagePath(id: PageId, language: Language) {
  return '/' + language + pagePaths[id]
}

export function alternates(id: PageId) {
  return [
    ...languages.map(language => ({ hreflang: language.tag, href: pagePath(id, language.code) })),
    { hreflang: 'x-default', href: pagePaths[id] },
  ]
}

export const preferenceKey = 'petitool-language'
