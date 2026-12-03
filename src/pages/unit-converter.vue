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
                    <select :id="`units-${side}-unit`" v-model="unitIds[side]" :aria-labelledby="`units-${side}-label`">
                      <option v-for="unit in category.units" :key="unit.id" :value="unit.id">{{ unitLabel(unit, language.tag) }}</option>
                    </select>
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
.unit-converter {
  --lcd-ink: #242e1c;
  --lcd-glass: #b8c89a;
  --lcd-line: #758568;
  --lcd-bright: #d3dfb8;
  color: var(--lcd-ink);
}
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
  border-bottom: 2px solid var(--lcd-ink); font-weight: 750; line-height: 1.2; overflow-wrap: anywhere;
}
.menu-heading { font-size: 13px; }
.menu-symbol { flex: none; width: 12px; height: 10px; background: repeating-linear-gradient(var(--lcd-ink) 0 2px,transparent 2px 4px); }
#units-category { padding: 6px 5px; }
.menu-item {
  display: flex; align-items: center; gap: 7px; width: 100%; min-height: 36px; padding: 6px 8px;
  border: 0; border-radius: 0; text-align: start; overflow-wrap: anywhere; hyphens: auto;
  background: transparent; color: inherit; font-size: 14px; line-height: 1.2;
}
.menu-item[aria-selected='true'] { background: var(--lcd-ink); color: var(--lcd-bright); font-weight: 700; }
.item-pointer { flex: 0 0 7px; height: 9px; color: transparent; background: currentColor;
  clip-path: polygon(0 0,35% 0,35% 20%,65% 20%,65% 35%,100% 35%,100% 65%,65% 65%,65% 80%,35% 80%,35% 100%,0 100%); }
.menu-item[aria-selected='true'] .item-pointer { color: inherit; }
.menu-item:hover:not([aria-selected='true']) { background-color: rgba(66, 83, 44, .14); }
#units-category:focus-within .menu-item[aria-selected='true']:not(:focus) { background: transparent; color: var(--lcd-ink); }
#units-category .menu-item:focus-visible {
  background: var(--lcd-ink); color: var(--lcd-bright); outline: 1px dashed currentColor; outline-offset: -3px;
}
.display-heading { justify-content: space-between; padding-inline: clamp(12px, 2vw, 24px); }
.display-heading h2 { margin: 0; font-size: clamp(16px, 2vw, 23px); line-height: 1.2; font-weight: 750; }
.battery { flex: none; position: relative; width: 23px; height: 11px; margin-right: 3px; border: 2px solid currentColor; }
.battery::before { content: ''; position: absolute; inset: 1px; background: repeating-linear-gradient(90deg,currentColor 0 3px,transparent 3px 4px); }
.battery::after { content: ''; position: absolute; top: 1px; left: 100%; width: 4px; height: 5px; background: currentColor; }
.conversion-fields { padding: clamp(14px, 2.5vw, 32px); }
.unit-choice { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; justify-content: space-between; }
.unit-choice label { font-size: 14px; font-weight: 700; }
.unit-converter .unit-choice select {
  max-width: 100%; min-width: 0; min-height: 36px; border: 1px solid var(--lcd-line); border-radius: 2px;
  padding: 4px 6px; background-color: var(--lcd-bright); color: var(--lcd-ink); font-size: 15px;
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
.unit-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; font: 700 14px/1.3 var(--mono); }
.lcd-key {
  display: inline-grid; place-items: center; min-width: 42px; min-height: 36px;
  border: 1px solid var(--lcd-ink); border-bottom-width: 3px; border-radius: 4px;
  padding: 0 10px; background: var(--lcd-bright); color: var(--lcd-ink); font: bold 21px/1 monospace;
}
.lcd-key:active { border-bottom-width: 1px; background: var(--lcd-ink); color: var(--lcd-bright); }
.swap-line { display: flex; align-items: center; justify-content: center; gap: 9px; margin: 13px 0; }
.swap-line::before, .swap-line::after { content: ''; flex: 1; border-top: 2px dotted var(--lcd-line); }
.unit-converter :is(.lcd-key, select, input):focus-visible { outline: 2px solid var(--lcd-ink); outline-offset: 2px; }
.lcd-error { margin-top: 12px; border-left: 3px solid currentColor; padding-left: 8px; font-size: 14px; font-weight: 650; }
.key-guide { margin: 0; padding: 9px 3px 12px; color: #e2e8da; font-size: 12px; line-height: 1.45; text-align: center; }
.screen-reader { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 650px) {
  .phone-case { padding-inline: 7px; border-radius: 17px; }
  .earpiece { min-height: 23px; }
  .lcd { grid-template-columns: clamp(90px, 30%, 148px) minmax(0, 1fr); border-width: 2px; }
  .menu-heading, .display-heading { min-height: 44px; padding: 6px 7px; }
  .menu-symbol { display: none; }
  #units-category { padding: 3px 2px; }
  .menu-item { min-height: 37px; gap: 4px; padding: 6px 3px; font-size: 13px; }
  .item-pointer { flex-basis: 5px; }
  .conversion-fields { padding: 9px 8px; }
  .unit-choice { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; }
  .unit-converter .unit-choice select { width: 100%; font-size: 16px; }
  .number-line { flex-direction: column; align-items: stretch; gap: 3px; }
  .number-edit { flex: auto; }
  .number-edit input { font-size: clamp(13px, calc(160cqi / var(--figures)), 42px); }
  .unit-meta { justify-content: space-between; }
  .swap-line { margin: 9px 0; }
  .key-guide { text-align: start; }
}
@media (max-width: 390px) {
  .lcd { grid-template-columns: 92px minmax(0, 1fr); }
  .menu-item { font-size: 12px; padding-inline: 4px; gap: 0; }
  .item-pointer { display: none; }
  .menu-heading { font-size: 12px; }
  .battery { width: 17px; }
}
</style>
