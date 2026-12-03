<template>
  <ToolWorkspace kind="ico">
    <section class="workbench ico-layout" :aria-label="t('ico.title')">
      <div class="crop-pane">
        <div class="bench-heading">
          <h2>{{ t('ico.crop') }}</h2>
          <button v-if="photo" type="button" class="soft-btn" @click="picker?.click()">{{ t('ico.choose') }}</button>
        </div>
        <input id="ico-file" ref="picker" type="file" hidden accept="image/png,image/jpeg,image/webp" :aria-label="t('ico.choose')" @change="fromPicker" />
        <div class="ico-stage" @dragover.prevent @drop.prevent="choose($event.dataTransfer?.files[0])">
          <div v-if="photo" ref="imageFrame" class="ico-image checker" :style="imageStyle"
               @pointerdown="startPointer" @pointermove="movePointer" @pointerup="endPointer"
               @pointercancel="endPointer" @lostpointercapture="endPointer">
            <img :src="photo.url" :alt="photo.name" draggable="false" />
            <div ref="square" class="ico-square" :style="squareStyle" tabindex="0" role="group"
                 :aria-label="t('ico.crop')" aria-describedby="ico-crop-help" @keydown="keyMove">
              <span class="ico-grip" aria-hidden="true"></span>
            </div>
          </div>
          <div v-else class="ico-empty">
            <span class="ico-motif" aria-hidden="true"></span>
            <button type="button" class="primary-btn" @click="picker?.click()">{{ t('ico.choose') }}</button>
            <span class="muted">PNG · JPEG · WebP</span>
          </div>
        </div>
        <p v-if="loading" role="status" class="hint">{{ t('ico.loading') }}</p>
        <p v-if="error" class="msg--error" role="alert">{{ t(error) }}</p>
        <template v-if="photo">
          <p id="ico-crop-help" class="hint">{{ t('ico.cropHelp') }}</p>
          <div class="range-row">
            <label for="ico-crop-size">{{ t('ico.cropSize') }}</label>
            <input id="ico-crop-size" type="range" min="1" max="100" step="1"
                   :value="cropPercent" @input="setCropPercent" />
            <output for="ico-crop-size">{{ cropPercent }}%</output>
          </div>
        </template>
      </div>
      <div class="ico-options">
        <label for="ico-size" class="section-title size-label">{{ t('ico.size') }}</label>
        <select id="ico-size" v-model.number="size" :aria-describedby="size === 512 ? 'ico-compat' : undefined">
          <option v-for="preset in icoSizes" :key="preset" :value="preset">{{ preset }} × {{ preset }} px</option>
        </select>
        <p v-if="size === 512" id="ico-compat" class="hint">{{ t('ico.compat512') }}</p>
        <div class="ico-preview-row">
          <div class="ico-preview-tile checker">
            <canvas v-if="photo" id="ico-preview" ref="preview" :width="size" :height="size"
                    :aria-label="t('ico.preview')" role="img"></canvas>
          </div>
          <div>
            <h3>{{ t('ico.preview') }}</h3>
            <span class="muted">{{ size }} × {{ size }} px</span>
          </div>
        </div>
        <div class="ico-downloads">
          <button id="ico-download" type="button" class="primary-btn" :disabled="!previewReady"
                  @click="download('ico')">{{ t('ico.download') }}</button>
          <button v-if="size === 512" id="ico-download-png" type="button" class="soft-btn" :disabled="!previewReady"
                  @click="download('png')">{{ t('ico.downloadPng') }}</button>
        </div>
      </div>
    </section>
  </ToolWorkspace>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useSiteLanguage } from '../i18n/useSiteLanguage'
import { encodeIco, icoSizes } from '../utils/encodeIco'
import { loadRasterImage } from '../utils/rasterImage'

const { t } = useSiteLanguage()
const picker = ref<HTMLInputElement | null>(null)
const imageFrame = ref<HTMLElement | null>(null)
const square = ref<HTMLElement | null>(null)
const preview = ref<HTMLCanvasElement | null>(null)
const photo = shallowRef<{ image: HTMLImageElement; url: string; name: string } | null>(null)
const crop = ref({ x: 0, y: 0, side: 1 })
const size = ref(32)
const error = ref<'ico.readError' | 'ico.exportError' | null>(null)
const loading = ref(false)
const previewReady = ref(false)
let request = 0
let downloadUrl = ''

