<template>
  <ToolWorkspace kind="table">
    <section class="workbench data-converter" :aria-label="t('table.title')">
      <div class="editor-pair switch-grid">
        <div class="edit-pane">
          <div class="pane-top">
            <label :for="sourceId">{{ t('input') }}</label>
            <div class="pane-actions">
              <button id="data-example" type="button" class="soft-btn" @click="useExample">{{ t('csvclean.sample') }}</button>
              <select id="data-from" v-model="inputFormat" :aria-label="t('table.inputFormat')">
                <option v-for="item in formats" :key="item" :value="item">{{ names[item] }}</option>
                <option value="url">URL</option>
              </select>
            </div>
          </div>
          <template v-if="inputFormat === 'url'">
            <form class="url-form" @submit.prevent="fetchUrl">
              <input id="data-url" v-model="url" type="text" inputmode="url" spellcheck="false"
                autocomplete="off" aria-label="URL" placeholder="https://example.org/data.json">
              <button id="data-fetch" type="submit" class="primary-btn" :disabled="!url.trim() || loading">
                {{ t(loading ? 'table.fetching' : 'table.fetch') }}
              </button>
            </form>
            <label class="source-format" for="data-url-format">
              {{ t('table.urlFormat') }}
              <select id="data-url-format" v-model="urlFormat">
                <option value="auto">{{ t('csvclean.auto') }}{{ remote?.detected ? ' · ' + names[remote.detected] : '' }}</option>
                <option v-for="item in formats" :key="item" :value="item">{{ names[item] }}</option>
              </select>
            </label>
            <textarea :id="sourceId" class="textarea downloaded" :value="remote?.text ?? ''" readonly
              spellcheck="false" :aria-label="t('input')" :aria-busy="loading"></textarea>
          </template>
          <textarea v-else :id="sourceId" v-model="manualText" class="textarea" spellcheck="false"
            :placeholder="sampleText"></textarea>
        </div>

        <button id="data-swap" type="button" class="switch-btn" :disabled="!canSwap"
          :aria-label="t('swapText')" :title="t('swapText')" @click="swap">
          <span class="swap-icon" aria-hidden="true">⇄</span>
        </button>

        <div class="edit-pane">
          <div class="pane-top">
            <label :for="resultId">{{ t('output') }}</label>
            <div class="pane-actions">
              <select id="data-to" v-model="outputFormat" :aria-label="t('format')">
                <option v-for="item in formats" :key="item" :value="item">{{ names[item] }}</option>
              </select>
              <button id="data-copy" type="button" class="copy-btn" :disabled="!result.output"
                :class="{ 'is-copied': copied }" @click="copyOutput">{{ t(copied ? 'copied' : 'copy') }}</button>
            </div>
          </div>
          <textarea ref="outputBox" :id="resultId" class="textarea textarea--output" readonly spellcheck="false"
            :value="result.output" :placeholder="t('resultHint')"></textarea>
          <label v-if="tableToStructure" for="data-shape" class="source-format shape-setting">
            {{ t('table.shape') }}
            <select id="data-shape" v-model="shape">
              <option value="rows">{{ t('table.rows') }}</option>
              <option value="records">{{ t('table.records') }}</option>
            </select>
          </label>
          <p v-if="copyFailed" class="hint" role="status">{{ t('table.copyError') }}</p>
        </div>
      </div>
      <p v-if="errorMessage" id="data-error" class="msg--error" role="alert">{{ errorMessage }}</p>

      <section v-if="result.preview.length" class="table-preview" aria-labelledby="data-preview-title">
        <h2 id="data-preview-title">{{ t('tablePreview') }}</h2>
        <p v-if="result.previewClipped" class="hint">{{ t('table.previewLimit') }}</p>
        <div class="preview-scroll" tabindex="0" role="region" :aria-label="t('tablePreview')">
          <table aria-labelledby="data-preview-title">
            <thead><tr>
              <th v-for="(cell, i) in result.preview[0]" :key="i" scope="col">{{ cell }}</th>
            </tr></thead>
            <tbody>
              <tr v-for="(row, ri) in result.preview.slice(1)" :key="ri">
                <td v-for="(cell, ci) in row" :key="ci">{{ cell }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </section>
  </ToolWorkspace>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useSiteLanguage, type MessageKey } from '../i18n/useSiteLanguage'
import { convertData, DataConversionError, type DataFormat } from '../utils/dataConvert'
import { readDataUrl, SourceUrlError } from '../utils/dataSourceUrl'

const { t } = useSiteLanguage()
const formats = ['json', 'python', 'yaml', 'csv', 'tsv', 'markdown', 'html'] as const
const names: Record<DataFormat, string> = {
  json: 'JSON', python: 'Python (list / dict)', yaml: 'YAML', csv: 'CSV',
  tsv: 'Excel (TSV)', markdown: 'Markdown', html: 'HTML',
}
const inputFormat = ref<DataFormat | 'url'>('json')
const outputFormat = ref<DataFormat>('markdown')
const shape = ref<'rows' | 'records'>('rows')
const manualText = ref('')
const url = ref('')
const urlFormat = ref<DataFormat | 'auto'>('auto')
const remote = shallowRef<Awaited<ReturnType<typeof readDataUrl>> | null>(null)
const urlError = ref<MessageKey | null>(null)
const loading = ref(false)
let request: AbortController | undefined
const activeFormat = computed(() => inputFormat.value === 'url'
  ? (urlFormat.value === 'auto' ? remote.value?.detected : urlFormat.value) : inputFormat.value)
