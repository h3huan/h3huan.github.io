<template>
  <details ref="menu" class="language-menu" @focusout="leave" @keydown.esc="close">
    <summary :aria-label="t('language')">{{ language.name }} <span aria-hidden="true">▾</span></summary>
    <nav :aria-label="t('language')">
      <a v-for="option in menuLanguages" :key="option.code" :href="pagePath(pageId, option.code)"
         :lang="option.tag" :hreflang="option.tag" :aria-current="option.code === language.code ? 'true' : undefined"
         @click="choose($event, option.code)">{{ option.name }}</a>
    </nav>
  </details>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { languages, pagePath, preferenceKey, type Language } from '../i18n/routes'
import { useSiteLanguage } from '../i18n/useSiteLanguage'

const { language, pageId, t } = useSiteLanguage()
const menuLanguages = computed(() => {
  const priority = new Map<Language, number>([['en', 1], ['zh', 2]])
  priority.set(language.value.code, 0)
  return [...languages].sort((a, b) => (priority.get(a.code) ?? 3) - (priority.get(b.code) ?? 3))
})
const menu = ref<HTMLDetailsElement | null>(null)
function close() { if (menu.value) menu.value.open = false }
function leave(event: FocusEvent) {
  if (!menu.value?.contains(event.relatedTarget as Node | null)) close()
}
function choose(event: MouseEvent, code: Language) {
  if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  try { localStorage.setItem(preferenceKey, code) } catch { /* Use the explicit URL in private browsing. */ }
  close()
  const path = pagePath(pageId.value, code)
  if (window.location.pathname !== path) window.location.assign(path + window.location.search + window.location.hash)
}
</script>

<style scoped>
.language-menu { position: relative; font-size: 14px; }
summary { cursor: pointer; list-style: none; white-space: nowrap; padding: 5px 8px; border: 1px solid #ccc; border-radius: 6px; }
summary::-webkit-details-marker { display: none; }
nav { position: absolute; z-index: 2; right: 0; top: calc(100% + 4px); min-width: 128px; padding: 4px; border: 1px solid #ccc; border-radius: 8px; background: white; color: #222; box-shadow: 0 4px 16px #0002; }
a { display: block; padding: 6px 10px; border-radius: 4px; }
a:hover, a:focus-visible, a[aria-current] { background: #ecece8; }
</style>
