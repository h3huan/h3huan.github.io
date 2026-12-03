<template>
  <div ref="display" class="snake-display" :data-display-mode="mode"
    :role="mode === 'viewport' ? 'dialog' : undefined"
    :aria-modal="mode === 'viewport' ? true : undefined" :aria-label="mode === 'viewport' ? t('snake.title') : undefined">
    <button id="snake-fullscreen" ref="button" type="button" class="display-button"
      :aria-pressed="mode !== 'page'" aria-controls="snake-game" @pointerdown="rememberFocus" @click="toggle">
      <span class="corners" aria-hidden="true"><i v-for="i in 4" :key="i"></i></span>
      {{ t(mode === 'page' ? 'snake.fullscreen' : 'snake.exitFullscreen') }}
    </button>
    <slot />
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useSiteLanguage } from '../i18n/useSiteLanguage'

const { t } = useSiteLanguage()
const display = ref<HTMLElement | null>(null)
const button = ref<HTMLButtonElement | null>(null)
const mode = ref<'page' | 'native' | 'viewport'>('page')
let switching = false
let alive = false
let previousFocus: HTMLElement | null = null
let returnTarget: HTMLElement | null = null
let scrollX = 0, scrollY = 0
let originalOverflow = ''
const inactive: HTMLElement[] = []

function rememberFocus() {
  previousFocus = document.activeElement instanceof HTMLElement && document.activeElement !== document.body
    ? document.activeElement : null
}

function unlockPage() {
  document.documentElement.style.overflow = originalOverflow
  for (const sibling of inactive) sibling.inert = false
  inactive.length = 0
}

function setMode(next: typeof mode.value) {
  if (mode.value === next || !alive) return
  if (mode.value === 'viewport') unlockPage()
  mode.value = next
  if (next === 'viewport') {
    originalOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    // A fixed overlay alone leaves the background links in keyboard and screen-reader navigation.
    for (let branch = display.value; branch?.parentElement && branch !== document.body; branch = branch.parentElement) {
      for (const sibling of branch.parentElement.children) {
        if (sibling !== branch && sibling instanceof HTMLElement && !sibling.inert) {
          sibling.inert = true
          inactive.push(sibling)
        }
      }
    }
  }
  nextTick(() => {
    if (!alive || mode.value !== next) return
    if (next === 'page') {
      const target = returnTarget?.isConnected ? returnTarget : button.value
      target?.focus({ preventScroll: true })
      window.scrollTo({ left: scrollX, top: scrollY, behavior: 'instant' })
    } else {
      display.value?.querySelector<HTMLElement>('#snake-board')?.focus({ preventScroll: true })
    }
  })
}

function fullscreenChanged() {
  if (display.value && document.fullscreenElement === display.value) setMode('native')
  else if (mode.value === 'native') setMode('page')
}

async function close() {
  if (mode.value === 'viewport') setMode('page')
  if (mode.value === 'native' && document.fullscreenElement === display.value) {
    try { await document.exitFullscreen() }
    catch { /* A system exit can finish before our keyboard or button handler. */ }
    fullscreenChanged()
  }
}

async function toggle(event: MouseEvent) {
  const element = display.value
  if (switching || !element) return
  switching = true
  try {
    if (mode.value !== 'page') { await close(); return }
    scrollX = window.scrollX
    scrollY = window.scrollY
    returnTarget = event.detail && previousFocus ? previousFocus : button.value
    if (element.requestFullscreen && document.fullscreenEnabled) {
      try {
        await element.requestFullscreen()
        fullscreenChanged()
        return
      } catch { /* Embedded pages and some mobile browsers only allow an in-page view. */ }
    }
    setMode('viewport')
  } finally { switching = false }
}

function escape(event: KeyboardEvent) {
  if (event.key !== 'Escape' || mode.value === 'page' || event.defaultPrevented) return
  event.preventDefault()
  void close()
}

onMounted(() => {
  alive = true
  document.addEventListener('fullscreenchange', fullscreenChanged)
  document.addEventListener('keydown', escape)
})
onBeforeUnmount(() => {
  alive = false
  document.removeEventListener('fullscreenchange', fullscreenChanged)
  document.removeEventListener('keydown', escape)
  if (mode.value === 'viewport') unlockPage()
  // Removing the fullscreen element also exits the browser's native fullscreen mode.
})
</script>

<style scoped>
.display-button {
  justify-self: end; display: inline-flex; align-items: center; justify-content: center; gap: 7px;
  min-height: 36px; margin-bottom: 8px; padding: 4px 10px; border: 1px solid #979d8f;
  border-radius: 6px; background: #f5f7ef; color: #354035; font: 600 13px/1.25 system-ui,sans-serif;
}
.display-button:hover { background: #e3e8d8; }
.corners { position: relative; flex: none; width: 16px; height: 16px; }
.corners i { position: absolute; width: 6px; height: 6px; border: solid currentColor; }
.corners i:nth-child(1) { inset: 0 auto auto 0; border-width: 2px 0 0 2px; }
.corners i:nth-child(2) { inset: 0 0 auto auto; border-width: 2px 2px 0 0; }
.corners i:nth-child(3) { inset: auto auto 0 0; border-width: 0 0 2px 2px; }
.corners i:nth-child(4) { inset: auto 0 0 auto; border-width: 0 2px 2px 0; }
.snake-display[data-display-mode='viewport'] {
  position: fixed; inset: 0; z-index: 1000;
  width: 100%; height: 100%; height: 100dvh;
}
.snake-display:not([data-display-mode='page']) {
  grid-template: auto 1fr auto / minmax(0,1fr); align-items: center; gap: 4px;
  border: 0; border-radius: 0; overflow: auto; overscroll-behavior: contain;
  padding: max(6px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right))
    max(8px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
}
.snake-display:not([data-display-mode='page']) .display-button { min-height: 40px; margin: 0; }
.snake-display:not([data-display-mode='page']) :deep(.handset) {
  width: min(100%, max(274px, calc(150vh - 510px)), 1500px);
  width: min(100%, max(274px, calc(150dvh - 510px)), 1500px);
}
.snake-display:not([data-display-mode='page']) :deep(#snake-keys) { margin: 0; max-width: 100%; }
@media (orientation: landscape) and (max-height: 530px) {
  .snake-display:not([data-display-mode='page']) {
    grid-template: auto 1fr / minmax(0, 1fr) auto;
    padding-block: max(3px, env(safe-area-inset-top)) max(4px, env(safe-area-inset-bottom));
  }
  .snake-display:not([data-display-mode='page']) .display-button { grid-area: 1 / 2; }
  .snake-display:not([data-display-mode='page']) :deep(#snake-keys) {
    grid-area: 1 / 1; text-align: left; font-size: 12px; line-height: 1.2;
  }
  .snake-display:not([data-display-mode='page']) :deep(.handset) {
    grid-area: 2 / 1 / 3 / 3; display: grid; grid-template-columns: minmax(0, 1fr) minmax(138px, 32%); align-items: center; gap: 10px;
    width: min(100%, calc(150vh - 8px)); width: min(100%, calc(150dvh - 8px));
    padding: 5px 10px; border-radius: 20px;
  }
  .snake-display:not([data-display-mode='page']) :deep(.earpiece) { display: none; }
  .snake-display:not([data-display-mode='page']) :deep(.key-panel) {
    flex-direction: column; gap: 4px; margin: 0;
  }
  .snake-display:not([data-display-mode='page']) :deep(.action-keys) { width: 100%; }
}
</style>
