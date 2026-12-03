<template>
  <div class="tool-shell" :data-tool="kind">
    <div class="tool-frame">
      <nav class="tool-crumb" :aria-label="t('breadcrumb')">
        <NuxtLink :to="link('home') + '#tools'">← {{ t('allTools') }}</NuxtLink>
        <span aria-hidden="true">/</span>
        <span>{{ t(['comma', 'markdown', 'table'].includes(kind) ? 'textGroup' : 'calcGroup') }}</span>
        <template v-if="$slots.title">
          <span aria-hidden="true">/</span><span aria-current="page">{{ t(`${kind}.title`) }}</span>
        </template>
      </nav>
      <header class="tool-intro">
        <div class="intro-copy">
          <h1><slot name="title">{{ t(`${kind}.title`) }}</slot></h1>
          <p><slot name="summary">{{ t(`${kind}.summary`) }}</slot></p>
        </div>
        <div class="tool-print" aria-hidden="true">
          <div v-if="kind === 'plot'" class="orbit-print"><i></i><i></i><i></i><i></i></div>
          <div v-else-if="kind === 'comma'" class="comma-print">,,</div>
          <div v-else-if="kind === 'budget'" class="bars-print"><i></i><i></i><i></i><i></i></div>
          <div v-else-if="kind === 'currency'" class="coins-print"><i>¥</i><i>$</i></div>
          <div v-else class="table-print">
            <b>{{ kind === "markdown" ? "#" : "[ ]" }}</b
            ><i></i>
          </div>
        </div>
      </header>
      <slot />
      <div class="tool-resources">
        <details class="tool-guide">
          <summary>{{ t('guide') }}</summary>
          <div class="guide-content">
            <slot v-if="language.code === 'zh'" name="guide" />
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
import type { ToolId } from '../i18n/routes'
import { useSiteLanguage } from '../i18n/useSiteLanguage'

defineProps<{ kind: ToolId }>()
const { t, language, link } = useSiteLanguage()
const related: Record<ToolId, ToolId[]> = {
  comma: ['markdown', 'budget', 'currency'], markdown: ['comma', 'budget', 'currency'],
  table: ['markdown', 'comma', 'budget'], budget: ['currency', 'plot', 'comma'],
  currency: ['budget', 'plot', 'comma'], plot: ['budget', 'currency', 'comma'],
}
</script>

<style src="../assets/styles/tools.css"></style>
