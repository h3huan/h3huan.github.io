<template>
  <ToolWorkspace kind="compress">
    <section class="workbench compressor" :aria-label="t('compress.title')">
      <div class="limit-bar">
        <label for="compress-limit">{{ t('compress.target') }}</label>
        <div class="limit-options">
          <input id="compress-limit" v-model="limitKb" type="number" inputmode="numeric"
            min="1" step="1" required :aria-invalid="!byteLimit"
            :aria-describedby="!byteLimit ? 'compress-limit-error' : undefined" />
          <div class="presets">
            <button v-for="n in presets" :key="n" type="button" class="chip"
              :class="{ 'chip--active': byteLimit === n * 1000 }"
              :aria-pressed="byteLimit === n * 1000" @click="limitKb = n">{{ displaySize(n * 1000) }}</button>
          </div>
        </div>
      </div>
      <p v-if="!byteLimit" id="compress-limit-error" class="msg--error compress-error" role="alert">
        {{ t('compress.invalidTarget') }}
      </p>

      <div class="preview-grid">
        <section class="preview-panel" aria-labelledby="compress-original-heading">
          <div class="preview-heading">
            <h2 id="compress-original-heading" class="section-title">{{ t('compress.original') }}</h2>
            <label class="soft-btn file-picker">
              {{ t(source ? 'compress.change' : 'compress.choose') }}
              <input id="compress-file" type="file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                @change="chooseFile" />
            </label>
          </div>
          <div class="preview-stage" :class="{ checker: source }"
            @dragover.prevent @drop.prevent="openFile($event.dataTransfer?.files[0])">
            <img v-if="source" id="compress-original" :src="source.url" :alt="t('compress.original')" />
            <p v-else-if="fileFailed" class="compress-error" role="alert">{{ t('compress.invalidFile') }}</p>
            <p v-else role="status">{{ t(opening ? 'compress.loading' : 'compress.emptySource') }}</p>
          </div>
          <p v-if="source" class="preview-info">
            <span class="file-name">{{ source.file.name }}</span>
            <span>{{ displaySize(source.file.size) }} · {{ source.image.naturalWidth }} × {{ source.image.naturalHeight }} px</span>
          </p>
        </section>
        <section class="preview-panel" aria-labelledby="compress-result-heading">
          <div class="preview-heading">
            <h2 id="compress-result-heading" class="section-title">{{ t('compress.result') }}</h2>
            <a v-if="result" id="compress-download" class="primary-btn" :href="result.url" :download="result.name">{{ t('compress.download') }}</a>
            <button v-else type="button" class="primary-btn" disabled>{{ t('compress.download') }}</button>
          </div>
          <div class="preview-stage">
            <img v-if="result" id="compress-result" :src="result.url" :alt="t('compress.result')" />
            <p v-else-if="compressionFailed" class="compress-error" role="alert">{{ t('compress.failed') }}</p>
            <p v-else role="status">{{ t(working ? 'compress.working' : 'compress.emptyResult') }}</p>
          </div>
          <p class="preview-info result-info" role="status">
            <strong v-if="result">{{ displaySize(result.blob.size) }}</strong>
            <span v-if="result">{{ result.width }} × {{ result.height }} px</span>
          </p>
        </section>
      </div>
    </section>
  </ToolWorkspace>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useSiteLanguage } from '../i18n/useSiteLanguage'
import { loadRasterImage } from '../utils/rasterImage'
import { compressJpeg, type CompressedJpeg } from '../utils/compressJpeg'

const { t, language } = useSiteLanguage()
const presets = [100, 200, 500]
const limitKb = ref<number | string>(200)
const byteLimit = computed(() => {
  const kb = Number(limitKb.value)
  return kb > 0 && Number.isInteger(kb) && Number.isSafeInteger(kb * 1000) ? kb * 1000 : 0
})
type Source = Awaited<ReturnType<typeof loadRasterImage>> & { file: File }
type Result = CompressedJpeg & { url: string; name: string }
const source = shallowRef<Source | null>(null)
const result = shallowRef<Result | null>(null)
const opening = ref(false)
const working = ref(false)
const fileFailed = ref(false)
const compressionFailed = ref(false)
let selection = 0

