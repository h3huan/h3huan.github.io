<template>
  <ToolWorkspace kind="units">
    <section class="unit-converter" :aria-label="t('units.title')">
      <div class="phone-case">
        <div class="earpiece" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="lcd">
          <div class="menu-column">
            <div class="menu-heading" id="units-menu-label">
              <span class="menu-symbol" aria-hidden="true"></span>
              <span>{{ t('units.category') }}</span>
            </div>
            <div id="units-category" role="tablist" aria-orientation="vertical"
              aria-labelledby="units-menu-label" aria-describedby="units-keys" @keydown="menuKey">
              <button v-for="(item, index) in unitCategories" :id="`units-category-${item.id}`" :key="item.id"
                type="button" role="tab" class="menu-item" aria-controls="units-workspace"
                :aria-selected="category.id === item.id" :tabindex="cursor === index ? 0 : -1"
                @focus="cursor = index" @click="chooseCategory(index)">
                <span class="item-pointer" aria-hidden="true"></span>
                <span>{{ t(`units.${item.id}`) }}</span>
              </button>
            </div>
          </div>

          <div id="units-workspace" role="tabpanel" :aria-labelledby="`units-category-${category.id}`" @keydown.esc="returnToMenu">
            <div class="display-heading">
              <h2>{{ t(`units.${category.id}`) }}</h2>
              <span class="battery" aria-hidden="true"></span>
            </div>
            <div class="conversion-fields">
              <template v-for="side in sides" :key="side">
                <div v-if="side === 'to'" class="swap-line">
                  <button id="units-swap" type="button" class="lcd-key" :title="t('units.swap')"
                    :aria-label="t('units.swap')" @click="swap"><span aria-hidden="true">⇅</span></button>
                </div>
                <div class="unit-panel">
                  <div class="unit-choice">
                    <label :id="`units-${side}-label`" :for="`units-${side}-value`">{{ t(`units.${side}`) }}</label>
                    <div class="unit-select">
                      <span class="unit-select-label" aria-hidden="true">{{ unitLabel(selected[side], language.tag) }}</span>
                      <select :id="`units-${side}-unit`" v-model="unitIds[side]" :aria-labelledby="`units-${side}-label`">
                        <option v-for="unit in category.units" :key="unit.id" :value="unit.id">{{ unitLabel(unit, language.tag) }}</option>
                      </select>
                    </div>
                  </div>
                  <div class="number-line">
                    <div class="number-edit">
                      <input :id="`units-${side}-value`" type="text" inputmode="decimal" autocomplete="off" spellcheck="false"
                        :value="values[side]" :style="{ '--figures': Math.max(1, values[side].length) }"
                        :aria-invalid="side === active && Boolean(problem)"
                        :aria-describedby="side === active && problem ? 'units-error' : `units-${side}-symbol`" placeholder="0"
                        @input="edit(side, ($event.target as HTMLInputElement).value)" />
                    </div>
                    <div class="unit-meta">
                      <span :id="`units-${side}-symbol`">{{ selected[side].symbol }}</span>
                      <button v-if="category.id === 'temperature'" :id="`units-${side}-sign`" type="button" class="lcd-key sign-key"
                        :aria-label="t('units.toggleSign') + ' (' + t(`units.${side}`) + ')'" @mousedown.prevent
                        @click="toggleSign(side)">±</button>
                    </div>
                  </div>
                </div>
              </template>
              <p v-if="problem" id="units-error" class="lcd-error" role="status">{{ t(problem) }}</p>
              <span v-else class="screen-reader" role="status" aria-atomic="true">
                {{ converted ? converted + ' ' + unitLabel(selected[other], language.tag) : '' }}
              </span>
            </div>
          </div>
        </div>
        <p id="units-keys" class="key-guide">{{ t('units.menuHelp') }}</p>
      </div>
    </section>
  </ToolWorkspace>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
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

const cursor = ref(0)

function focusCategory(index: number) {
  cursor.value = index
  document.getElementById(`units-category-${unitCategories[index].id}`)?.focus()
}

function chooseCategory(index: number) {
  cursor.value = index
  const next = unitCategories[index]
  if (category.value.id === next.id) return
  category.value = next
  unitIds.value = { from: next.defaults[0], to: next.defaults[1] }
  edit('from', next.id === 'temperature' ? '0' : '1')
}

function returnToMenu(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing) return
  const picker = (event.target as Element | null)?.closest('select')
  if (picker && CSS.supports('selector(select:open)') && picker.matches(':open')) return
  event.preventDefault()
  focusCategory(unitCategories.findIndex(item => item.id === category.value.id))
}

function menuKey(event: KeyboardEvent) {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing) return
  const count = unitCategories.length
  switch (event.key) {
    case 'ArrowUp': case '2': focusCategory((cursor.value + count - 1) % count); break
    case 'ArrowDown': case '8': focusCategory((cursor.value + 1) % count); break
    case 'Home': focusCategory(0); break
    case 'End': focusCategory(count - 1); break
    case 'Escape': returnToMenu(event); return
    case 'Enter': case 'ArrowRight': case '5': case ' ':
      chooseCategory(cursor.value)
      nextTick(() => {
        const field = document.getElementById('units-from-value') as HTMLInputElement | null
        field?.focus()
        field?.select()
      })
      break
    default: return
  }
  event.preventDefault()
}

