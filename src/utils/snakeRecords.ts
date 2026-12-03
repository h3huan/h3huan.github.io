export interface SnakeRecord {
  id: string
  score: number
  level: number
  reachedAt: number
}

export const snakeRecordsKey = 'petitool-snake-leaderboard-v1'

function isRecord(entry: unknown): entry is SnakeRecord {
  if (typeof entry !== 'object' || entry === null) return false
  const { id, score, level, reachedAt } = entry as Partial<SnakeRecord>
  return typeof id === 'string' && id.length > 0 && id.length <= 200
    && typeof score === 'number' && Number.isSafeInteger(score) && score > 0
    && typeof level === 'number' && Number.isInteger(level) && level >= 1 && level <= 9
    && typeof reachedAt === 'number' && Number.isSafeInteger(reachedAt) && reachedAt >= 0
}

function compareRecords(a: SnakeRecord, b: SnakeRecord) {
  const difference = b.score - a.score || a.reachedAt - b.reachedAt
  if (difference || a.id === b.id) return difference
  return a.id < b.id ? -1 : 1
}

export function bestThree(records: SnakeRecord[]): SnakeRecord[] {
  const rounds = new Map<string, SnakeRecord>()
  for (const record of records) {
    const previous = rounds.get(record.id)
    if (!previous || compareRecords(record, previous) < 0) rounds.set(record.id, record)
  }
  return [...rounds.values()].sort(compareRecords).slice(0, 3)
}

export function decodeRecords(raw: string | null): SnakeRecord[] {
  if (!raw) return []
  try {
    const entries: unknown = JSON.parse(raw)
    return Array.isArray(entries) ? bestThree(entries.filter(isRecord)) : []
  } catch {
    return []
  }
}
