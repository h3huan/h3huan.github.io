<template>
  <ToolWorkspace kind="jsontree">
    <section class="workbench tree-workbench" :aria-label="t('jsontree.title')">
      <div class="tree-toolbar">
        <div class="tabs tree-views" role="group" :aria-label="t('jsontree.preview')">
          <button v-for="item in views" :id="'json-tree-view-' + item.id" :key="item.id" type="button"
            class="tab" :class="{ 'tab--active': view === item.id }" :aria-pressed="view === item.id"
            aria-controls="json-tree-preview" @click="view = item.id">{{ t(item.label) }}</button>
        </div>
        <div class="pane-actions">
          <button id="json-tree-expand" type="button" class="soft-btn" :disabled="!canToggle"
            @click="setAll(true)">{{ t('jsontree.expand') }}</button>
          <button id="json-tree-collapse" type="button" class="soft-btn" :disabled="!canToggle"
            @click="setAll(false)">{{ t('jsontree.collapse') }}</button>
        </div>
      </div>
      <div class="editor-pair" :class="{ 'map-layout': view === 'map' }">
        <div class="edit-pane">
          <div class="pane-top">
            <label for="json-tree-input">{{ t('jsontree.source') }}</label>
            <button type="button" class="soft-btn" @click="loadSample">{{ t('csvclean.sample') }}</button>
          </div>
          <textarea id="json-tree-input" ref="editor" v-model="source" class="textarea json-source"
            spellcheck="false" autocapitalize="off" autocomplete="off" dir="ltr"
            :placeholder="demo ? sample : t('jsontree.placeholder')"
            :aria-invalid="result.status === 'invalid' || result.status === 'limit'" @input="demo = false"></textarea>
        </div>

        <div class="edit-pane">
          <div class="pane-top">
            <h2 id="json-tree-heading" class="preview-title">
              {{ t('jsontree.preview') }} <span v-if="demo" class="muted">· {{ t('examples') }}</span>
            </h2>
          </div>
          <div id="json-tree-preview" ref="preview" role="region" aria-labelledby="json-tree-heading"
            :class="view === 'map' && result.status === 'ok' ? 'map-panel' : 'tree-panel'"
            :tabindex="view === 'text' ? 0 : undefined">
            <JsonTreeMap v-if="result.status === 'ok' && view === 'map'" :nodes="result.nodes"
              :visible-ids="visible" :is-open="isOpen" :offsets="mapOffsets"
              @toggle="toggle" @move-node="moveMapNode" @reset-offsets="mapOffsets.clear()" />
            <ul v-else-if="result.status === 'ok'" class="tree-list" dir="ltr">
              <li v-for="{ node, id } in pageRows" :key="id" :data-node="id"
                :style="{ paddingInlineStart: Math.min(node.depth, 24) + 'em' }">
                <button v-if="node.childCount" type="button" class="tree-node branch"
                  :aria-expanded="isOpen(id, node.depth)" @click="toggle(id)">
                  <span class="caret" aria-hidden="true">{{ isOpen(id, node.depth) ? '▾' : '▸' }}</span>
                  <span class="key">{{ node.label || t('jsontree.root') }}</span>
                  <span class="brackets">{{ node.kind === 'object' ? '{…}' : '[…]' }}</span>
                  <span class="count">{{ t('jsontree.children', { n: node.childCount }) }}</span>
                </button>
                <div v-else class="tree-node leaf">
                  <span class="key">{{ node.label || t('jsontree.root') }}</span>
                  <span class="delimiter" aria-hidden="true">:</span>
                  <span :class="['value', 'value-' + node.kind]">{{ leafValue(node) }}</span>
                </div>
              </li>
            </ul>
            <div v-else class="tree-message" role="status">
              <button v-if="result.status === 'invalid'" type="button" class="location-error" @click="locateError">
                {{ t('jsontree.invalid', { line: result.line, column: result.column }) }}
              </button>
              <span v-else>{{ t(result.status === 'limit' ? 'jsontree.limit' : 'jsontree.empty') }}</span>
            </div>
          </div>
          <div v-if="view === 'text' && pageCount > 1" class="page-controls">
            <button type="button" id="json-tree-prev" class="soft-btn" :disabled="currentPage === 0"
              @click="goPage(currentPage - 1)">{{ t('jsontree.previous') }}</button>
            <span class="muted" aria-live="polite">{{ currentPage + 1 }} / {{ pageCount }}</span>
            <button type="button" id="json-tree-next" class="soft-btn" :disabled="currentPage + 1 >= pageCount"
              @click="goPage(currentPage + 1)">{{ t('jsontree.next') }}</button>
          </div>
        </div>
      </div>
    </section>
  </ToolWorkspace>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, shallowReactive, shallowRef, watch } from 'vue'
import { useSiteLanguage } from '../i18n/useSiteLanguage'
import { parseJsonTree, type JsonTreeNode } from '../utils/jsonTree'
import type { MapOffset } from '../utils/jsonTreeMap'

const { t } = useSiteLanguage()
const views = [
  { id: 'map', label: 'jsontree.mapView' },
  { id: 'text', label: 'jsontree.textView' },
] as const
const view = ref<(typeof views)[number]['id']>('map')
const sample = JSON.stringify({
  project: 'petitool',
  tools: [
    { name: 'JSON', tags: ['tree', 'preview'] },
    { name: 'CSV', tags: ['table'] },
  ],
  online: true,
  next: null,
}, null, 2)

