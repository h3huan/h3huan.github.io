<template>
  <div class="tool-shell" :data-tool="kind">
    <div class="tool-frame">
      <nav class="tool-crumb" :aria-label="t('breadcrumb')">
        <NuxtLink :to="link('home') + '#tools'">← {{ t('allTools') }}</NuxtLink>
        <span aria-hidden="true">/</span>
        <span v-if="group">{{ t(group.title) }}</span>
        <template v-if="$slots.title">
          <span aria-hidden="true">/</span><span aria-current="page">{{ t(`${kind}.title`) }}</span>
        </template>
      </nav>
      <header class="tool-intro">
        <div class="intro-copy">
          <h1><slot name="title">{{ t(`${kind}.title`) }}</slot></h1>
          <p><slot name="summary">{{ t(`${kind}.summary`) }}</slot></p>
        </div>
        <ToolArtwork :kind="kind" />
      </header>
      <slot />
      <div class="tool-resources">
        <details class="tool-guide">
          <summary>{{ t('guide') }}</summary>
          <div class="guide-content">
            <slot v-if="language.code === 'zh' && $slots.guide" name="guide" />
            <article v-else class="tool-desc">
              <h2>{{ t(`${kind}.title`) }}</h2>
              <p>{{ t(`${kind}.guide`) }}</p>
              <p>{{ t(`${kind}.detail`) }}</p>
            </article>
          </div>
        </details>
        <nav class="related-tools" :aria-label="t('related')">
          <p class="related-title">{{ t('related') }}</p>
          <div class="related-links">
            <NuxtLink v-for="other in related[kind]" :key="other" class="related-link" :to="link(other)">{{ t(`${other}.title`) }}</NuxtLink>
          </div>
        </nav>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { toolGroups, type ToolId } from '../i18n/routes'
import { useSiteLanguage } from '../i18n/useSiteLanguage'

const props = defineProps<{ kind: ToolId }>()
const { t, language, link } = useSiteLanguage()
const group = computed(() => toolGroups.find(group => group.tools.some(id => id === props.kind)))
const related: Record<ToolId, ToolId[]> = {
  comma: ['markdown', 'budget', 'currency', 'csvclean'], markdown: ['comma', 'budget', 'currency', 'csvclean'],
  table: ['jsontree', 'markdown', 'comma', 'budget', 'csvclean'], jsontree: ['table', 'csvclean', 'markdown', 'crypto'],
  crypto: ['jsontree', 'table', 'comma'],
  csvclean: ['table', 'markdown', 'comma'],
  budget: ['currency', 'plot', 'comma', 'units'],
  currency: ['budget', 'plot', 'comma', 'units'], units: ['currency', 'plot', 'budget'], plot: ['budget', 'currency', 'comma', 'units'],
  compress: ['ico'], ico: ['compress'],
}
</script>

<style src="../assets/styles/tools.css"></style>
