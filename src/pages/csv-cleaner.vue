<template>
  <ToolWorkspace kind="csvclean">
    <section class="workbench csv-cleaner" :aria-label="t('csvclean.title')">
      <div id="csv-drop" class="drop-zone" :class="{ 'drag-active': dragging }"
        @dragover.prevent="dragging = true" @dragleave="leaveDrop" @drop.prevent="dropFile">
        <div class="file-description">
          <strong v-if="fileName" id="csv-filename" dir="auto">{{ fileName }}</strong>
          <p :class="{ 'secondary-note': fileName }">{{ t('csvclean.drop') }}</p>
          <p class="secondary-note">{{ t('csvclean.localFile') }}</p>
        </div>
        <div class="file-actions">
          <label class="primary-btn file-picker">
            {{ t(fileName ? 'csvclean.change' : 'csvclean.choose') }}
            <input id="csv-file" type="file" accept=".csv,.tsv,.txt,.xlsx" @change="chooseFile" />
          </label>
          <button id="csv-sample" type="button" class="soft-btn" @click="loadSample">{{ t('csvclean.sample') }}</button>
        </div>
      </div>

      <div v-if="source" class="input-settings">
        <template v-if="source.kind === 'text'">
          <label for="csv-encoding">{{ t('csvclean.encoding') }}
            <select id="csv-encoding" v-model="encoding">
              <option value="auto">{{ t('csvclean.auto') }}</option>
              <option v-for="item in encodings" :key="item[0]" :value="item[0]">{{ item[1] }}</option>
            </select>
          </label>
          <label for="csv-delimiter">{{ t('csvclean.delimiter') }}
            <select id="csv-delimiter" v-model="delimiter">
              <option value="auto">{{ t('csvclean.auto') }}</option>
              <option v-for="item in delimiters" :key="item.value" :value="item.value">{{ t(item.label) }}</option>
            </select>
          </label>
        </template>
        <label v-else for="csv-sheet">{{ t('csvclean.sheet') }}
          <select id="csv-sheet" v-model.number="sheetIndex">
            <option v-for="(name, index) in source.sheetNames" :key="name" :value="index">{{ name }}</option>
          </select>
        </label>
        <dl v-if="dataset" class="source-details">
          <div><dt>{{ t('csvclean.source') }}</dt><dd id="csv-source">{{ sourceDetails }}</dd></div>
          <div v-if="dataset.text"><dt>{{ t('csvclean.bom') }}</dt><dd id="csv-input-bom">{{ t(dataset.text.bom ? 'csvclean.present' : 'csvclean.absent') }}</dd></div>
        </dl>
      </div>

      <p v-if="busy" class="secondary-note message" role="status">{{ t('csvclean.reading') }}</p>
      <p v-else-if="problem" id="csv-error" class="msg--error" role="alert">
        {{ t(problem.key) }} <span v-if="problem.line">{{ t('csvclean.lineError', { line: count(problem.line) }) }}</span>
      </p>
      <p v-else-if="dataset && !dataset.rows.length" class="secondary-note message" role="status">{{ t('csvclean.empty') }}</p>

      <template v-if="dataset?.rows.length && shape">
        <div class="preview-heading">
          <h2 id="csv-preview-title" class="section-title">{{ t('csvclean.preview') }}</h2>
          <p id="csv-stats" role="status">{{ t('csvclean.stats', { rows: count(dataset.rows.length), columns: count(shape.columns) }) }}</p>
        </div>
        <p v-if="shape.different" id="csv-ragged" class="ragged-note" role="status">
          {{ t('csvclean.ragged', { columns: count(dataset.rows[0].length), count: count(shape.different), rows: exampleRows }) }}
        </p>
        <div class="preview-scroll" role="region" aria-labelledby="csv-preview-title" tabindex="0">
          <table id="csv-preview" aria-labelledby="csv-preview-title">
            <thead>
              <tr><th v-for="(cell, i) in preview[0]" :key="i" scope="col"><div class="cell-value">{{ cell }}</div></th></tr>
            </thead>
            <tbody>
              <tr v-for="(row, i) in preview.slice(1)" :key="i">
                <td v-for="(cell, j) in row" :key="j"><div class="cell-value">{{ cell }}</div></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="dataset.rows.length > previewRows || shape.columns > previewColumns" class="secondary-note preview-limits">
          <span v-if="dataset.rows.length > previewRows">{{ t('csvclean.previewLimit', { count: count(previewRows) }) }}</span>
          <span v-if="shape.columns > previewColumns">{{ t('csvclean.previewColumns', { count: count(previewColumns) }) }}</span>
        </p>
        <div class="export-bar">
          <h2 class="section-title">{{ t('csvclean.export') }}</h2>
          <label class="line-ending" for="csv-newline">{{ t('csvclean.newline') }}
            <select id="csv-newline" v-model="newline"><option value="crlf">CRLF</option><option value="lf">LF</option></select>
          </label>
          <label class="bom-option" for="csv-export-bom"><input id="csv-export-bom" v-model="outputBom" type="checkbox" />{{ t('csvclean.exportBom') }}</label>
          <button id="csv-download" type="button" class="primary-btn" @click="downloadCsv">{{ t('csvclean.download') }}</button>
        </div>
      </template>
    </section>
  </ToolWorkspace>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useSiteLanguage, type MessageKey } from '../i18n/useSiteLanguage'
