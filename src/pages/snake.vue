<template>
  <div class="tool-shell snake-page">
    <div class="tool-frame">
      <nav class="tool-crumb" :aria-label="t('breadcrumb')">
        <NuxtLink :to="link('home') + '#games'">← {{ t('gamesHeading') }}</NuxtLink>
      </nav>

      <div class="game-layout">
        <header class="game-intro">
          <h1>{{ t('snake.title') }}</h1>
          <p>{{ t('snake.summary') }}</p>
        </header>

        <SnakeDisplayMode class="tabletop">
          <section id="snake-game" ref="handset" class="handset" :data-state="phase" :aria-label="t('snake.title')">
            <div class="earpiece" aria-hidden="true"><i></i><i></i><i></i></div>
            <div class="bezel">
              <div class="glass">
                <div class="scorebar">
                  <div>{{ t('snake.score') }} <output id="snake-score">{{ game.score }}</output></div>
                  <span v-if="isRecord" id="snake-record-name">{{ t('snake.master') }}</span>
                  <span v-else class="hud-speed">{{ t('snake.speed') }} {{ phase === 'ready' ? selectedLevel : game.level }}</span>
                  <span v-if="game.bonus" id="snake-bonus-countdown">
                    <i class="mini-egg" aria-hidden="true"></i>
                    <span class="sr-only">{{ t('snake.remaining') }} </span>{{ game.bonus.remaining }}
                  </span>
                  <i v-else class="battery" aria-hidden="true"></i>
                </div>
                <div id="snake-board" ref="board" role="group" tabindex="0"
                  :aria-label="t('snake.board')" aria-describedby="snake-keys"
                  :style="{ '--columns': BOARD_WIDTH, '--rows': BOARD_HEIGHT }">
                  <i v-for="(cell, i) in game.body" :id="i === 0 ? 'snake-head' : undefined"
                    :key="cell.y * BOARD_WIDTH + cell.x" class="snake-segment" :class="{ head: i === 0 }"
                    :data-x="cell.x" :data-y="cell.y" :data-direction="i === 0 ? game.direction : undefined"
                    :style="{ gridColumn: cell.x + 1, gridRow: cell.y + 1 }" aria-hidden="true"></i>
                  <i v-if="game.food" id="snake-food" :data-x="game.food.x" :data-y="game.food.y"
                    :style="{ gridColumn: game.food.x + 1, gridRow: game.food.y + 1 }" aria-hidden="true"></i>
                  <i v-if="game.bonus" id="snake-bonus" role="img" :aria-label="t('snake.bonus')"
                    :data-x="game.bonus.x" :data-y="game.bonus.y" :data-remaining="game.bonus.remaining"
                    :style="{ gridColumn: (game.bonus.x + 1) + ' / span 2', gridRow: game.bonus.y + 1 }"></i>
                  <div id="snake-status" role="status" aria-live="polite">
                    <span v-if="statusKey">{{ t(statusKey) }}</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="key-panel">
              <div class="action-keys">
                <label class="speed-setting" for="snake-speed">
                  <span>{{ t(phase === 'paused' || phase === 'running' ? 'snake.nextSpeed' : 'snake.speed') }}</span>
                  <select id="snake-speed" v-model.number="selectedLevel" @focus="pause" @change="saveSpeed">
                    <option v-for="level in STEP_MS.length" :key="level" :value="level">{{ level }}</option>
                  </select>
                </label>
                <button id="snake-action" class="action-key" type="button" @click="activate">{{ t(actionKey) }}</button>
                <button v-if="phase === 'running' || phase === 'paused'" id="snake-restart" class="restart-key"
                  type="button" @click="start">{{ t('snake.restart') }}</button>
              </div>
              <div class="direction-pad">
                <button v-for="direction in directions" :id="'snake-' + direction" :key="direction"
                  :class="'pad-' + direction" type="button" :aria-label="t(`snake.${direction}`)"
                  :disabled="phase !== 'running' && phase !== 'ready'" @click="padClick($event, direction)">
                  <i aria-hidden="true"></i>
                </button>
              </div>
            </div>
          </section>
          <p id="snake-keys">{{ t('snake.controls') }}</p>
        </SnakeDisplayMode>

        <section class="game-guide" aria-labelledby="snake-guide-title">
          <h2 id="snake-guide-title">{{ t('guide') }}</h2>
          <p>{{ t('snake.guide') }}</p>
          <p>{{ t('snake.scoring') }}</p>
          <p>{{ t('snake.detail') }}</p>
          <SnakeLeaderboard :score="game.score" :level="game.level" :round-id="roundId" @record-change="isRecord = $event" />
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { useSiteLanguage } from '../i18n/useSiteLanguage'
import { advanceGame, BOARD_HEIGHT, BOARD_WIDTH, createGame, queueTurn, STEP_MS, type Direction } from '../utils/snakeGame'
import '../assets/styles/lcd-fonts.css'

