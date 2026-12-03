export const BOARD_WIDTH = 24
export const BOARD_HEIGHT = 16
// Nokia 3310 v6.07 movement periods (ms) and bonus rules are documented in the firmware replays:
// https://github.com/zcag/pal-games/blob/a1b2399a1c0f10f03ce4d06912a6a4c0d2512106/snake/README.md#L27-L39
export const STEP_MS = [656, 480, 376, 296, 224, 176, 136, 104, 88] as const
export const BONUS_LIFE = 20

export type Direction = 'up' | 'right' | 'down' | 'left'
export interface Cell { x: number; y: number }
interface BonusEgg extends Cell { remaining: number }

export interface SnakeGame {
  body: Cell[] // Head first.
  direction: Direction
  turns: Direction[]
  food: Cell | null
  level: number
  bonus: BonusEgg | null
  foodSinceBonus: number
  score: number
  status: 'active' | 'lost' | 'won'
}

const movement: Record<Direction, Cell> = {
  up: { x: 0, y: -1 }, right: { x: 1, y: 0 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 },
}

const opposite: Record<Direction, Direction> = { up: 'down', right: 'left', down: 'up', left: 'right' }

function placeItem(occupiedCells: Cell[], random: () => number, width: 1 | 2 = 1): Cell | null {
  const occupied = new Set(occupiedCells.map(cell => cell.y * BOARD_WIDTH + cell.x))
  const free: Cell[] = []
  for (let y = 0; y < BOARD_HEIGHT; y++) {
    for (let x = 0; x <= BOARD_WIDTH - width; x++) {
      const index = y * BOARD_WIDTH + x
      if (!occupied.has(index) && (width === 1 || !occupied.has(index + 1))) free.push({ x, y })
    }
  }
  return free.length ? free[Math.floor(random() * free.length)] : null
}

export function createGame(random = Math.random, level = 1): SnakeGame {
  const body = Array.from({ length: 4 }, (_, offset) => ({ x: 9 - offset, y: Math.floor(BOARD_HEIGHT / 2) }))
  return {
    body, direction: 'right', turns: [], food: placeItem(body, random),
    level: Number.isInteger(level) && level >= 1 && level <= STEP_MS.length ? level : 1,
    bonus: null, foodSinceBonus: 0, score: 0, status: 'active',
  }
}

export function queueTurn(game: SnakeGame, next: Direction): SnakeGame {
  if (game.status !== 'active' || game.turns.length >= 2) return game
  const previous = game.turns[game.turns.length - 1] ?? game.direction
  if (next === previous || next === opposite[previous]) return game
  return { ...game, turns: [...game.turns, next] }
}

export function advanceGame(game: SnakeGame, random = Math.random): SnakeGame {
  if (game.status !== 'active') return game
  const direction = game.turns[0] ?? game.direction
  const delta = movement[direction]
  const head = { x: game.body[0].x + delta.x, y: game.body[0].y + delta.y }
  const growing = game.food?.x === head.x && game.food.y === head.y
  // On a regular step the tail vacates its cell before the new head arrives.
  const remainingBody = growing ? game.body : game.body.slice(0, -1)
  if (head.x < 0 || head.x >= BOARD_WIDTH || head.y < 0 || head.y >= BOARD_HEIGHT
    || remainingBody.some(cell => cell.x === head.x && cell.y === head.y)) {
    return { ...game, direction, turns: [], status: 'lost' }
  }

  const body = [head, ...remainingBody]
  let { food, bonus, score, foodSinceBonus } = game
  if (bonus) {
    if (head.y === bonus.y && (head.x === bonus.x || head.x === bonus.x + 1)) {
      score += 5 * game.level + 5 + 2 * bonus.remaining
      bonus = null
    } else {
      bonus = bonus.remaining === 1 ? null : { ...bonus, remaining: bonus.remaining - 1 }
    }
  }
  if (growing) {
    score += game.level
    if (bonus) {
      food = placeItem([...body, bonus, { x: bonus.x + 1, y: bonus.y }], random)
      // Near a full board, regular food takes priority over the two bonus cells.
      if (!food) {
        bonus = null
        food = placeItem(body, random)
      }
    } else {
      food = placeItem(body, random)
      foodSinceBonus++
      if (foodSinceBonus === 5) {
        foodSinceBonus = 0
        const location = food && placeItem([...body, food], random, 2)
        if (location) bonus = { ...location, remaining: BONUS_LIFE }
      }
    }
  }
  return {
    body, direction, turns: food ? game.turns.slice(1) : [], food,
    level: game.level, bonus, foodSinceBonus, score, status: food ? 'active' : 'won',
  }
}