import { encodeCsv, openTableFile, TableImportError, type ParsedText, type TableDelimiter,
  type TableEncoding, type TableFile } from '../utils/tabularImport'

const { language, t } = useSiteLanguage()
const encodings = [
  ['utf-8', 'UTF-8'], ['utf-16le', 'UTF-16 LE'], ['utf-16be', 'UTF-16 BE'], ['gb18030', 'GB18030 / GBK'],
  ['big5', 'Big5'], ['shift_jis', 'Shift_JIS'], ['euc-kr', 'EUC-KR'],
  ['windows-1251', 'Windows-1251'], ['windows-1252', 'Windows-1252'],
] as const
const delimiters = [
  { value: ',', label: 'csvclean.comma' }, { value: '\t', label: 'csvclean.tab' },
  { value: ';', label: 'csvclean.semicolon' }, { value: '|', label: 'csvclean.pipe' },
] as const
const errorKeys = {
  unsupported: 'csvclean.fileError', tooLarge: 'csvclean.tooLarge', encoding: 'csvclean.encodingError',
  malformed: 'csvclean.parseError', workbook: 'csvclean.workbookError', limit: 'csvclean.limit',
  empty: 'csvclean.empty', read: 'csvclean.fileError', formula: 'csvclean.formula',
} as const

type Dataset = { rows: string[][]; text?: ParsedText }
const source = shallowRef<TableFile | null>(null)
const dataset = shallowRef<Dataset | null>(null)
const fileName = ref('')
const encoding = ref<TableEncoding>('auto')
const delimiter = ref<TableDelimiter>('auto')
const sheetIndex = ref(0)
const newline = ref<'crlf' | 'lf'>('crlf')
const outputBom = ref(false)
const dragging = ref(false)
const busy = ref(false)
const problem = shallowRef<{ key: MessageKey; line?: number } | null>(null)
let revision = 0
let downloadUrl = ''

const previewRows = 10
const previewColumns = 12
const preview = computed(() => dataset.value?.rows.slice(0, previewRows).map(row => row.slice(0, previewColumns)) ?? [])
const shape = computed(() => {
  const rows = dataset.value?.rows
  if (!rows?.length) return null
  let columns = 0, different = 0
  const examples: number[] = []
  for (let i = 0; i < rows.length; i++) {
    columns = Math.max(columns, rows[i].length)
    if (rows[i].length === rows[0].length) continue
    different++
    if (examples.length < 5) examples.push(i + 1)
  }
  return { columns, different, examples }
})
const quantity = computed(() => new Intl.NumberFormat(language.value.tag))
function count(n: number) { return quantity.value.format(n) }
const exampleRows = computed(() => new Intl.ListFormat(language.value.tag, { type: 'conjunction' })
  .format(shape.value?.examples.map(count) ?? []))
const sourceDetails = computed(() => {
  const text = dataset.value?.text
  if (!text) return 'XLSX'
  const format = fileName.value.split('.').pop()?.toUpperCase()
  const charset = encodings.find(item => item[0] === text.encoding)?.[1] ?? text.encoding
  const separator = delimiters.find(item => item.value === text.delimiter)!
  return [format, charset, t(separator.label)].join(' · ')
})

function clearDownload() {
  if (downloadUrl) URL.revokeObjectURL(downloadUrl)
  downloadUrl = ''
}
function showError(error: unknown) {
  problem.value = error instanceof TableImportError
    ? { key: errorKeys[error.code], line: error.line } : { key: 'csvclean.fileError' }
}
async function refresh() {
  const current = source.value
  if (!current) return
  const token = ++revision
  dataset.value = null
  problem.value = null
  busy.value = true
  clearDownload()
  try {
    let next: Dataset
    if (current.kind === 'text') {
      const text = current.parse({ encoding: encoding.value, delimiter: delimiter.value })
      next = { rows: text.rows, text }
    } else {
      next = { rows: await current.readSheet(sheetIndex.value) }
    }
    if (token === revision) dataset.value = next
  } catch (error) {
    if (token === revision) showError(error)
  } finally {
    if (token === revision) busy.value = false
  }
}
watch([encoding, delimiter, sheetIndex], refresh, { flush: 'sync' })

