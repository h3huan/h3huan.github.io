<template>
  <section id="snake-leaderboard" aria-labelledby="snake-leaderboard-title">
    <h2 id="snake-leaderboard-title">{{ t('snake.leaderboard') }}</h2>
    <div role="status">
      <p v-if="isNewRecord" id="snake-record">
        {{ t('snake.newRecord') }} · {{ t('snake.master') }}
      </p>
    </div>
    <table v-if="records.length" aria-labelledby="snake-leaderboard-title">
      <thead><tr>
        <th scope="col">{{ t('snake.rank') }}</th>
        <th scope="col">{{ t('snake.score') }}</th>
        <th scope="col">{{ t('snake.speed') }}</th>
      </tr></thead>
      <tbody>
        <tr v-for="(record, index) in records" :key="record.id" class="snake-record-row">
          <th scope="row">
            {{ index + 1 }}
            <span v-if="index === 0" class="master">{{ t('snake.master') }}</span>
          </th>
          <td class="snake-record-score">{{ record.score }}</td>
          <td class="snake-record-level">{{ record.level }}</td>
        </tr>
      </tbody>
    </table>
    <p v-else class="empty">{{ t('snake.noScores') }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { useSiteLanguage } from '../i18n/useSiteLanguage'
import { bestThree, decodeRecords, snakeRecordsKey, type SnakeRecord } from '../utils/snakeRecords'

const props = defineProps<{ score: number; level: number; roundId: string }>()
const emit = defineEmits<{ 'record-change': [isNewRecord: boolean] }>()
const { t } = useSiteLanguage()
const records = ref<SnakeRecord[]>([])
const recordRound = ref('')
const isNewRecord = computed(() => Boolean(recordRound.value)
  && recordRound.value === props.roundId && records.value[0]?.id === props.roundId)

function readStored() {
  try { return localStorage.getItem(snakeRecordsKey) } catch { return null }
}

function save(entries: SnakeRecord[], stored: string | null) {
  records.value = entries
  const json = JSON.stringify(entries)
  if (json !== stored) {
    try { localStorage.setItem(snakeRecordsKey, json) } catch { /* Keep this session's scores in memory. */ }
  }
}

function update() {
  const { roundId, score, level } = props
  if (recordRound.value !== roundId) recordRound.value = ''
  if (!roundId || score <= 0) return
  const stored = readStored()
  const current = bestThree([...records.value, ...decodeRecords(stored)])
  if (score > (current[0]?.score ?? 0)) recordRound.value = roundId
  // Preserve the order of scores reached within the same millisecond on this device.
  const reachedAt = Math.max(Date.now(), ...current.map(record => record.reachedAt + 1))
  save(bestThree([...current, { id: roundId, score, level, reachedAt }]), stored)
}

function sync(event: StorageEvent) {
  if (event.key !== snakeRecordsKey && event.key !== null) return
  const stored = readStored()
  if (event.newValue === null) {
    records.value = decodeRecords(stored)
    recordRound.value = ''
    return
  }
  // Two games may score at once. The event and current storage can contain different rounds.
  save(bestThree([...records.value, ...decodeRecords(event.newValue), ...decodeRecords(stored)]), stored)
}

onMounted(() => {
  records.value = decodeRecords(readStored())
  window.addEventListener('storage', sync)
  watch(() => [props.roundId, props.score, props.level], update, { immediate: true })
  watch(isNewRecord, value => emit('record-change', value), { immediate: true })
})
onBeforeUnmount(() => window.removeEventListener('storage', sync))
</script>

<style scoped>
#snake-leaderboard { margin-top: 20px; padding-top: 16px; border-top: 1px solid var(--rule); }
#snake-leaderboard h2 { margin: 0; font-size: 15px; line-height: 1.4; font-weight: 650; }
#snake-leaderboard table { width: 100%; margin-top: 9px; border-collapse: collapse; font-size: 14px; font-variant-numeric: tabular-nums; }
#snake-leaderboard th, #snake-leaderboard td { padding: 5px 4px; text-align: end; overflow-wrap: anywhere; }
#snake-leaderboard th:first-child { text-align: start; padding-inline-start: 0; }
#snake-leaderboard thead th { color: var(--muted); font-weight: 500; }
#snake-leaderboard tbody tr { border-top: 1px solid var(--rule); }
.master { display: inline-block; margin-inline-start: 3px; color: #3f5c31; font-size: .9em; }
#snake-leaderboard #snake-record { margin-top: 7px; color: #3f5c31; font-weight: 650; font-size: 14px; }
#snake-leaderboard .empty { margin-top: 6px; color: var(--muted); font-size: 14px; }
</style>
