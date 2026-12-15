'use strict'
const biLocale = document.documentElement.lang || 'en'
const biLanguage = document.documentElement.dataset.biLanguage || 'en'
const biLanguages = {
  en: 'English',
  zh: '简体中文',
  ja: '日本語',
  ko: '한국어',
  fr: 'Français',
  ru: 'Русский',
  es: 'Español',
}
const biCatalog = globalThis.petitBITranslations || {}
const biAssetRoot = new URL('/zh/bi/', location.origin)
const biMonth = new Intl.DateTimeFormat(biLocale, {
  year: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})
const weekday = new Intl.DateTimeFormat(biLocale, {
  weekday: 'short',
  timeZone: 'UTC',
})
const biWeekdays = Array.from({ length: 7 }, (_, i) =>
  weekday.format(Date.UTC(2024, 0, i + 1)),
)

function biText(key, ...values) {
  const message = Object.hasOwn(biCatalog, key) ? biCatalog[key] : key
  return message.replace(/\{(\d+)\}/g, (placeholder, index) =>
    String(values[index] ?? placeholder),
  )
}

function biCategory(value) {
  return value === '(空)' && biLanguage !== 'zh' ? biText('空白') : value
}

function biLanguageSelector() {
  const codes = [
    ...new Set([biLanguage, 'en', 'zh', ...Object.keys(biLanguages)]),
  ]
  return `<select id="bi-language" aria-label="${esc(biText('语言'))}" title="${esc(biText('语言'))}">
  ${codes.map((code) => `<option value="${code}" ${code === biLanguage ? 'selected' : ''}>${esc(biLanguages[code])}</option>`).join('')}
  </select>`
}

document.addEventListener('change', (event) => {
  if (event.target.id !== 'bi-language') return
  const code = event.target.value
  if (!Object.hasOwn(biLanguages, code)) return
  try {
    localStorage.setItem('petitool-language', code)
  } catch {}
  location.assign(`/${code}/bi/${location.search}${location.hash}`)
})