function initialArrow(event: KeyboardEvent) {
  if (event.target === document.body && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) menuKey(event)
}
onMounted(() => document.addEventListener('keydown', initialArrow))
onBeforeUnmount(() => document.removeEventListener('keydown', initialArrow))

function swap() {
  const { from, to } = unitIds.value
  unitIds.value = { from: to, to: from }
  active.value = other.value
}
</script>

<style scoped>
@font-face {
  font-family: 'Petitool LCD';
  src: url('../assets/fonts/unit-lcd.woff2') format('woff2');
  font-display: swap;
}
@font-face {
  font-family: 'Petitool LCD Text';
  src: url('../assets/fonts/unit-lcd-text.woff2') format('woff2');
  font-display: swap;
}
@font-face {
  font-family: 'Petitool LCD Text JP';
  src: url('../assets/fonts/unit-lcd-text-ja.woff2') format('woff2');
  font-display: swap;
}
.unit-converter {
  --lcd-text: 'Petitool LCD Text', monospace;
  --lcd-ink: #242e1c;
  --lcd-glass: #b8c89a;
  --lcd-line: #758568;
  --lcd-bright: #d3dfb8;
  color: var(--lcd-ink);
  font: 16px/1.25 var(--lcd-text);
  font-synthesis: none;
}
.unit-converter:lang(ja) { --lcd-text: 'Petitool LCD Text JP', 'Petitool LCD Text', monospace; }
.unit-converter :is(button, select, option) { font-family: var(--lcd-text); }
.phone-case {
  padding: 0 clamp(10px, 2vw, 25px) 0;
  border: 2px solid #242925;
  border-radius: 26px 26px 20px 20px;
  background: linear-gradient(108deg, #464d48, #333a36 42%, #282f2b);
  box-shadow: inset 0 2px #717972, inset 2px 0 #565f57, inset -2px -3px #202621;
}
.earpiece { display: flex; justify-content: center; align-items: center; gap: 4px; min-height: 32px; }
.earpiece i { width: 13px; height: 4px; border-radius: 2px; background: #171d18; box-shadow: 0 1px #666f65; }
.lcd {
  display: grid;
  grid-template-columns: clamp(140px, 23%, 247px) minmax(0, 1fr);
  overflow: hidden;
  border: 3px solid #1b231c;
  border-radius: 5px;
  background-color: var(--lcd-glass);
  background-image: radial-gradient(rgba(37, 53, 27, .13) .6px, transparent .85px);
  background-size: 3px 3px;
  box-shadow: 0 1px #737b72, inset 0 2px 5px #869773;
}
.menu-column, #units-workspace { min-width: 0; }
.menu-column { border-right: 2px solid var(--lcd-ink); background-color: rgba(71, 91, 48, .06); }
.menu-heading, .display-heading {
  display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 8px 14px;
  border-bottom: 2px solid var(--lcd-ink); line-height: 1.25; overflow-wrap: anywhere;
}
.menu-symbol { flex: none; width: 12px; height: 10px; background: repeating-linear-gradient(var(--lcd-ink) 0 2px,transparent 2px 4px); }
#units-category { padding: 6px 5px; }
.menu-item {
  display: flex; align-items: center; gap: 7px; width: 100%; min-height: 36px; padding: 6px 8px;
  border: 0; border-radius: 0; text-align: start; overflow-wrap: anywhere; hyphens: auto;
  background: transparent; color: inherit; font-size: 16px; line-height: 1.25;
}
.menu-item[aria-selected='true'] { background: var(--lcd-ink); color: var(--lcd-bright); }
.item-pointer { flex: 0 0 7px; height: 9px; color: transparent; background: currentColor;
  clip-path: polygon(0 0,35% 0,35% 20%,65% 20%,65% 35%,100% 35%,100% 65%,65% 65%,65% 80%,35% 80%,35% 100%,0 100%); }
.menu-item[aria-selected='true'] .item-pointer { color: inherit; }
.menu-item:hover:not([aria-selected='true']) { background-color: rgba(66, 83, 44, .14); }
#units-category:focus-within .menu-item[aria-selected='true']:not(:focus) { background: transparent; color: var(--lcd-ink); }
#units-category .menu-item:focus-visible {
  background: var(--lcd-ink); color: var(--lcd-bright); outline: 1px dashed currentColor; outline-offset: -3px;
}
.display-heading { justify-content: space-between; padding-inline: clamp(12px, 2vw, 24px); }
.display-heading h2 { margin: 0; font: 32px/1.125 var(--lcd-text); }
.battery { flex: none; position: relative; width: 23px; height: 11px; margin-right: 3px; border: 2px solid currentColor; }
.battery::before { content: ''; position: absolute; inset: 1px; background: repeating-linear-gradient(90deg,currentColor 0 3px,transparent 3px 4px); }
.battery::after { content: ''; position: absolute; top: 1px; left: 100%; width: 4px; height: 5px; background: currentColor; }
.conversion-fields { padding: clamp(14px, 2.5vw, 32px); }
.unit-choice { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; justify-content: space-between; }
.unit-select {
  position: relative; display: grid; grid-template-columns: minmax(0, 1fr) 8px;
  align-items: center; gap: 8px; min-height: 36px; min-width: 0; max-width: 100%;
  padding: 5px 8px; border: 1px solid var(--lcd-line); border-radius: 2px;
  background: var(--lcd-bright); color: var(--lcd-ink);
}
.unit-select-label { overflow-wrap: anywhere; }
.unit-select::after {
  content: ''; width: 8px; height: 5px; background: currentColor;
  clip-path: polygon(0 0,100% 0,100% 40%,75% 40%,75% 70%,60% 70%,60% 100%,40% 100%,40% 70%,25% 70%,25% 40%,0 40%);
}
/* Keep the native picker and its keyboard controls over a label that can wrap. */
.unit-select select {
  position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0;
  font-size: 16px; cursor: pointer;
}
.unit-select:focus-within { outline: 2px solid var(--lcd-ink); outline-offset: 2px; }
@supports (appearance: base-select) {
  .unit-select select, .unit-select select::picker(select) { appearance: base-select; }
  .unit-select select::picker(select) {
    max-width: calc(100vw - 24px); max-height: min(50vh, 20rem); overflow: auto;
    border: 1px solid var(--lcd-ink); padding: 2px;
    background: var(--lcd-bright); color: var(--lcd-ink); font: 16px/1.25 var(--lcd-text);
  }
  .unit-select option { padding: 5px 8px; white-space: normal; overflow-wrap: anywhere; }
  .unit-select option::checkmark { content: '>'; font-family: var(--lcd-text); }
  .unit-select option:is(:hover, :focus-visible) { background: var(--lcd-ink); color: var(--lcd-bright); }
}
.number-line { display: flex; align-items: baseline; gap: 8px; margin-top: 5px; }
.number-edit { flex: 1; min-width: 0; container-type: inline-size; }
.number-edit input {
  display: block; width: 100%; min-width: 0; padding: 2px 0; border: 0; border-radius: 0;
  background: transparent; color: var(--lcd-ink); caret-color: var(--lcd-ink);
  font: clamp(20px, 4vw, 58px)/1.18 'Petitool LCD', monospace;
  font-size: clamp(13px, calc(160cqi / var(--figures)), 58px);
}
.number-edit input::selection { background: var(--lcd-ink); color: var(--lcd-bright); }
.number-edit input::placeholder { color: #506343; }
.unit-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; }
.lcd-key {
  display: inline-grid; place-items: center; min-width: 42px; min-height: 36px;
  border: 1px solid var(--lcd-ink); border-bottom-width: 3px; border-radius: 4px;
  padding: 0 10px; background: var(--lcd-bright); color: var(--lcd-ink); font: 16px/1 var(--lcd-text);
}
.lcd-key:active { border-bottom-width: 1px; background: var(--lcd-ink); color: var(--lcd-bright); }
#units-swap { font-size: 32px; }
.swap-line { display: flex; align-items: center; justify-content: center; gap: 9px; margin: 13px 0; }
.swap-line::before, .swap-line::after { content: ''; flex: 1; border-top: 2px dotted var(--lcd-line); }
.unit-converter :is(.lcd-key, select, input):focus-visible { outline: 2px solid var(--lcd-ink); outline-offset: 2px; }
.lcd-error { margin-top: 12px; border-left: 3px solid currentColor; padding-left: 8px; }
.key-guide { margin: 0; padding: 9px 3px 12px; color: #e2e8da; line-height: 1.25; text-align: center; }
.screen-reader { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 650px) {
  .phone-case { padding-inline: 7px; border-radius: 17px; }
  .earpiece { min-height: 23px; }
  .lcd { grid-template-columns: clamp(104px, 30%, 148px) minmax(0, 1fr); border-width: 2px; }
  .menu-heading, .display-heading { min-height: 44px; padding: 6px 7px; }
  .menu-symbol { display: none; }
  #units-category { padding: 3px 2px; }
  .menu-item { min-height: 37px; gap: 4px; padding: 6px 3px; }
  .item-pointer { flex-basis: 5px; }
  .conversion-fields { padding: 9px 8px; }
  .unit-choice { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .display-heading h2 { font-size: 16px; line-height: 1.25; }
  .number-line { flex-direction: column; align-items: stretch; gap: 3px; }
  .number-edit { flex: auto; }
  .number-edit input { font-size: clamp(13px, calc(160cqi / var(--figures)), 42px); }
  .unit-meta { justify-content: space-between; }
  .swap-line { margin: 9px 0; }
  .key-guide { text-align: start; }
}
@media (max-width: 390px) {
  .lcd { grid-template-columns: 104px minmax(0, 1fr); }
  .menu-item { padding-inline: 4px; gap: 0; }
  .item-pointer { display: none; }
  .battery { width: 17px; }
}
</style>
