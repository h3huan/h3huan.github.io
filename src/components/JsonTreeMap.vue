<template>
  <div class="json-map">
    <div class="map-tools">
      <span id="json-map-help" class="map-help">{{ t('jsontree.mapHelp') }}</span>
      <div class="map-scale">
        <button id="json-map-zoom-out" type="button" :disabled="zoom <= .5"
          :aria-label="t('zoomOut')" :title="t('zoomOut')" @click="scaleBy(-.25)">−</button>
        <output>{{ Math.round(zoom * 100) }}%</output>
        <button id="json-map-zoom-in" type="button" :disabled="zoom >= 2"
          :aria-label="t('zoomIn')" :title="t('zoomIn')" @click="scaleBy(.25)">+</button>
        <button id="json-map-reset" type="button" :aria-label="t('jsontree.resetLayout')" :title="t('jsontree.resetLayout')" @click="resetView">↺</button>
      </div>
    </div>
    <div id="json-map-scroll" ref="viewport" role="tree" :aria-label="t('jsontree.preview')" aria-describedby="json-map-help"
      class="map-viewport" :class="{ dragging }" tabindex="0" dir="ltr" @scroll.passive="readScroll"
      @keydown="onKey" @wheel="onWheel" @click.capture="ignoreDragClick"
      @pointerdown="startGesture" @pointermove="moveGesture" @pointerup="endGesture"
      @pointercancel="cancelGesture" @lostpointercapture="onCaptureLost">
      <div class="map-frame" :style="{ width: frameWidth + 'px', height: frameHeight + 'px' }">
        <div class="map-world" :style="{ left: insetX + 'px', top: insetY + 'px', transform: 'scale(' + zoom + ')' }">
          <svg class="map-links" aria-hidden="true" :viewBox="[bounds.left, bounds.top, tileWidth, tileHeight].join(' ')"
            :width="tileWidth" :height="tileHeight" :style="{ left: bounds.left + 'px', top: bounds.top + 'px' }">
            <path v-for="stem in windowed.stems" :key="'p' + stem.id" :d="stem.path" />
            <path v-for="edge in windowed.twigs" :key="'c' + edge.to" :d="edge.path" :data-from="edge.from" :data-to="edge.to" />
          </svg>
          <button v-for="item in windowed.cards" :key="item.id" :data-map-node="item.id" type="button" role="treeitem"
            :aria-level="nodes[item.id].depth + 1" :aria-selected="selectedId === item.id"
            :aria-expanded="nodes[item.id].childCount ? isOpen(item.id, nodes[item.id].depth) : undefined"
            :tabindex="item.id === (selectedId ?? 0) ? 0 : -1" :data-tone="item.tone" class="map-card"
            :class="{ 'map-root': item.id === 0, 'map-branch': nodes[item.id].childCount }"
            :style="{ transform: 'translate(' + item.x + 'px, ' + (item.y - geometry.cardHeight / 2) + 'px)', width: geometry.cardWidth + 'px', height: geometry.cardHeight + 'px' }"
            @focus="selectedId = item.id" @click="activate(item)">
            <span class="map-label">{{ compact(nameOf(item.id)) }}</span>
            <span class="map-value" :data-kind="nodes[item.id].kind">{{ compact(valueOf(item.id)) }}</span>
            <span v-if="nodes[item.id].childCount" class="map-indicator" aria-hidden="true">{{ item.first >= 0 ? '−' : '+' }}</span>
          </button>
        </div>
      </div>
    </div>
    <div v-if="selectedId !== null && nodes[selectedId]" id="json-map-detail" class="map-detail" dir="ltr">
      <b>{{ nameOf(selectedId) }}</b><span>{{ valueOf(selectedId) }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useSiteLanguage } from '../i18n/useSiteLanguage'
import type { JsonTreeNode } from '../utils/jsonTree'
import { geometryForWidth, layoutJsonMap, positionedItem, windowJsonMap, type MapItem, type MapOffset } from '../utils/jsonTreeMap'

