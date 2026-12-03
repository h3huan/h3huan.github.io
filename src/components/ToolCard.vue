<template>
  <NuxtLink :to="link(kind)" class="tool-card">
    <ToolArtwork :kind="kind" class="card-print" />
    <div class="card-copy">
      <h3>{{ t(`${kind}.title`) }}</h3>
      <p>{{ t(`${kind}.card`) }}</p>
    </div>
    <span class="card-arrow" aria-hidden="true">↗</span>
  </NuxtLink>
</template>

<script setup lang="ts">
import type { DirectoryId } from '../i18n/routes'
import { useSiteLanguage } from '../i18n/useSiteLanguage'

defineProps<{ kind: DirectoryId }>()
const { t, link } = useSiteLanguage()
</script>

<style scoped>
.tool-card {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 13px;
  min-height: 105px;
  padding: 14px;
  border: 1px solid #d9d9d3;
  border-radius: 10px;
  background: white;
  color: #1b1b1b;
  transition: border-color .15s, box-shadow .15s;
}
.card-print { width: 72px; height: 69px; --print-scale: .42; }
.card-copy h3 { font-size: 17px; font-weight: 650; letter-spacing: -.025em; line-height: 1.25; overflow-wrap: anywhere; }
.card-copy p { margin-top: 5px; color: #575751; font-size: 13px; line-height: 1.5; }
.card-arrow { align-self: start; color: #474740; font-size: 17px; line-height: 1; }
.tool-card:hover { border-color: #272722; box-shadow: 0 2px 0 #272722; }
.tool-card:focus-visible { outline: 2px solid #272722; outline-offset: 3px; }
@media (min-width: 681px) and (max-width: 950px) {
  .tool-card { grid-template-columns: minmax(0, 1fr) auto; align-content: start; gap: 12px; }
  .card-print { grid-column: 1; grid-row: 1; width: 68px; height: 48px; --print-scale: .37; }
  .card-copy { grid-column: 1 / -1; grid-row: 2; }
  .card-arrow { grid-column: 2; grid-row: 1; }
}
@media (max-width: 680px) {
  .tool-card { min-height: 82px; padding: 11px; }
  .card-print { width: 62px; height: 56px; --print-scale: .36; }
}
@media (prefers-reduced-motion: reduce) {
  .tool-card { transition: none; }
}
</style>
