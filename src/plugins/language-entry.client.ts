import { defaultLanguage, pagePath, preferenceKey, readPage, recognizeLanguage, type Language } from '../i18n/routes'

export default defineNuxtPlugin(() => {
  const { pathname, search, hash } = window.location
  const page = readPage(pathname)
  if (!page.id || page.language) return

  let preferred: Language | undefined
  try {
    preferred = recognizeLanguage(localStorage.getItem(preferenceKey))
  } catch { /* Browser storage can be disabled. */ }

  const browserLanguages = navigator.languages?.length ? navigator.languages : [navigator.language]
  const language = preferred || browserLanguages.map(recognizeLanguage).find(Boolean) || defaultLanguage.code
  window.location.replace(pagePath(page.id, language) + search + hash)
})