const props = defineProps<{
  nodes: JsonTreeNode[]
  visibleIds: number[]
  isOpen: (id: number, depth: number) => boolean
  offsets: ReadonlyMap<number, MapOffset>
}>()
const emit = defineEmits<{ toggle: [id: number]; moveNode: [id: number, offset: MapOffset]; resetOffsets: [] }>()
const { t } = useSiteLanguage()
const viewport = ref<HTMLDivElement | null>(null)
const width = ref(720), height = ref(420), left = ref(0), top = ref(0)
const zoom = ref(1), selectedId = ref<number | null>(null)
const mounted = ref(false)
const geometry = computed(() => geometryForWidth(width.value))
const layout = computed(() => layoutJsonMap(props.nodes, props.visibleIds, geometry.value))
// Leave room to pan even when the entire automatic layout fits the viewport.
const roomX = computed(() => mounted.value ? Math.round(width.value / 3) : 0)
const roomY = computed(() => mounted.value ? Math.round(height.value / 3) : 0)
const overflow = computed(() => {
  const { byId, width, height, geometry } = layout.value
  const extra = { left: 0, top: 0, right: 0, bottom: 0 }
  for (const [id, offset] of props.offsets) {
    const item = byId.get(id)
    if (!item) continue
    const x = item.x + offset.x, y = item.y + offset.y
    extra.left = Math.max(extra.left, -x)
    extra.top = Math.max(extra.top, geometry.cardHeight / 2 - y)
    extra.right = Math.max(extra.right, x + geometry.cardWidth - width)
    extra.bottom = Math.max(extra.bottom, y + geometry.cardHeight / 2 - height)
  }
  return extra
})
const frameWidth = computed(() => Math.max(width.value, layout.value.width * zoom.value) + 2 * roomX.value + (overflow.value.left + overflow.value.right) * zoom.value)
const frameHeight = computed(() => Math.max(height.value, layout.value.height * zoom.value) + 2 * roomY.value + (overflow.value.top + overflow.value.bottom) * zoom.value)
const insetX = computed(() => roomX.value + overflow.value.left * zoom.value + Math.max(0, (width.value - layout.value.width * zoom.value) / 2))
const insetY = computed(() => roomY.value + overflow.value.top * zoom.value + Math.max(0, (height.value - layout.value.height * zoom.value) / 2))
const bounds = computed(() => ({
  left: (left.value - insetX.value) / zoom.value - 56,
  top: (top.value - insetY.value) / zoom.value - 56,
  right: (left.value + width.value - insetX.value) / zoom.value + 56,
  bottom: (top.value + height.value - insetY.value) / zoom.value + 56,
}))
const tileWidth = computed(() => bounds.value.right - bounds.value.left)
const tileHeight = computed(() => bounds.value.bottom - bounds.value.top)
const windowed = computed(() => windowJsonMap(layout.value, bounds.value, props.offsets))

function nameOf(id: number) { return props.nodes[id].label || t('jsontree.root') }
function valueOf(id: number) {
  const node = props.nodes[id]
  if (node.kind !== 'object' && node.kind !== 'array') return node.value
  const brackets = node.kind === 'object' ? '{}' : '[]'
  return node.childCount ? brackets + ' · ' + t('jsontree.children', { n: node.childCount }) : brackets
}
function compact(text: string) { return text.length > 90 ? text.slice(0, 89) + '…' : text }