const width = computed(() => photo.value?.image.naturalWidth ?? 1)
const height = computed(() => photo.value?.image.naturalHeight ?? 1)
const maxSide = computed(() => Math.min(width.value, height.value))
const cropPercent = computed(() => Math.max(1, Math.round(100 * crop.value.side / maxSide.value)))
const imageStyle = computed(() => ({
  width: 'min(100%, calc(var(--crop-height) * ' + width.value / height.value + '))',
}))
const squareStyle = computed(() => ({
  left: (100 * crop.value.x / width.value) + '%',
  top: (100 * crop.value.y / height.value) + '%',
  width: (100 * crop.value.side / width.value) + '%',
  height: (100 * crop.value.side / height.value) + '%',
}))

function fromPicker(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  void choose(file)
}

async function choose(file?: File) {
  if (!file) return
  const current = ++request
  drag = null
  if (photo.value) URL.revokeObjectURL(photo.value.url)
  photo.value = null
  previewReady.value = false
  error.value = null
  loading.value = true
  try {
    const next = await loadRasterImage(file)
    if (current !== request) {
      URL.revokeObjectURL(next.url)
      return
    }
    photo.value = { image: next.image, url: next.url, name: file.name }
    const side = maxSide.value
    crop.value = { x: Math.floor((width.value - side) / 2), y: Math.floor((height.value - side) / 2), side }
  } catch {
    if (current === request) error.value = 'ico.readError'
  } finally {
    if (current === request) loading.value = false
  }
}

function clamp(value: number, max: number) {
  return Math.max(0, Math.min(max, Math.round(value)))
}

function setCrop(x: number, y: number, side: number) {
  crop.value = { x: clamp(x, width.value - side), y: clamp(y, height.value - side), side }
}

function setCropPercent(event: Event) {
  const percent = (event.target as HTMLInputElement).valueAsNumber
  const side = Math.max(1, Math.round(maxSide.value * percent / 100))
  const delta = (crop.value.side - side) / 2
  setCrop(crop.value.x + delta, crop.value.y + delta, side)
}

interface Drag {
  id: number
  resizing: boolean
  pointerX: number
  pointerY: number
  x: number
  y: number
  side: number
}
let drag: Drag | null = null

function pointerPosition(event: PointerEvent) {
  const rect = imageFrame.value!.getBoundingClientRect()
  return {
    x: (event.clientX - rect.left) * width.value / rect.width,
    y: (event.clientY - rect.top) * height.value / rect.height,
  }
}

function startPointer(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0 || !imageFrame.value || !square.value) return
  event.preventDefault()
  const point = pointerPosition(event)
  const target = event.target as HTMLElement
  const resizing = Boolean(target.closest('.ico-grip'))
  if (!target.closest('.ico-square'))
    setCrop(point.x - crop.value.side / 2, point.y - crop.value.side / 2, crop.value.side)
  drag = { id: event.pointerId, resizing, pointerX: point.x, pointerY: point.y, ...crop.value }
  imageFrame.value.setPointerCapture(event.pointerId)
  square.value.focus({ preventScroll: true })
}

function movePointer(event: PointerEvent) {
  if (!drag || drag.id !== event.pointerId || !imageFrame.value) return
  const point = pointerPosition(event)
  const dx = point.x - drag.pointerX, dy = point.y - drag.pointerY
  if (drag.resizing) {
    const change = Math.abs(dx) >= Math.abs(dy) ? dx : dy
    const limit = Math.min(width.value - drag.x, height.value - drag.y)
    const minimum = Math.max(1, Math.round(maxSide.value / 100))
    const side = Math.max(minimum, clamp(drag.side + change, limit))
    setCrop(drag.x, drag.y, side)
  } else {
    setCrop(drag.x + dx, drag.y + dy, drag.side)
  }
}

function endPointer(event: PointerEvent) {
  if (drag?.id === event.pointerId) drag = null
}

function keyMove(event: KeyboardEvent) {
  const step = event.shiftKey ? Math.max(10, Math.round(maxSide.value / 50)) : 1
  const deltas: Record<string, [number, number]> = {
    ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step],
  }
  const delta = deltas[event.key]
  if (!delta) return
  event.preventDefault()
  setCrop(crop.value.x + delta[0], crop.value.y + delta[1], crop.value.side)
}

watch([photo, crop, size, preview], () => {
  previewReady.value = false
  if (!photo.value || !preview.value) return
  try {
    const context = preview.value.getContext('2d')
    if (!context) throw new Error()
    const { x, y, side } = crop.value
    context.clearRect(0, 0, size.value, size.value)
    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = 'high'
    context.drawImage(photo.value.image, x, y, side, side, 0, 0, size.value, size.value)
    previewReady.value = true
    error.value = null
  } catch {
    error.value = 'ico.exportError'
  }
}, { flush: 'post' })

