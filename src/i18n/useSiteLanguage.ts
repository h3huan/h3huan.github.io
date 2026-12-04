import { computed } from 'vue'
import { useRoute } from '#imports'
import { defaultLanguage, pagePath, readPage, type Language, type PageId } from './routes'
import zh from './messages/zh.json'
import en from './messages/en.json'
import ja from './messages/ja.json'
import ko from './messages/ko.json'
import fr from './messages/fr.json'
import ru from './messages/ru.json'
import es from './messages/es.json'

export type MessageKey = keyof typeof zh
const catalogs: Record<Language, Record<MessageKey, string>> = { zh, en, ja, ko, fr, ru, es }

export function useSiteLanguage() {
  const route = useRoute()
  const page = computed(() => readPage(route.path))
  const language = computed(() => page.value.language ?? defaultLanguage)
  const pageId = computed(() => page.value.id ?? 'home')
  function t(key: MessageKey, values: Record<string, string | number> = {}) {
    const message = catalogs[language.value.code][key]
    return message.replace(/\{(\w+)\}/g, (match, name) => String(values[name] ?? match))
  }
  function link(id: PageId) { return pagePath(id, language.value.code) }
  return { language, pageId, t, link }
}