function readScroll() {
  if (!viewport.value) return
  left.value = viewport.value.scrollLeft
  top.value = viewport.value.scrollTop
}
function scrollTo(x: number, y: number) {
  viewport.value?.scrollTo(x, y)
  readScroll()
}
function centerRoot() {
  const root = layout.value.items[0]
  if (!root) return
  const offset = props.offsets.get(root.id)
  scrollTo(roomX.value + (overflow.value.left + (offset?.x ?? 0)) * zoom.value,
    insetY.value + (root.y + (offset?.y ?? 0)) * zoom.value - height.value / 2)
}
async function recenter() {
  zoom.value = 1
  selectedId.value = null
  await nextTick()
  centerRoot()
}
function resetView() {
  stopGesture()
  emit('resetOffsets')
  recenter()
}
async function zoomAt(scale: number, x: number, y: number) {
  const next = Math.max(.5, Math.min(2, scale))
  if (next === zoom.value || gesture) return
  const anchorX = (left.value + x - insetX.value) / zoom.value
  const anchorY = (top.value + y - insetY.value) / zoom.value
  zoom.value = next
  await nextTick()
  scrollTo(insetX.value + anchorX * next - x, insetY.value + anchorY * next - y)
}
function scaleBy(step: number) {
  zoomAt(zoom.value + step, width.value / 2, height.value / 2)
}
function onWheel(event: WheelEvent) {
  if (!event.ctrlKey && !event.metaKey) return
  event.preventDefault()
  const el = viewport.value!
  const rect = el.getBoundingClientRect()
  const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? height.value : 1
  zoomAt(zoom.value * Math.exp(-event.deltaY * units * .002),
    event.clientX - rect.left - el.clientLeft, event.clientY - rect.top - el.clientTop)
}

function activate(item: MapItem) {
  selectedId.value = item.id
  if (props.nodes[item.id].childCount) emit('toggle', item.id)
}
async function focusItem(item: MapItem | undefined) {
  if (!item) return
  selectedId.value = item.id
  const { cardWidth, cardHeight } = geometry.value
  item = positionedItem(item, props.offsets)
  const x = insetX.value + item.x * zoom.value
  const y = insetY.value + (item.y - cardHeight / 2) * zoom.value
  const right = x + cardWidth * zoom.value, bottom = y + cardHeight * zoom.value
  const margin = 10
  scrollTo(x < left.value + margin ? x - margin : Math.max(left.value, right - width.value + margin),
    y < top.value + margin ? y - margin : Math.max(top.value, bottom - height.value + margin))
  await nextTick()
  viewport.value?.querySelector<HTMLButtonElement>('[data-map-node="' + item.id + '"]')?.focus({ preventScroll: true })
}
function onKey(event: KeyboardEvent) {
  if (event.metaKey || event.ctrlKey || event.altKey) return
  const { items, byId } = layout.value
  const item = byId.get(selectedId.value ?? 0) ?? items[0]
  if (!item) return
  switch (event.key) {
    case 'Home': focusItem(items[0]); break
    case 'End': focusItem(items[items.length - 1]); break
    case 'ArrowDown': focusItem(items[item.index + 1]); break
    case 'ArrowUp': focusItem(items[item.index - 1]); break
    case 'ArrowRight':
      if (item.first >= 0) focusItem(items[item.first])
      else if (props.nodes[item.id].childCount) activate(item)
      break
    case 'ArrowLeft':
      if (item.first >= 0) activate(item)
      else focusItem(items[item.parent])
      break
    default: return
  }
  event.preventDefault()
}

const dragging = ref(false)
interface Gesture {
  pointer: number
  capture: Element
  nodeId: number | null
  initial: MapOffset
  startX: number
  startY: number
  x: number
  y: number
  threshold: number
}
let gesture: Gesture | undefined
let dragFrame: number | undefined
let suppressClick = false