const { t, link } = useSiteLanguage()
const directions = ['up', 'left', 'down', 'right'] as const
const handset = ref<HTMLElement | null>(null)
const board = ref<HTMLElement | null>(null)
// The static page and first client render show the same board. New rounds use random food.
const game = shallowRef(createGame(() => 0.68))
const selectedLevel = ref(1)
const roundId = ref('')
const isRecord = ref(false)
const speedKey = 'petitool-snake-speed'
const mode = ref<'ready' | 'running' | 'paused'>('ready')
const phase = computed(() => game.value.status === 'active' ? mode.value : game.value.status)
const statusKey = computed(() => ({
  ready: 'snake.ready', paused: 'snake.paused', lost: 'snake.over', won: 'snake.won', running: null,
} as const)[phase.value])
const actionKey = computed(() => ({
  ready: 'snake.start', running: 'snake.pause', paused: 'snake.resume', lost: 'snake.restart', won: 'snake.restart',
} as const)[phase.value])
let timer: number | undefined

function stopClock() {
  window.clearTimeout(timer)
  timer = undefined
}

function scheduleTick() {
  const delay = STEP_MS[game.value.level - 1]
  timer = window.setTimeout(() => {
    game.value = advanceGame(game.value)
    if (phase.value === 'running') scheduleTick()
    else timer = undefined
  }, delay)
}

function run() {
  stopClock()
  mode.value = 'running'
  board.value?.focus({ preventScroll: true })
  scheduleTick()
}

function start() {
  roundId.value = globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
  game.value = createGame(Math.random, selectedLevel.value)
  run()
}

function saveSpeed() {
  try { localStorage.setItem(speedKey, String(selectedLevel.value)) } catch { /* The selection remains active in this page. */ }
}

function pause() {
  if (phase.value !== 'running') return
  stopClock()
  mode.value = 'paused'
}

function activate() {
  if (phase.value === 'running') pause()
  else if (phase.value === 'paused') run()
  else start()
}

function steer(direction: Direction) {
  if (phase.value === 'ready') start()
  if (phase.value === 'running') game.value = queueTurn(game.value, direction)
}

function padClick(event: MouseEvent, direction: Direction) {
  steer(direction)
  // Return pointer users to the board so Space pauses after using a direction button.
  if (event.detail > 0) board.value?.focus({ preventScroll: true })
}

const keys: Record<string, Direction | undefined> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right',
  KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
}

function keyboard(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return
  const target = event.target
  if (!(target instanceof HTMLElement)) return
  if (target !== document.body && target !== document.documentElement && !handset.value?.contains(target)) return
  if (target.isContentEditable || target.closest('input, textarea, select, a, summary')) return
  if (event.key === ' ' || event.code === 'Space') {
    if (target.closest('button')) return
    event.preventDefault()
    if (!event.repeat) activate()
    return
  }
  const direction = keys[event.key] ?? keys[event.key.toLowerCase()] ?? keys[event.code]
  if (!direction || (phase.value !== 'running' && phase.value !== 'ready')) return
  event.preventDefault()
  if (!event.repeat) steer(direction)
}

function pageVisibility() { if (document.hidden) pause() }

onMounted(() => {
  try {
    const savedLevel = Number(localStorage.getItem(speedKey))
    if (Number.isInteger(savedLevel) && savedLevel >= 1 && savedLevel <= STEP_MS.length) selectedLevel.value = savedLevel
  } catch { /* Keep the default speed if storage is unavailable. */ }
  document.addEventListener('keydown', keyboard)
  document.addEventListener('visibilitychange', pageVisibility)
  window.addEventListener('blur', pause)
  window.addEventListener('pagehide', pause)
})
onBeforeUnmount(() => {
  stopClock()
  document.removeEventListener('keydown', keyboard)
  document.removeEventListener('visibilitychange', pageVisibility)
  window.removeEventListener('blur', pause)
  window.removeEventListener('pagehide', pause)
})
</script>