const editor = ref<HTMLTextAreaElement | null>(null)
const preview = ref<HTMLElement | null>(null)
const mapOffsets = shallowReactive(new Map<number, MapOffset>())
const source = ref('')
const demo = ref(true)
const result = computed(() => parseJsonTree(demo.value ? sample : source.value))
const canToggle = computed(() => result.value.status === 'ok' && result.value.nodes[0].childCount > 0)

const openDepth = ref(2)
const exceptions = shallowRef(new Set<number>())
const requestedPage = ref(0)
const pageSize = 200

function isOpen(id: number, depth: number) {
  return (depth < openDepth.value) !== exceptions.value.has(id)
}

// Only allocate a row for visible nodes. A closed branch skips straight to the end of its subtree.
const visible = computed(() => {
  const parsed = result.value
  if (parsed.status !== 'ok') return []
  const ids: number[] = []
  for (let id = 0; id < parsed.nodes.length;) {
    const node = parsed.nodes[id]
    ids.push(id)
    id = isOpen(id, node.depth) ? id + 1 : node.end
  }
  return ids
})
const pageCount = computed(() => Math.ceil(visible.value.length / pageSize))
const currentPage = computed(() => Math.min(requestedPage.value, Math.max(0, pageCount.value - 1)))
const pageRows = computed(() => {
  const parsed = result.value
  if (parsed.status !== 'ok') return []
  const start = currentPage.value * pageSize
  return visible.value.slice(start, start + pageSize).map(id => ({ id, node: parsed.nodes[id] }))
})

function leafValue(node: JsonTreeNode) {
  if (node.kind === 'object') return '{}'
  if (node.kind === 'array') return '[]'
  return node.value
}

function goPage(page: number) {
  requestedPage.value = page
  preview.value?.scrollTo(0, 0)
}

function reset(openUntil: number) {
  openDepth.value = openUntil
  exceptions.value = new Set()
  goPage(0)
}

watch([source, demo], () => {
  mapOffsets.clear()
  reset(2)
})

function moveMapNode(id: number, offset: MapOffset) {
  if (offset.x === 0 && offset.y === 0) mapOffsets.delete(id)
  else mapOffsets.set(id, offset)
}

function setAll(expand: boolean) {
  reset(expand ? Infinity : 0)
}

function toggle(id: number) {
  const updated = new Set(exceptions.value)
  if (updated.has(id)) updated.delete(id)
  else updated.add(id)
  exceptions.value = updated
  requestedPage.value = currentPage.value
}

async function loadSample() {
  source.value = sample
  demo.value = false
  reset(2)
  await nextTick()
  if (editor.value) {
    editor.value.setSelectionRange(0, 0)
    editor.value.scrollTo(0, 0)
  }
}

function locateError() {
  const parsed = result.value
  if (parsed.status !== 'invalid' || !editor.value) return
  editor.value.focus()
  editor.value.setSelectionRange(parsed.offset, Math.min(source.value.length, parsed.offset + 1))
}
</script>

<style scoped>
.tree-toolbar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px 16px; margin-bottom: 16px; }
.tree-toolbar .tree-views { margin: 0; }
.tree-workbench .map-layout { grid-template-columns: minmax(0, 1fr); gap: 16px; }
.tree-workbench .json-source, .tree-panel { height: 390px; }
.tree-workbench .json-source { resize: vertical; tab-size: 2; font-size: 14px; }
.map-layout .json-source { min-height: 90px; height: 120px; }
.map-layout .tree-panel { height: 160px; }
.preview-title { margin: 0; font: inherit; }
.tree-panel {
  min-width: 0; overflow: auto; padding: 10px 8px; border: 1px solid #bdbdb7;
  border-radius: 6px; background: #f7f8f4; color: #222821; scrollbar-gutter: stable;
}
.tree-list { list-style: none; margin: 0; padding: 0; width: max-content; min-width: 100%; font: 14px/1.6 var(--mono); }
.tree-node { display: flex; align-items: baseline; gap: 5px; min-height: 29px; text-align: start; white-space: pre; }
.branch { border: 0; border-radius: 3px; background: transparent; padding: 3px 5px 3px 0; color: inherit; font: inherit; }
.branch:hover { background: #e6ecdf; }
.caret { width: 14px; text-align: center; color: #516049; }
.leaf { padding: 3px 5px 3px 19px; }
.key { color: #293d55; }
.brackets, .delimiter, .count { color: #61675f; }
.count { padding-inline-start: 3px; font-size: 12px; }
.value-string { color: #266144; }
.value-number { color: #874318; }
.value-boolean, .value-null { color: #674586; }
.tree-message { padding: 9px; color: var(--muted); font-size: 14px; }
.location-error { border: 0; background: transparent; padding: 0; color: #9d3428; text-align: start; text-decoration: underline; }
.page-controls { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 8px; }
@media (max-width: 760px) {
  .tree-workbench .json-source { min-height: 170px; height: 210px; }
  .map-layout .json-source { min-height: 88px; height: 108px; }
  .tree-panel { height: 300px; }
}
</style>
