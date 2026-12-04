import type { JsonTreeNode } from './jsonTree'

export const mapGeometry = { cardWidth: 164, cardHeight: 54, columnStep: 218, rowStep: 68, margin: 22 }

export function geometryForWidth(width: number) {
  const desktopPair = mapGeometry.margin * 2 + mapGeometry.columnStep + mapGeometry.cardWidth
  if (width >= desktopPair) return mapGeometry
  // Keep the root and one full child readable at the normal font size on phones.
  const margin = 8, gap = 24
  const cardWidth = Math.max(80, Math.min(mapGeometry.cardWidth, Math.floor((width - margin * 2 - gap) / 2)))
  return { ...mapGeometry, cardWidth, columnStep: cardWidth + gap, margin }
}

export interface MapItem {
  id: number
  index: number
  parent: number
  first: number
  last: number
  tone: number
  x: number
  y: number
}

// x is the card's left edge; y is its vertical center. All indices refer to visible preorder.
export function layoutJsonMap(nodes: JsonTreeNode[], ids: number[], geometry = mapGeometry) {
  const { cardWidth, cardHeight, columnStep, rowStep, margin } = geometry
  const items: MapItem[] = []
  const columns: MapItem[][] = []
  const byId = new Map<number, MapItem>()
  const ancestors: number[] = []
  let leaves = 0, rootChildren = 0
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i], depth = nodes[id].depth
    const parent = depth ? ancestors[depth - 1] : -1
    ancestors[depth] = i
    const tone = depth === 1 ? rootChildren++ % 4 : parent < 0 ? 0 : items[parent].tone
    const item = { id, index: i, parent, first: -1, last: -1, tone, x: margin + depth * columnStep, y: 0 }
    if (parent >= 0) {
      if (items[parent].first < 0) items[parent].first = i
      items[parent].last = i
    }
    if (i + 1 === ids.length || nodes[ids[i + 1]].depth <= depth) {
      item.y = margin + cardHeight / 2 + leaves++ * rowStep
    }
    items.push(item)
    byId.set(id, item)
    const column = columns[depth] ??= []
    column.push(item)
  }
  for (let i = items.length - 1; i >= 0; i--) {
    const item = items[i]
    if (item.first >= 0) item.y = (items[item.first].y + items[item.last].y) / 2
  }
  return {
    items, columns, byId, geometry,
    width: margin * 2 + cardWidth + Math.max(0, columns.length - 1) * columnStep,
    height: margin * 2 + cardHeight + Math.max(0, leaves - 1) * rowStep,
  }
}

export type MapLayout = ReturnType<typeof layoutJsonMap>
export interface MapBounds { left: number; top: number; right: number; bottom: number }

function lowerBound(column: MapItem[], y: number, bottom: (item: MapItem) => number) {
  let low = 0, high = column.length
  while (low < high) {
    const mid = (low + high) >>> 1
    if (bottom(column[mid]) < y) low = mid + 1
    else high = mid
  }
  return low
}

// Siblings share a trunk. Even if tens of thousands of children are far offscreen,
// only a single clipped vertical segment passes through the current viewport.
export function windowJsonMap(layout: MapLayout, bounds: MapBounds) {
  const cards: MapItem[] = []
  const stems: { id: number; path: string }[] = []
  const twigs: { from: number; to: number; path: string }[] = []
  const { items, columns } = layout
  const { cardWidth, cardHeight, columnStep, margin } = layout.geometry
  const start = Math.max(0, Math.floor((bounds.left - margin - columnStep) / columnStep))
  const end = Math.min(columns.length - 1, Math.ceil((bounds.right - margin) / columnStep))
  const bottomY = (item: MapItem) => item.last < 0 ? item.y : items[item.last].y
  const centerY = (item: MapItem) => item.y
  for (let depth = start; depth <= end; depth++) {
    const column = columns[depth]
    for (let i = lowerBound(column, bounds.top - cardHeight / 2, centerY); i < column.length; i++) {
      const item = column[i]
      if (item.y > bounds.bottom + cardHeight / 2) break
      if (item.x <= bounds.right && item.x + cardWidth >= bounds.left) cards.push(item)
      if (item.parent < 0) continue
      const midX = item.x - (columnStep - cardWidth) / 2
      if (item.x >= bounds.left && midX <= bounds.right) {
        twigs.push({ from: items[item.parent].id, to: item.id, path: `M${midX} ${item.y}H${item.x}` })
      }
    }
    for (let i = lowerBound(column, bounds.top, bottomY); i < column.length; i++) {
      const item = column[i]
      const top = item.first < 0 ? item.y : items[item.first].y
      if (top > bounds.bottom) break
      if (item.first < 0) continue
      const from = item.x + cardWidth, mid = from + (columnStep - cardWidth) / 2
      if (from > bounds.right || mid < bounds.left) continue
      const stem = item.y >= bounds.top && item.y <= bounds.bottom ? `M${from} ${item.y}H${mid}` : ''
      stems.push({ id: item.id, path: stem + `M${mid} ${Math.max(top, bounds.top)}V${Math.min(bottomY(item), bounds.bottom)}` })
    }
  }
  return { cards, stems, twigs }
}