<style src="../assets/styles/tools.css"></style>
<style scoped>
.game-layout {
  display: grid; grid-template-columns: minmax(0, 0.8fr) minmax(340px, 1.2fr);
  grid-template-areas: 'intro console' 'guide console'; align-items: center;
  gap: 26px clamp(28px, 6vw, 84px); margin-block: 22px 12px;
}
.game-intro { grid-area: intro; align-self: end; }
.game-intro h1 { font-size: clamp(36px, 4.8vw, 68px); font-weight: 650; letter-spacing: -.055em; line-height: 1.08; text-wrap: balance; }
.game-intro p { color: var(--muted); margin-top: 15px; max-width: 40ch; font-size: clamp(15px, 1.32vw, 18px); }
.game-guide { grid-area: guide; align-self: start; max-width: 43ch; border-top: 1px solid var(--rule); padding-top: 17px; }
.game-guide h2 { font-size: 15px; line-height: 1.4; font-weight: 650; }
.game-guide p { margin-top: 7px; color: var(--muted); font-size: 14px; }
.tabletop {
  grid-area: console; display: grid; justify-items: center; min-width: 0;
  padding: clamp(18px, 3.3vw, 40px) clamp(12px, 3vw, 36px) 16px;
  border: 1px solid #d5d8ce; border-radius: 16px;
  background: radial-gradient(#bfc4b5 .8px, transparent 1px) 6px 6px / 12px 12px, #f1f2e9;
}
.handset {
  --matrix: 'Petitool LCD Text', monospace;
  --pixel-ink: #25341e; --screen-green: #b9cb98;
  width: min(100%, 414px); min-width: 0; padding: 0 clamp(12px, 3.2vw, 32px) 19px;
  border: 2px solid #1f282d; border-radius: 24% 24% 16% 16% / 9% 9% 10% 10%;
  background: linear-gradient(112deg,#56616a 0,#394750 26%,#304049 61%,#243139 100%);
  box-shadow: inset 2px 3px 0 #75828a, inset -3px -4px 0 #20292f, 0 8px 0 -4px #a6ab9e, 0 13px 16px -9px #6f7569;
}
.handset:lang(ja) { --matrix: 'Petitool LCD Text JP', 'Petitool LCD Text', monospace; }
.earpiece { display: flex; justify-content: center; align-items: center; gap: 5px; height: clamp(25px, 3.3vw, 43px); }
.earpiece i { width: 15px; height: 4px; background: #172126; box-shadow: 0 1px #6b767b; border-radius: 3px; }
.bezel { padding: clamp(6px, .85vw, 10px); border: 1px solid #1b2528; border-bottom-color: #7a8687; background: #212b2d; border-radius: 8px 8px 14px 14px; }
.glass {
  padding: 5px 7px 8px; background: radial-gradient(#7c8f6940 .6px, transparent .8px) 0 0 / 3px 3px, var(--screen-green);
  color: var(--pixel-ink); border-radius: 3px; box-shadow: inset 1px 2px 4px #778a69;
  font: 16px/1.2 var(--matrix);
}
.scorebar { display: flex; align-items: center; justify-content: space-between; min-height: 29px; padding: 0 4px 3px; overflow-wrap: anywhere; }
.hud-speed, #snake-record-name { margin-inline: 4px; font-size: 14px; text-align: center; }
#snake-bonus-countdown { display: inline-flex; align-items: center; gap: 3px; white-space: nowrap; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
#snake-score { margin-inline-start: 4px; font: 18px/1 'Petitool LCD', monospace; }
.battery { position: relative; margin-inline-end: 2px; width: 21px; height: 10px; border: 2px solid currentColor; }
.battery::before { content: ''; position: absolute; inset: 1px; background: repeating-linear-gradient(90deg,currentColor 0 3px,transparent 3px 4px); }
.battery::after { content: ''; position: absolute; top: 1px; left: 100%; width: 4px; height: 4px; background: currentColor; }
#snake-board {
  position: relative; display: grid; grid-template: repeat(var(--rows), 1fr) / repeat(var(--columns), 1fr);
  aspect-ratio: var(--columns) / var(--rows); border: 2px solid var(--pixel-ink);
  background-image: linear-gradient(to right,#374c2620 1px,transparent 1px),linear-gradient(to bottom,#374c2620 1px,transparent 1px);
  background-size: calc(100% / var(--columns)) calc(100% / var(--rows));
}
#snake-board:focus-visible { outline: 1px dashed var(--pixel-ink); outline-offset: 2px; }
.snake-segment, #snake-food { position: relative; min-width: 0; min-height: 0; }
.snake-segment::before {
  content: ''; position: absolute; inset: 6%; background: var(--pixel-ink);
  clip-path: polygon(0 18%,18% 18%,18% 0,82% 0,82% 18%,100% 18%,100% 82%,82% 82%,82% 100%,18% 100%,18% 82%,0 82%);
}
.head::before { inset: 0; }
.head::after { content: ''; position: absolute; top: 22%; right: 20%; width: 21%; height: 21%; background: var(--screen-green); }
.head[data-direction='down'] { transform: rotate(90deg); }
.head[data-direction='left'] { transform: rotate(180deg); }
.head[data-direction='up'] { transform: rotate(270deg); }
#snake-food::before {
  content: ''; position: absolute; inset: 2%; background: var(--pixel-ink);
  clip-path: polygon(44% 0,70% 0,70% 16%,57% 16%,57% 28%,84% 28%,84% 40%,100% 40%,100% 72%,85% 72%,85% 86%,72% 86%,72% 100%,28% 100%,28% 86%,15% 86%,15% 72%,0 72%,0 40%,15% 40%,15% 28%,44% 28%);
}
#snake-food::after { content: ''; position: absolute; left: 25%; top: 43%; width: 19%; height: 21%; background: var(--screen-green); }
#snake-bonus, .mini-egg {
  position: relative; background: var(--pixel-ink);
  clip-path: polygon(0 35%,8% 35%,8% 18%,24% 18%,24% 4%,57% 4%,57% 14%,73% 14%,73% 24%,87% 24%,87% 36%,100% 36%,100% 68%,90% 68%,90% 80%,73% 80%,73% 92%,26% 92%,26% 84%,11% 84%,11% 71%,0 71%);
}
#snake-bonus::after, .mini-egg::after {
  content: ''; position: absolute; inset: 12% 10%;
  background:
    linear-gradient(var(--screen-green) 0 0) 12% 23% / 24% 24% no-repeat,
    linear-gradient(var(--screen-green) 0 0) 47% 61% / 16% 28% no-repeat,
    linear-gradient(var(--screen-green) 0 0) 83% 42% / 13% 20% no-repeat;
}
.mini-egg { width: 16px; height: 10px; }
#snake-status {
  position: absolute; inset: 12% 3% auto; display: flex; justify-content: center;
  pointer-events: none; text-align: center; overflow-wrap: anywhere;
}
#snake-status span { padding: 4px 8px; color: var(--screen-green); background: var(--pixel-ink); }
.key-panel { display: flex; align-items: center; justify-content: space-around; flex-wrap: wrap; gap: 12px 14px; margin-top: 13px; }
.action-keys { display: grid; align-content: center; grid-template-rows: auto auto; gap: 4px; min-width: 0; max-width: 100%; }
.speed-setting { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 3px 6px; max-width: 140px; color: #f3f2df; font: 15px/1.1 var(--matrix); }
.speed-setting select { min-width: 42px; min-height: 30px; border: 1px solid #202b26; border-radius: 4px; padding: 2px 4px; color: #26342d; background: #d7dcc7; font: inherit; }
.key-panel button { touch-action: manipulation; font: 15px/1.2 var(--matrix); }
.key-panel button:focus-visible { outline: 2px solid white; outline-offset: 2px; }
.action-key, .direction-pad button {
  border: 1px solid #222d31; background: linear-gradient(150deg,#f4f1dd,#c8cbba 65%,#aeb6a6);
  color: #26342d; box-shadow: inset 1px 2px #fffbed, inset -1px -2px #a1aa9b, 0 2px #192329;
}
.action-key { min-width: 70px; min-height: 44px; max-width: 100%; padding: 6px 12px; border-radius: 15px 15px 18px 18px; overflow-wrap: anywhere; }
.restart-key { min-height: 34px; border: 0; color: #f3f2df; background: transparent; padding: 4px; overflow-wrap: anywhere; }
.restart-key:hover { text-decoration: underline; }
.direction-pad { display: grid; grid-template: repeat(2, 44px) / repeat(3, 44px); gap: 3px; flex: none; }
.direction-pad button { display: grid; place-items: center; border-radius: 35%; padding: 0; }
.pad-up { grid-area: 1 / 2; }
.pad-left { grid-area: 2 / 1; }
.pad-down { grid-area: 2 / 2; }
.pad-right { grid-area: 2 / 3; }
.direction-pad button i { width: 14px; height: 10px; background: currentColor; clip-path: polygon(42% 0,58% 0,58% 20%,72% 20%,72% 40%,86% 40%,86% 60%,100% 60%,100% 100%,0 100%,0 60%,14% 60%,14% 40%,28% 40%,28% 20%,42% 20%); }
.pad-right i { transform: rotate(90deg); }
.pad-down i { transform: rotate(180deg); }
.pad-left i { transform: rotate(270deg); }
.key-panel button:enabled:active { transform: translateY(2px); }
#snake-keys { margin-top: 18px; max-width: 45ch; text-align: center; color: #52584c; font-size: 13px; }
@media (max-width: 710px) {
  .game-layout { grid-template-columns: minmax(0,1fr); grid-template-areas: 'intro' 'console' 'guide'; gap: 18px; }
  .game-intro p { max-width: 68ch; margin-top: 7px; }
  .game-guide { max-width: none; }
  .tabletop { padding-top: 18px; }
}
@media (max-width: 390px) {
  .tabletop { padding: 12px 8px; }
  .handset { padding-inline: 10px; }
  .key-panel { justify-content: space-between; gap: 8px; }
  .action-keys { flex: 1; }
}
</style>
