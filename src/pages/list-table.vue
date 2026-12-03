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
                <option value="url">{{ t('table.queryFormat') }}</option>
              </select>
            </div>
          </div>
          <textarea :id="sourceId" v-model="sourceText" class="textarea" spellcheck="false"
            autocomplete="off" autocapitalize="off" :aria-describedby="inputFormat === 'url' ? 'data-query-help' : undefined"
            :placeholder="sampleText"></textarea>
          <p v-if="inputFormat === 'url'" id="data-query-help" class="hint">{{ t('table.queryHelp') }}</p>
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
      <p v-if="result.error" id="data-error" class="msg--error" role="alert">{{ result.error }}</p>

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
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useSiteLanguage } from '../i18n/useSiteLanguage'
import { convertData, DataConversionError, type DataFormat, type DataInputFormat } from '../utils/dataConvert'

const { t } = useSiteLanguage()
const formats = ['json', 'python', 'yaml', 'csv', 'tsv', 'markdown', 'html'] as const
const names: Record<DataFormat, string> = {
  json: 'JSON', python: 'Python (list / dict)', yaml: 'YAML', csv: 'CSV',
  tsv: 'Excel (TSV)', markdown: 'Markdown', html: 'HTML',
}
const inputFormat = ref<DataInputFormat>('json')
const outputFormat = ref<DataFormat>('markdown')
const shape = ref<'rows' | 'records'>('rows')
const manualText = ref('')
const queryText = ref('')
const sourceText = computed({
  get: () => inputFormat.value === 'url' ? queryText.value : manualText.value,
  set(text: string) {
    if (inputFormat.value === 'url') queryText.value = text
    else manualText.value = text
  },
})
const isStructure = (format: DataInputFormat) => format === 'json' || format === 'python' || format === 'yaml'
const tableToStructure = computed(() => !isStructure(inputFormat.value) && isStructure(outputFormat.value))
const sourceId = computed(() => inputFormat.value === 'url' ? 'data-url' : isStructure(inputFormat.value) ? 'list-in' : 'table-in')
const resultId = computed(() => isStructure(outputFormat.value) ? 'list-out' : 'table-out')

const errorKeys = {
  syntax: 'table.syntax', shape: 'table.shapeError', rectangular: 'unevenRows',
  headers: 'table.headers', limit: 'table.limit', unsupported: 'table.unsupported', noQuery: 'table.noQuery',
} as const
const emptyResult = { output: '', preview: [] as string[][], previewClipped: false }
const result = computed(() => {
  if (!sourceText.value) return { ...emptyResult, error: '' }
  try {
    return { ...convertData(sourceText.value, inputFormat.value, outputFormat.value, shape.value), error: '' }
  } catch (error) {
    const key = error instanceof DataConversionError ? errorKeys[error.code] : 'table.syntax'
    return { ...emptyResult, error: t(key, { format: inputFormat.value === 'url' ? 'URL' : names[inputFormat.value] }) }
  }
})
const canSwap = computed(() => inputFormat.value !== 'url' && (Boolean(result.value.output) || !manualText.value.trim()))

const sampleText = computed(() => {
  if (inputFormat.value === 'url') return 'https://example.com/search?q=green+tea&tag=web&tag=C%2B%2B&empty=#results'
  const sample = [{ [t('sampleName')]: 'Alex', [t('sampleCity')]: 'Tokyo' },
    { [t('sampleName')]: 'Sam', [t('sampleCity')]: 'Paris' }]
  return convertData(JSON.stringify(sample), 'json', inputFormat.value).output
})
function useExample() {
  sourceText.value = sampleText.value
}
function swap() {
  const from = inputFormat.value
  if (from === 'url' || !canSwap.value) return
  const nextText = result.value.output
  inputFormat.value = outputFormat.value
  outputFormat.value = from
  manualText.value = nextText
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
watch([sourceText, inputFormat, outputFormat, shape], clearCopy, { flush: 'sync' })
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
onBeforeUnmount(clearCopy)
</script>

<style scoped>
.data-converter .edit-pane { align-self: start; }
.data-converter .textarea { min-height: clamp(220px, 27vw, 330px); }
.data-converter .switch-btn { align-self: center; }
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
}
</style>
