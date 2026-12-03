export const BOARD_WIDTH = 24
export const BOARD_HEIGHT = 16

export type Direction = 'up' | 'right' | 'down' | 'left'
export interface Cell { x: number; y: number }

export interface SnakeGame {
  body: Cell[] // Head first.
  direction: Direction
  turns: Direction[]
  food: Cell | null
  score: number
  status: 'active' | 'lost' | 'won'
}

const movement: Record<Direction, Cell> = {
  up: { x: 0, y: -1 }, right: { x: 1, y: 0 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 },
}

const opposite: Record<Direction, Direction> = { up: 'down', right: 'left', down: 'up', left: 'right' }

function placeFood(body: Cell[], random: () => number): Cell | null {
  const occupied = new Set(body.map(cell => cell.y * BOARD_WIDTH + cell.x))
  const free: Cell[] = []
  for (let y = 0; y < BOARD_HEIGHT; y++) {
    for (let x = 0; x < BOARD_WIDTH; x++) {
      if (!occupied.has(y * BOARD_WIDTH + x)) free.push({ x, y })
    }
  }
  return free.length ? free[Math.floor(random() * free.length)] : null
}

export function createGame(random = Math.random): SnakeGame {
  const body = Array.from({ length: 4 }, (_, offset) => ({ x: 9 - offset, y: Math.floor(BOARD_HEIGHT / 2) }))
  return { body, direction: 'right', turns: [], food: placeFood(body, random), score: 0, status: 'active' }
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
  const food = growing ? placeFood(body, random) : game.food
  return {
    body, direction, turns: food ? game.turns.slice(1) : [], food,
    score: game.score + (growing ? 1 : 0), status: food ? 'active' : 'won',
  }
}
