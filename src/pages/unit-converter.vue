<template>
  <ToolWorkspace kind="units">
    <section class="workbench unit-converter" :aria-label="t('units.title')">
      <div class="category-row">
        <label for="units-category">{{ t('units.category') }}</label>
        <select id="units-category" :value="category.id" @change="changeCategory">
          <option v-for="item in unitCategories" :key="item.id" :value="item.id">{{ t(`units.${item.id}`) }}</option>
        </select>
      </div>

      <div class="editor-pair switch-grid unit-pair">
        <template v-for="side in sides" :key="side">
          <button v-if="side === 'to'" id="units-swap" class="switch-btn" type="button"
            :title="t('units.swap')" :aria-label="t('units.swap')" @click="swap">
            <span class="swap-icon" aria-hidden="true">⇄</span>
          </button>
          <div class="unit-panel" :class="{ 'unit-panel--to': side === 'to' }">
            <label :id="`units-${side}-label`" :for="`units-${side}-value`">{{ t(`units.${side}`) }}</label>
            <select :id="`units-${side}-unit`" v-model="unitIds[side]" :aria-labelledby="`units-${side}-label`">
              <option v-for="unit in category.units" :key="unit.id" :value="unit.id">{{ unitLabel(unit, language.tag) }}</option>
            </select>
            <div class="number-line">
              <div class="number-edit">
                <input :id="`units-${side}-value`" type="text" inputmode="decimal" autocomplete="off" spellcheck="false"
                  :value="values[side]" :style="{ '--figures': Math.max(1, values[side].length) }"
                  :aria-invalid="side === active && Boolean(problem)"
                  :aria-describedby="side === active && problem ? 'units-error' : `units-${side}-symbol`" placeholder="0"
                  @input="edit(side, ($event.target as HTMLInputElement).value)" />
              </div>
              <span :id="`units-${side}-symbol`">{{ selected[side].symbol }}</span>
              <button v-if="category.id === 'temperature'" :id="`units-${side}-sign`" type="button" class="sign-key"
                :aria-label="t('units.toggleSign') + ' (' + t(`units.${side}`) + ')'" @mousedown.prevent
                @click="toggleSign(side)">±</button>
            </div>
          </div>
        </template>
      </div>
      <p v-if="problem" id="units-error" class="msg--error" role="status">{{ t(problem) }}</p>
      <span v-else class="screen-reader" role="status" aria-atomic="true">
        {{ converted ? converted + ' ' + unitLabel(selected[other], language.tag) : '' }}
      </span>
    </section>
  </ToolWorkspace>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { useSiteLanguage } from '../i18n/useSiteLanguage'
import { convertUnits, formatUnitValue, unitCategories, unitLabel } from '../utils/unitConversions'

const { language, t } = useSiteLanguage()
const sides = ['from', 'to'] as const
type Side = typeof sides[number]
type Category = typeof unitCategories[number]

const category = shallowRef<Category>(unitCategories[0])
const unitIds = ref<Record<Side, string>>({ from: category.value.defaults[0], to: category.value.defaults[1] })
const active = ref<Side>('from')
const entry = ref('1')
const other = computed<Side>(() => active.value === 'from' ? 'to' : 'from')
const selected = computed(() => ({
  from: category.value.units.find(unit => unit.id === unitIds.value.from)!,
  to: category.value.units.find(unit => unit.id === unitIds.value.to)!,
}))
const decimalMark = computed(() => new Intl.NumberFormat(language.value.tag).formatToParts(1.5)
  .find(part => part.type === 'decimal')?.value ?? '.')

const normalized = computed(() => entry.value.trim().normalize('NFKC').replace('−', '-').replace(decimalMark.value, '.'))
// Leave the opposite field empty while a sign, decimal mark or exponent is being typed.
const pending = computed(() => /^[+-]?(?:\.|(?:\d+(?:\.\d*)?|\.\d+)[eE][+-]?)?$/.test(normalized.value))
const number = computed(() => /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(normalized.value)
  ? Number(normalized.value) : NaN)
const result = computed(() => Number.isFinite(number.value)
  ? convertUnits(number.value, selected.value[active.value], selected.value[other.value]) : NaN)
const converted = computed(() => Number.isFinite(result.value)
  ? formatUnitValue(result.value).replace('.', decimalMark.value) : '')
const values = computed(() => active.value === 'from'
  ? { from: entry.value, to: converted.value } : { from: converted.value, to: entry.value })
const problem = computed(() => {
  if (pending.value) return null
  if (!Number.isFinite(number.value)) return 'units.invalid'
  return Number.isFinite(result.value) ? null : 'units.range'
})

function edit(side: Side, value: string) {
  active.value = side
  entry.value = value
}

function toggleSign(side: Side) {
  const raw = values.value[side].trim()
  const absolute = raw.replace(/^[+＋−－-]/, '')
  edit(side, /^[-−－]/.test(raw) ? absolute : '-' + absolute)
  document.getElementById(`units-${side}-value`)?.focus({ preventScroll: true })
}

function changeCategory(event: Event) {
  const id = (event.target as HTMLSelectElement).value
  const next = unitCategories.find(item => item.id === id)
  if (!next) return
  category.value = next
  unitIds.value = { from: next.defaults[0], to: next.defaults[1] }
  edit('from', next.id === 'temperature' ? '0' : '1')
}

function swap() {
  const { from, to } = unitIds.value
  unitIds.value = { from: to, to: from }
  active.value = other.value
}
</script>

<style scoped>
.category-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 20px;
  padding-bottom: 18px;
  margin-bottom: 18px;
  border-bottom: 1px solid var(--rule);
}
.category-row label, .unit-panel label { font-size: 14px; font-weight: 650; }
.category-row select { min-width: min(100%, 180px); }
.unit-converter select { min-height: 42px; max-width: 100%; font-size: 15px; }
.unit-panel {
  display: grid;
  align-content: start;
  gap: 8px;
  min-width: 0;
  padding: clamp(14px, 2.2vw, 26px);
  border: 1px solid var(--rule);
  border-radius: 8px;
  background: #fff;
}
.unit-panel--to { background: #f2f5ec; border-color: #ccd4c5; }
.unit-panel select { width: 100%; min-width: 0; }
.number-line {
  display: flex;
  align-items: baseline;
  gap: 12px;
  margin-top: 5px;
  padding: 5px 0;
  border-bottom: 1px solid #a3ac9a;
}
.number-line:focus-within { border-color: var(--ink); }
.number-edit { flex: 1; min-width: 0; container-type: inline-size; }
.number-line input {
  min-width: 0;
  width: 100%;
  border: 0;
  padding: 0;
  background: transparent;
  font-size: clamp(26px, 3.6vw, 46px);
  font-size: clamp(16px, calc(160cqi / var(--figures)), 46px);
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
}
.number-line span { flex: none; color: var(--muted); font-size: 14px; font-weight: 600; }
.sign-key {
  align-self: center;
  min-width: 42px;
  min-height: 42px;
  padding: 0 6px;
  border: 1px solid var(--rule);
  border-radius: 5px;
  background: var(--paper);
  font-size: 20px;
  line-height: 1;
}
.sign-key:hover { border-color: var(--ink); }
.screen-reader { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 700px) {
  .category-row { padding-bottom: 12px; margin-bottom: 12px; }
  .unit-panel { gap: 5px; }
  .unit-converter select { font-size: 16px; }
}
</style>
