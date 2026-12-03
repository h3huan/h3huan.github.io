<template>
  <ToolWorkspace kind="crypto">
    <section class="workbench crypto-bench" :aria-label="t('crypto.title')">
      <div class="tabs crypto-tabs" role="group" :aria-label="t('crypto.title')">
        <button v-for="item in modes" :id="'crypto-mode-' + item.id" :key="item.id" type="button"
          class="tab" :class="{ 'tab--active': mode === item.id }" :aria-pressed="mode === item.id"
          @click="mode = item.id">{{ item.id === 'hash' ? t('crypto.digest') : item.name }}</button>
      </div>

      <div class="crypto-controls">
        <label v-if="mode === 'base64'" for="crypto-base64-variant">
          {{ t('crypto.variant') }}
          <select id="crypto-base64-variant" v-model="variant">
            <option value="standard">Base64</option>
            <option value="url">Base64URL</option>
          </select>
        </label>
        <label v-if="mode === 'base64' || mode === 'aes'" for="crypto-direction">
          {{ t('direction') }}
          <select id="crypto-direction" v-model="directions[mode]">
            <option value="forward">{{ t(mode === 'base64' ? 'crypto.encode' : 'crypto.encrypt') }}</option>
            <option value="reverse">{{ t(mode === 'base64' ? 'crypto.decode' : 'crypto.decrypt') }}</option>
          </select>
        </label>
        <label v-if="mode === 'hash'" for="crypto-digest">
          {{ t('crypto.algorithm') }}
          <select id="crypto-digest" v-model="algorithm">
            <option v-for="item in algorithms" :key="item" :value="item">{{ item }}</option>
          </select>
        </label>
        <label v-if="mode === 'aes'" for="crypto-password">
          {{ t('crypto.password') }}
          <input id="crypto-password" v-model="password" type="password" autocomplete="off"
            autocapitalize="off" spellcheck="false">
        </label>
        <label v-if="mode === 'js'" for="crypto-mangle" class="crypto-check">
          <input id="crypto-mangle" v-model="shortenLocals" type="checkbox">
          {{ t('crypto.mangle') }}
        </label>
      </div>
      <p id="crypto-help" class="hint crypto-help">{{ t(helpKeys[mode]) }}</p>

      <div class="editor-pair">
        <div class="edit-pane">
          <div class="pane-top"><label for="crypto-source">{{ t('input') }}</label></div>
          <textarea id="crypto-source" v-model="drafts[mode]" class="textarea" spellcheck="false"
            autocomplete="off" autocapitalize="off" aria-describedby="crypto-help" :placeholder="sample"></textarea>
          <button id="crypto-run" ref="runButton" type="button" class="primary-btn crypto-run" :disabled="busy" @click="run">
            {{ t(busy ? 'crypto.busy' : actionKey) }}
          </button>
          <p v-if="error" id="crypto-error" class="msg--error" role="alert">{{ error }}</p>
        </div>
        <div class="edit-pane" :aria-busy="busy">
          <div class="pane-top">
            <label for="crypto-result">{{ t('output') }}</label>
            <div class="pane-actions">
              <button v-if="result !== null && (mode === 'base64' || mode === 'aes')" id="crypto-reverse"
                type="button" class="soft-btn" @click="reverseResult">{{ t('crypto.reverseResult') }}</button>
              <button id="crypto-copy" type="button" class="copy-btn" :class="{ 'is-copied': copied }"
                :disabled="!result" @click="copyResult">{{ t(copied ? 'copied' : 'copy') }}</button>
            </div>
          </div>
          <textarea id="crypto-result" ref="outputBox" class="textarea textarea--output" :value="result ?? ''"
            :placeholder="result === null ? t('resultHint') : ''" readonly spellcheck="false"></textarea>
          <p v-if="result === ''" id="crypto-empty" class="hint" role="status">{{ t('crypto.emptyOutput') }}</p>
          <p v-if="copyFailed" class="hint" role="status">{{ t('crypto.copyError') }}</p>
        </div>
      </div>
    </section>
  </ToolWorkspace>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useSiteLanguage, type MessageKey } from '../i18n/useSiteLanguage'
import {
  CryptoToolkitError, decodeBase64, decryptText, encodeBase64, encryptText, hashText,
  type Base64Variant, type HashAlgorithm,
} from '../utils/cryptoToolkit'
import { JsTransformError, transformJs } from '../utils/jsTransform'