const sourceText = computed(() => inputFormat.value === 'url' ? remote.value?.text ?? '' : manualText.value)
const isStructure = (format: DataFormat) => format === 'json' || format === 'python' || format === 'yaml'
const tableToStructure = computed(() => activeFormat.value && !isStructure(activeFormat.value) && isStructure(outputFormat.value))
const sourceId = computed(() => activeFormat.value && isStructure(activeFormat.value) ? 'list-in' : 'table-in')
const resultId = computed(() => isStructure(outputFormat.value) ? 'list-out' : 'table-out')

const errorKeys = {
  syntax: 'table.syntax', shape: 'table.shapeError', rectangular: 'unevenRows',
  headers: 'table.headers', limit: 'table.limit', unsupported: 'table.unsupported',
} as const
const emptyResult = { output: '', preview: [] as string[][], previewClipped: false }
const result = computed(() => {
  if (!activeFormat.value || !sourceText.value) return { ...emptyResult, error: '' }
  try {
    return { ...convertData(sourceText.value, activeFormat.value, outputFormat.value, shape.value), error: '' }
  } catch (error) {
    const key = error instanceof DataConversionError ? errorKeys[error.code] : 'table.syntax'
    return { ...emptyResult, error: t(key, { format: names[activeFormat.value] }) }
  }
})
const errorMessage = computed(() => {
  if (inputFormat.value === 'url') {
    if (urlError.value) return t(urlError.value)
    if (remote.value && !activeFormat.value) return t('table.detectError')
  }
  return result.value.error
})
const canSwap = computed(() => Boolean(result.value.output) || (inputFormat.value !== 'url' && !manualText.value.trim()))

const sampleText = computed(() => {
  if (inputFormat.value === 'url') return ''
  const sample = [{ [t('sampleName')]: 'Alex', [t('sampleCity')]: 'Tokyo' },
    { [t('sampleName')]: 'Sam', [t('sampleCity')]: 'Paris' }]
  return convertData(JSON.stringify(sample), 'json', inputFormat.value).output
})
function useExample() {
  if (inputFormat.value === 'url') {
    url.value = new URL('/examples/table-data.json', window.location.origin).href
    urlFormat.value = 'auto'
  } else manualText.value = sampleText.value
}
function swap() {
  if (!activeFormat.value || !canSwap.value) return
  const from = activeFormat.value
  const nextText = result.value.output
  inputFormat.value = outputFormat.value
  outputFormat.value = from
  manualText.value = nextText
}

function clearRemote() {
  request?.abort()
  request = undefined
  remote.value = null
  urlError.value = null
  loading.value = false
}
watch([inputFormat, url], ([next], [previous]) => {
  if (previous === 'url' && next !== 'url' && !manualText.value && remote.value) manualText.value = remote.value.text
  clearRemote()
}, { flush: 'sync' })

async function fetchUrl() {
  if (inputFormat.value !== 'url' || !url.value.trim()) return
  clearRemote()
  const controller = new AbortController()
  request = controller
  loading.value = true
  let timedOut = false
  const timer = window.setTimeout(() => { timedOut = true; controller.abort() }, 15000)
  try {
    const data = await readDataUrl(url.value, controller.signal)
    if (request === controller) remote.value = data
  } catch (error) {
    if (request === controller) urlError.value = timedOut ? 'table.timeout'
      : error instanceof SourceUrlError ? (('table.' + error.code) as MessageKey) : 'table.fetchError'
  } finally {
    window.clearTimeout(timer)
    if (request === controller) { request = undefined; loading.value = false }
  }
}

const outputBox = ref<HTMLTextAreaElement | null>(null)
const copied = ref(false)
const copyFailed = ref(false)
let copyTimer: ReturnType<typeof setTimeout> | undefined
let copyRevision = 0
function clearCopy() {
  copyRevision++
  copied.value = false
  copyFailed.value = false
  clearTimeout(copyTimer)
}
watch([sourceText, inputFormat, outputFormat, shape, urlFormat], clearCopy, { flush: 'sync' })
async function copyOutput() {
  const output = result.value.output
  if (!output) return
  clearCopy()
  const current = copyRevision
  try {
    await navigator.clipboard.writeText(output)
    if (current === copyRevision) {
      copied.value = true
      copyTimer = setTimeout(() => { copied.value = false }, 2000)
    }
  } catch {
    if (current === copyRevision) { copyFailed.value = true; outputBox.value?.select() }
  }
}
onBeforeUnmount(() => { clearRemote(); clearCopy() })
</script>

<style scoped>
.data-converter .edit-pane { align-self: start; }
.data-converter .textarea { min-height: clamp(220px, 27vw, 330px); }
.data-converter .switch-btn { align-self: center; }
.url-form { display: flex; gap: 6px; flex-wrap: wrap; }
.url-form input { flex: 1 1 135px; width: 0; min-width: 100px; min-height: 37px; padding: 6px 9px; border: 1px solid #bdbdb7; border-radius: 5px; font-size: 14px; }
.source-format { display: flex; align-items: center; gap: 5px 8px; flex-wrap: wrap; margin: 8px 0; color: var(--muted); font-size: 13px; }
.shape-setting { margin: 9px 0 0; }
.table-preview { margin-top: 20px; }
.table-preview h2 { margin: 0; font-size: 15px; font-weight: 650; }
.preview-scroll { max-height: 380px; margin-top: 7px; overflow: auto; }
.table-preview table { border-collapse: collapse; min-width: 50%; text-align: left; font-size: 14px; }
.table-preview :is(th, td) { max-width: 26rem; border: 1px solid var(--rule); padding: 6px 11px; white-space: pre-wrap; overflow-wrap: anywhere; }
.table-preview th { background: #ffeddf; }
@media (max-width: 700px) {
  .data-converter .textarea { min-height: 160px; }
  .data-converter .downloaded { min-height: 105px; height: 112px; }
}
</style>