async function openFile(file?: File) {
  if (!file) return
  const token = ++revision
  source.value = null
  dataset.value = null
  problem.value = null
  busy.value = true
  clearDownload()
  fileName.value = file.name
  encoding.value = 'auto'
  delimiter.value = 'auto'
  sheetIndex.value = 0
  try {
    const opened = await openTableFile(file)
    if (token !== revision) return
    source.value = opened
    await refresh()
  } catch (error) {
    if (token === revision) showError(error)
  } finally {
    if (token === revision) busy.value = false
  }
}
function chooseFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  void openFile(file)
}
function dropFile(event: DragEvent) {
  dragging.value = false
  void openFile(event.dataTransfer?.files[0])
}
function leaveDrop(event: DragEvent) {
  const zone = event.currentTarget as HTMLElement
  if (!(event.relatedTarget instanceof Node) || !zone.contains(event.relatedTarget)) dragging.value = false
}
function loadSample() {
  const sample = '\uFEFFid;name;address\r\n00123;Ari;"12 Pine St, Apt 4\nWest entrance"\r\n00124;Mika;"9 Oak Ave, ""North"" wing"\r\n'
  void openFile(new File([sample], 'sample.csv', { type: 'text/csv' }))
}
function downloadCsv() {
  const current = dataset.value
  if (!current?.rows.length) return
  problem.value = null
  clearDownload()
  try {
    const blob = encodeCsv(current.rows, {
      bom: outputBom.value, newline: newline.value === 'lf' ? '\n' : '\r\n', quotedEmpty: current.text?.quotedEmpty,
    })
    downloadUrl = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = downloadUrl
    const base = fileName.value.replace(/\.[^.]+$/, '') || 'table'
    const sheet = source.value?.kind === 'workbook' ? '-' + source.value.sheetNames[sheetIndex.value] : ''
    link.download = base + sheet + '-utf8.csv'
    link.click()
  } catch {
    clearDownload()
    problem.value = { key: 'csvclean.downloadError' }
  }
}

onBeforeUnmount(() => { revision++; clearDownload() })
</script>

<style scoped>
.drop-zone, .file-actions, .input-settings, .source-details, .source-details div,
.preview-heading, .preview-limits, .export-bar, .bom-option, .line-ending {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px;
}
.drop-zone {
  justify-content: space-between; padding: clamp(16px, 3vw, 32px);
  border: 1px dashed #93a397; border-radius: 8px; background: #f4f8f3;
}
.drop-zone.drag-active { outline: 2px solid #376245; outline-offset: -2px; }
.file-description { min-width: 0; overflow-wrap: anywhere; }
.file-description strong { font-size: 17px; }
.file-picker { position: relative; cursor: pointer; }
.file-picker:focus-within { outline: 2px solid var(--ink); outline-offset: 3px; }
.file-picker input { position: absolute; width: 1px; height: 1px; clip-path: inset(50%); overflow: hidden; }
.input-settings { gap: 14px 20px; margin-top: 19px; align-items: end; }
.input-settings > label { display: grid; min-width: 0; gap: 4px; max-width: 100%; font-size: 14px; font-weight: 600; }
.input-settings select { min-width: 145px; max-width: 100%; }
.source-details { margin: 0; align-items: baseline; gap: 6px 16px; }
.source-details div { align-items: baseline; gap: 4px 6px; }
.source-details dt, .secondary-note, .preview-heading p { color: var(--muted); font-size: 13px; }
.source-details dd { margin: 0; font-size: 14px; }
.message { margin-top: 14px; }
.preview-heading { margin: 22px 0 8px; justify-content: space-between; }
.preview-heading p { margin: 0; }
.ragged-note { border-left: 3px solid #b07823; margin-bottom: 10px; padding: 7px 10px; background: #fff8e9; font-size: 14px; }
.preview-scroll { width: 100%; overflow: auto; border: 1px solid var(--rule); border-radius: 6px; }
.preview-scroll table { width: 100%; border-collapse: collapse; font-size: 14px; line-height: 1.4; }
.preview-scroll th, .preview-scroll td { padding: 7px 11px; vertical-align: top; text-align: start; border: 1px solid var(--rule); }
.preview-scroll tr > :first-child { border-inline-start: 0; }
.preview-scroll tr > :last-child { border-inline-end: 0; }
.preview-scroll thead th { border-top: 0; background: #edf3ec; font-weight: 650; }
.preview-scroll tr:last-child td { border-bottom: 0; }
.cell-value { min-width: 4ch; width: max-content; max-width: 34ch; max-height: 7em; overflow: auto; overflow-wrap: anywhere; white-space: pre-wrap; }
.preview-limits { margin-top: 6px; }
.export-bar { margin-top: 22px; padding-top: 16px; border-top: 1px solid var(--rule); gap: 10px 18px; }
.export-bar h2 { margin-inline-end: auto; }
.line-ending, .bom-option { font-size: 14px; gap: 5px 8px; }
.bom-option { cursor: pointer; }
@media (max-width: 650px) {
  .drop-zone { align-items: start; }
  .export-bar h2 { flex-basis: 100%; }
  .input-settings { align-items: start; }
  .input-settings select { min-width: 0; width: 100%; font-size: 16px; }
  .line-ending select { font-size: 16px; }
}
</style>