function startGesture(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0 || gesture) return
  const el = viewport.value!
  const rect = el.getBoundingClientRect()
  // Keep the browser's scrollbars draggable.
  if (event.clientX >= rect.left + el.clientLeft + el.clientWidth ||
      event.clientY >= rect.top + el.clientTop + el.clientHeight) return
  const card = (event.target as Element).closest<HTMLElement>('[data-map-node]')
  const nodeId = card ? Number(card.dataset.mapNode) : null
  const capture = card ?? el
  const initial = nodeId === null ? { x: el.scrollLeft, y: el.scrollTop } : props.offsets.get(nodeId) ?? { x: 0, y: 0 }
  suppressClick = false
  gesture = {
    pointer: event.pointerId, capture, nodeId, initial,
    startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY,
    threshold: event.pointerType === 'touch' ? 8 : 4,
  }
  capture.setPointerCapture(event.pointerId)
}
function applyDrag() {
  dragFrame = undefined
  if (!gesture || !dragging.value) return
  const { x, y, startX, startY, initial, nodeId } = gesture
  const dx = x - startX, dy = y - startY
  if (nodeId === null) scrollTo(initial.x - dx, initial.y - dy)
  else emit('moveNode', nodeId, { x: initial.x + dx / zoom.value, y: initial.y + dy / zoom.value })
}
function updatePointer(event: PointerEvent) {
  if (!gesture || event.pointerId !== gesture.pointer) return
  gesture.x = event.clientX
  gesture.y = event.clientY
  if (!dragging.value && Math.hypot(gesture.x - gesture.startX, gesture.y - gesture.startY) >= gesture.threshold) {
    dragging.value = true
    if (gesture.nodeId !== null) selectedId.value = gesture.nodeId
    // The pointer can leave a card or the card can leave the virtualized window.
    gesture.capture = viewport.value!
    gesture.capture.setPointerCapture(event.pointerId)
  }
}
function moveGesture(event: PointerEvent) {
  if (event.pointerId !== gesture?.pointer) return
  updatePointer(event)
  if (dragging.value && dragFrame === undefined) dragFrame = requestAnimationFrame(applyDrag)
}
function stopGesture() {
  if (dragFrame !== undefined) cancelAnimationFrame(dragFrame)
  dragFrame = undefined
  const completed = gesture
  gesture = undefined
  dragging.value = false
  if (completed?.capture.hasPointerCapture(completed.pointer)) completed.capture.releasePointerCapture(completed.pointer)
}
function endGesture(event: PointerEvent) {
  if (!gesture || event.pointerId !== gesture.pointer) return
  updatePointer(event)
  if (dragFrame !== undefined) cancelAnimationFrame(dragFrame)
  applyDrag()
  // Some browsers omit a touch-generated click immediately after a pan. Handle
  // a short touch at release, then discard its compatibility click if it arrives.
  const tapped = !dragging.value && event.pointerType === 'touch' && gesture.nodeId !== null
    ? layout.value.byId.get(gesture.nodeId) : undefined
  suppressClick = dragging.value || Boolean(tapped)
  stopGesture()
  if (tapped) activate(tapped)
}
function cancelGesture(event: PointerEvent) {
  if (event.pointerId === gesture?.pointer) stopGesture()
}
function onCaptureLost(event: PointerEvent) {
  if (event.target === gesture?.capture) cancelGesture(event)
}
function ignoreDragClick(event: MouseEvent) {
  if (suppressClick && event.detail > 0) {
    suppressClick = false
    event.preventDefault()
    event.stopPropagation()
  }
}

// When a card extends past the original left/top edge, grow the scroll area without
// moving the world under the pointer. The right/bottom edges need no correction.
watch(overflow, (next, old) => {
  if (next.left !== old.left || next.top !== old.top) {
    scrollTo(left.value + (next.left - old.left) * zoom.value, top.value + (next.top - old.top) * zoom.value)
  }
}, { flush: 'post' })

// Keep the branch being expanded in its old position even when adding leaves moves its diagram coordinates.
watch(layout, (next, old) => {
  const id = selectedId.value
  if (id === null || !next.byId.has(id)) {
    selectedId.value = null
    centerRoot()
    return
  }
  const before = old.byId.get(id), after = next.byId.get(id)!
  if (before) {
    const oldInset = Math.max(0, (height.value - old.height * zoom.value) / 2)
    const newInset = Math.max(0, (height.value - next.height * zoom.value) / 2)
    scrollTo(left.value, top.value + (after.y - before.y) * zoom.value + newInset - oldInset)
  }
}, { flush: 'post' })
watch(() => props.nodes, () => { stopGesture(); recenter() }, { flush: 'post' })
let observer: ResizeObserver | undefined
onMounted(() => {
  const el = viewport.value!
  function measure() {
    width.value = el.clientWidth
    height.value = el.clientHeight
    readScroll()
  }
  measure()
  mounted.value = true
  nextTick(centerRoot)
  observer = new ResizeObserver(measure)
  observer.observe(el)
})
onBeforeUnmount(() => { stopGesture(); observer?.disconnect() })
</script>