const { t } = useSiteLanguage()
const modes = [
  { id: 'base64', name: 'Base64' }, { id: 'hash', name: '' },
  { id: 'aes', name: 'AES' }, { id: 'js', name: 'JavaScript' },
] as const
type Mode = typeof modes[number]['id']
const mode = ref<Mode>('base64')
const drafts = reactive<Record<Mode, string>>({ base64: '', hash: '', aes: '', js: '' })
const directions = reactive<Record<'base64' | 'aes', 'forward' | 'reverse'>>({ base64: 'forward', aes: 'forward' })
const variant = ref<Base64Variant>('standard')
const algorithms: HashAlgorithm[] = ['MD5', 'SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']
const algorithm = ref<HashAlgorithm>('SHA-256')
const password = ref('')
const shortenLocals = ref(true)
const helpKeys = {
  base64: 'crypto.base64Help', hash: 'crypto.hashHelp', aes: 'crypto.aesHelp', js: 'crypto.jsHelp',
} as const
const actionKey = computed<MessageKey>(() => {
  switch (mode.value) {
    case 'base64': return directions.base64 === 'forward' ? 'crypto.encode' : 'crypto.decode'
    case 'aes': return directions.aes === 'forward' ? 'crypto.encrypt' : 'crypto.decrypt'
    case 'hash': return 'crypto.calculate'
    case 'js': return 'crypto.minify'
  }
})
const sample = computed(() => {
  if (mode.value === 'js') return 'function square(sideLength) {\n  return sideLength * sideLength;\n}'
  if (mode.value === 'aes' && directions.aes === 'reverse') return ''
  if (mode.value === 'base64' && directions.base64 === 'reverse') return variant.value === 'url' ? '8J-YgA' : '8J+YgA=='
  return mode.value === 'base64' ? '😀' : 'Petitool'
})

const result = ref<string | null>(null)
const error = ref('')
const busy = ref(false)
const copied = ref(false)
const copyFailed = ref(false)
const outputBox = ref<HTMLTextAreaElement | null>(null)
const runButton = ref<HTMLButtonElement | null>(null)
let revision = 0
function resetOutput() {
  revision++
  busy.value = false
  result.value = null
  error.value = ''
  copied.value = false
  copyFailed.value = false
}
watch([mode, () => drafts[mode.value], () => directions.base64, () => directions.aes,
  variant, algorithm, password, shortenLocals], resetOutput, { flush: 'sync' })
onBeforeUnmount(resetOutput)

const cryptoErrors = {
  invalidBase64: 'crypto.invalidBase64', invalidUtf8: 'crypto.invalidUtf8',
  invalidEnvelope: 'crypto.invalidEnvelope', decryptFailed: 'crypto.decryptFailed',
  passwordRequired: 'crypto.passwordRequired', unavailable: 'crypto.unavailable', tooLarge: 'crypto.sizeError',
} as const
function explainError(cause: unknown): string {
  if (cause instanceof CryptoToolkitError) return t(cryptoErrors[cause.code])
  if (cause instanceof JsTransformError) {
    if (cause.code === 'limit') return t('crypto.sizeError')
    if (cause.code === 'unavailable') return t('crypto.unavailable')
    const position = cause.line && cause.column ? ` (${cause.line}:${cause.column})` : ''
    return t('crypto.syntaxError') + position
  }
  return t('crypto.failure')
}

async function processText() {
  const source = drafts[mode.value]
  switch (mode.value) {
    case 'base64': return directions.base64 === 'forward'
      ? encodeBase64(source, variant.value) : decodeBase64(source, variant.value)
    case 'hash': return hashText(source, algorithm.value)
    case 'aes': return directions.aes === 'forward'
      ? encryptText(source, password.value) : decryptText(source, password.value)
    case 'js': return transformJs(source, shortenLocals.value)
  }
}
async function run() {
  resetOutput()
  const current = revision
  busy.value = true
  try {
    const output = await processText()
    if (current === revision) result.value = output
  } catch (cause) {
    if (current === revision) error.value = explainError(cause)
  } finally {
    if (current === revision) busy.value = false
  }
}
function reverseResult() {
  const currentMode = mode.value
  if (result.value === null || (currentMode !== 'base64' && currentMode !== 'aes')) return
  drafts[currentMode] = result.value
  directions[currentMode] = directions[currentMode] === 'forward' ? 'reverse' : 'forward'
  runButton.value?.focus()
}
async function copyResult() {
  if (!result.value) return
  const current = revision
  try {
    await navigator.clipboard.writeText(result.value)
    if (current === revision) {
      copied.value = true
      copyFailed.value = false
    }
  } catch {
    if (current !== revision) return
    copied.value = false
    copyFailed.value = true
    outputBox.value?.focus()
    outputBox.value?.select()
  }
}
</script>

<style scoped>
.crypto-bench .crypto-tabs { margin-bottom: 16px; }
.crypto-controls { display: flex; flex-wrap: wrap; gap: 12px 20px; align-items: end; }
.crypto-controls label { display: grid; gap: 5px; min-width: 0; max-width: 100%; font-size: 13px; font-weight: 600; }
.crypto-controls .crypto-check { display: inline-flex; align-items: center; gap: 8px; min-height: 34px; }
.crypto-check input { width: 16px; height: 16px; accent-color: var(--ink); }
.crypto-controls input[type=password] {
  width: 16em; max-width: 100%; min-height: 34px; padding: 4px 8px;
  border: 1px solid var(--rule); border-radius: 5px; font: inherit; background: #fff;
}
.crypto-bench .crypto-help { margin: 10px 0 17px; line-height: 1.55; }
.crypto-run { margin-top: 10px; }
@media (max-width: 520px) {
  .crypto-bench .crypto-tabs { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .crypto-controls :is(select, input[type=password]) { font-size: 16px; }
}
</style>