function displaySize(bytes: number) {
  const options: Intl.NumberFormatOptions = {
    style: 'unit', unit: bytes < 1000 ? 'byte' : 'kilobyte', maximumFractionDigits: 2,
  }
  return new Intl.NumberFormat(language.value.tag, options).format(bytes < 1000 ? bytes : bytes / 1000)
}

function chooseFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  void openFile(file)
}
function clearSource() {
  if (source.value) URL.revokeObjectURL(source.value.url)
  source.value = null
}
function clearResult() {
  if (result.value) URL.revokeObjectURL(result.value.url)
  result.value = null
}
async function openFile(file?: File) {
  if (!file) return
  const request = ++selection
  clearSource()
  opening.value = true
  fileFailed.value = false
  try {
    const loaded = await loadRasterImage(file)
    if (request === selection) source.value = { ...loaded, file }
    else URL.revokeObjectURL(loaded.url)
  } catch {
    if (request === selection) fileFailed.value = true
  } finally {
    if (request === selection) opening.value = false
  }
}

watch([source, byteLimit], ([selected, limit], _, onCleanup) => {
  clearResult()
  compressionFailed.value = false
  working.value = Boolean(selected && limit)
  if (!selected || !limit) return

  const controller = new AbortController()
  const { signal } = controller
  const timer = setTimeout(async () => {
    try {
      const { file, image, format } = selected
      const output = format === 'jpeg' && file.size <= limit
        ? { blob: file.slice(0, file.size, 'image/jpeg'), width: image.naturalWidth, height: image.naturalHeight }
        : await compressJpeg(image, limit, signal)
      if (!signal.aborted) {
        const base = file.name.replace(/\.[^.]+$/, '') || 'image'
        result.value = { ...output, url: URL.createObjectURL(output.blob), name: base + '-compressed.jpg' }
      }
    } catch {
      if (!signal.aborted) compressionFailed.value = true
    } finally {
      if (!signal.aborted) working.value = false
    }
  }, 120)
  onCleanup(() => {
    clearTimeout(timer)
    controller.abort()
  })
}, { flush: 'sync' })

onBeforeUnmount(() => {
  selection++
  clearSource()
  clearResult()
})
</script>

<style scoped>
.limit-bar, .limit-options, .presets, .preview-heading, .preview-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.limit-bar { gap: 10px 20px; }
.limit-bar label { font-weight: 650; font-size: 15px; }
.limit-options input {
  width: 92px; min-height: 38px; padding: 6px 9px; border: 1px solid #a9a9a0;
  border-radius: 6px; background: white; font-variant-numeric: tabular-nums;
}
.presets { gap: 5px; }
.preview-grid {
  display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px;
  margin-top: 20px; padding-top: 20px; border-top: 1px solid var(--rule);
}
.preview-panel { min-width: 0; }
.preview-heading { min-height: 38px; justify-content: space-between; margin-bottom: 10px; }
.file-picker { position: relative; cursor: pointer; overflow: hidden; }
.file-picker:focus-within { outline: 2px solid var(--ink); outline-offset: 3px; }
.file-picker input {
  position: absolute; width: 1px; height: 1px; padding: 0; clip-path: inset(50%); overflow: hidden;
}
.preview-stage {
  display: grid; grid-template: minmax(0, 1fr) / minmax(0, 1fr);
  place-items: center; overflow: hidden; width: 100%;
  height: clamp(190px, 25vw, 290px); border: 1px solid var(--rule); border-radius: 8px;
  background: var(--soft);
}
.preview-stage p { padding: 16px; text-align: center; color: var(--muted); font-size: 14px; }
.preview-stage p.compress-error { color: #8c1f24; }
.preview-stage img { width: 100%; height: 100%; display: block; object-fit: contain; min-width: 0; min-height: 0; }
.preview-stage.checker {
  background: repeating-conic-gradient(#ebebe7 0 25%, white 0 50%) 0 0 / 16px 16px;
}
.preview-info { justify-content: space-between; margin: 7px 0 0; color: var(--muted); font-size: 13px; }
.file-name { overflow-wrap: anywhere; }
.result-info strong { color: var(--ink); }
@media (max-width: 680px) {
  .preview-grid { grid-template-columns: minmax(0, 1fr); gap: 18px; }
  .limit-options { gap: 7px; }
  .preview-stage { height: 180px; }
}
</style>