function download(format: 'ico' | 'png') {
  if (!photo.value || !preview.value || !previewReady.value) return
  try {
    const link = document.createElement('a')
    link.download = (photo.value.name.replace(/\.[^.]+$/, '') || 'icon') + '-' + size.value + '.' + format
    if (format === 'ico') {
      const icon = encodeIco(preview.value)
      if (downloadUrl) URL.revokeObjectURL(downloadUrl)
      downloadUrl = URL.createObjectURL(icon)
      link.href = downloadUrl
    } else {
      link.href = preview.value.toDataURL('image/png')
    }
    document.body.append(link)
    link.click()
    link.remove()
    error.value = null
  } catch {
    error.value = 'ico.exportError'
  }
}

onBeforeUnmount(() => {
  request++
  if (photo.value) URL.revokeObjectURL(photo.value.url)
  if (downloadUrl) URL.revokeObjectURL(downloadUrl)
})
</script>

<style scoped>
.ico-layout { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(240px, 1fr); gap: clamp(22px, 3vw, 40px); }
.crop-pane, .ico-options { min-width: 0; }
.ico-stage { --crop-height: clamp(236px, 43vh, 420px); height: var(--crop-height); display: grid; place-items: center; background: var(--soft); border: 1px solid var(--rule); border-radius: 8px; overflow: hidden; }
.ico-empty { display: grid; gap: 12px; justify-items: center; align-content: center; padding: 16px; text-align: center; }
.ico-motif { display: block; width: 46px; height: 46px; border: 2px dashed #84728c; border-radius: 4px; background: #efe7f1; }
.ico-image { position: relative; overflow: hidden; touch-action: none; user-select: none; cursor: crosshair; }
.ico-image img { display: block; width: 100%; height: auto; pointer-events: none; }
.ico-square { position: absolute; box-sizing: border-box; border: 1px solid #fff; box-shadow: inset 0 0 0 1px #252525, 0 0 0 100vmax rgb(12 12 12 / .50); cursor: grab; }
.ico-square:active { cursor: grabbing; }
.ico-square:focus-visible { border: 2px dashed #fff; outline: none; }
.ico-square::before { content: ""; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(90deg, transparent 33%, #fff8 33%, #fff8 calc(33% + 1px), transparent calc(33% + 1px), transparent 66%, #fff8 66%, #fff8 calc(66% + 1px), transparent calc(66% + 1px)), linear-gradient(transparent 33%, #fff8 33%, #fff8 calc(33% + 1px), transparent calc(33% + 1px), transparent 66%, #fff8 66%, #fff8 calc(66% + 1px), transparent calc(66% + 1px)); }
.ico-grip { position: absolute; bottom: 0; right: 0; width: min(30%, 26px); height: min(30%, 26px); cursor: nwse-resize; }
.ico-grip::after { content: ""; position: absolute; right: 1px; bottom: 1px; width: 10px; height: 10px; box-sizing: border-box; border: 1px solid #252525; background: #fff; }
.checker { background-color: #fff; background-image: conic-gradient(#e6e5e1 25%,transparent 0 50%,#e6e5e1 0 75%,transparent 0); background-size: 14px 14px; }
.range-row { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; margin-top: 14px; font-size: 14px; font-weight: 600; }
.range-row input { flex: 1 1 100px; min-width: 70px; accent-color: var(--ink); }
.range-row output { min-width: 40px; text-align: end; }
.size-label { display: block; margin-bottom: 10px !important; }
.ico-options select { width: 100%; min-height: 40px; font-size: 15px; }
.ico-downloads { display: flex; flex-wrap: wrap; gap: 8px; }
.ico-preview-row { display: flex; gap: 13px; align-items: center; border-top: 1px solid var(--rule); padding-top: 18px; margin: 18px 0; }
.ico-preview-row h3 { font-size: 15px; margin: 0; }
.ico-preview-tile { flex: 0 0 76px; width: 76px; height: 76px; display: grid; place-items: center; box-sizing: border-box; border: 1px solid var(--rule); border-radius: 6px; overflow: hidden; }
.ico-preview-tile canvas { display: block; width: 100%; height: 100%; object-fit: contain; }
@media (max-width: 720px) {
  .ico-layout { grid-template-columns: minmax(0, 1fr); gap: 22px; }
  .ico-options { padding-top: 18px; border-top: 1px solid var(--rule); }
}
</style>