<style scoped>
.json-map { min-width: 0; }
.map-tools, .map-scale, .map-detail { display: flex; align-items: center; }
.map-tools { justify-content: space-between; flex-wrap: wrap; gap: 6px 14px; margin-bottom: 8px; }
.map-help { flex: 1 1 230px; color: var(--muted); font-size: 12px; line-height: 1.5; }
.map-scale { flex: none; gap: 2px; padding: 2px; border: 1px solid var(--rule); border-radius: 6px; }
.map-scale button { display: grid; place-items: center; width: 31px; height: 30px; padding: 0; border: 0; border-radius: 3px; background: transparent; font: 18px/1 sans-serif; }
.map-scale button:hover:enabled { background: #eaf0fa; }
.map-scale output { min-width: 41px; text-align: center; font: 12px/1 var(--mono); }
.map-viewport {
  position: relative; min-width: 0; height: clamp(330px, 48vh, 580px); overflow: auto; overscroll-behavior: contain;
  border: 1px solid #b7c3d5; border-radius: 8px; background: radial-gradient(#c9d3df .85px, transparent 1px) 0 0 / 14px 14px, #f6f8fb;
  cursor: grab; scrollbar-color: #9eabbb #ecf0f5; touch-action: pinch-zoom; user-select: none; overflow-anchor: none;
}
.map-viewport .map-card { cursor: grab; }
.map-viewport.dragging, .map-viewport.dragging .map-card { cursor: grabbing; }
.map-viewport.dragging .map-card[aria-selected="true"] { z-index: 1; will-change: transform; }
.map-frame { position: relative; overflow: hidden; }
.map-world { position: absolute; inset: 0 auto auto 0; transform-origin: 0 0; }
.map-links { position: absolute; pointer-events: none; fill: none; stroke: #8193ab; stroke-width: 1.7px; stroke-linecap: round; }
.map-card {
  --stripe: #4972b4; --tint: #e7effa; position: absolute; left: 0; top: 0; display: grid; align-content: center; gap: 2px;
  padding: 4px 11px; border: 1px solid #acb7c4; border-inline-start: 4px solid var(--stripe);
  border-radius: 7px; background: white; color: #253247; text-align: left; user-select: none;
  box-shadow: 0 1px 2px #23374d12; font-family: var(--mono);
}
.map-card[data-tone="1"] { --stripe: #438264; --tint: #e4f1e9; }
.map-card[data-tone="2"] { --stripe: #a36d36; --tint: #fbefdd; }
.map-card[data-tone="3"] { --stripe: #825e9c; --tint: #f2e9f7; }
.map-card.map-branch { padding-inline-end: 32px; background: var(--tint); border-color: var(--stripe); }
.map-card.map-root { background: #283e62; border-color: #253855; color: #fff; }
.map-card:hover { border-color: #293d59; }
.map-card[aria-selected="true"] { z-index: 1; outline: 2px solid #2e4a72; outline-offset: 2px; }
.map-label, .map-value { display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: pre; line-height: 1.3; }
.map-label { font-size: 13px; font-weight: 650; }
.map-value { color: #526174; font-size: 12px; }
.map-value[data-kind="string"] { color: #296648; }
.map-value[data-kind="number"] { color: #885122; }
.map-value[data-kind="boolean"], .map-value[data-kind="null"] { color: #755587; }
.map-root .map-value { color: #e0e8f5; }
.map-indicator { position: absolute; right: 8px; top: 50%; transform: translateY(-50%); width: 17px; height: 17px; border: 1px solid currentColor; border-radius: 50%; text-align: center; font: 14px/15px sans-serif; }
.map-detail { align-items: baseline; flex-wrap: wrap; gap: 2px 10px; max-height: 7em; overflow: auto; padding: 8px 1px 0; font: 12px/1.55 var(--mono); }
.map-detail :is(b, span) { max-width: 100%; white-space: pre-wrap; overflow-wrap: anywhere; }
@media (max-width: 600px) { .map-viewport { height: 350px; } }
</style>
