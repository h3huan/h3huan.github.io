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
  nextSibling: number
  childCount: number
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
    const item = { id, index: i, parent, first: -1, last: -1, nextSibling: -1,
      childCount: nodes[id].childCount, tone, x: margin + depth * columnStep, y: 0 }
    if (parent >= 0) {
      if (items[parent].first < 0) items[parent].first = i
      else items[items[parent].last].nextSibling = i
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
export interface MapOffset { x: number; y: number }

export function positionedItem(item: MapItem, offsets?: ReadonlyMap<number, MapOffset>): MapItem {
  const offset = offsets?.get(item.id)
  return offset ? { ...item, x: item.x + offset.x, y: item.y + offset.y } : item
}

function lowerBound(column: MapItem[], y: number, bottom: (item: MapItem) => number) {
  let low = 0, high = column.length
  while (low < high) {
    const mid = (low + high) >>> 1
    if (bottom(column[mid]) < y) low = mid + 1
    else high = mid
  }
  return low
}

// Small families have individual curves. Wide ones share a trunk, so a 50,000-item
// array needs only the visible twigs plus one clipped trunk even while dragging.
const individualCurveLimit = 12

export function windowJsonMap(layout: MapLayout, bounds: MapBounds, offsets?: ReadonlyMap<number, MapOffset>) {
  const cards: MapItem[] = []
  const stems: { id: number; path: string }[] = []
  const twigs: { from: number; to: number; path: string }[] = []
  const { items, columns } = layout
  const { cardWidth, cardHeight, columnStep, margin } = layout.geometry
  const start = Math.max(0, Math.floor((bounds.left - margin - columnStep) / columnStep))
  const end = Math.min(columns.length - 1, Math.ceil((bounds.right - margin) / columnStep))
  const bottomY = (item: MapItem) => item.last < 0 ? item.y : items[item.last].y
  const centerY = (item: MapItem) => item.y
  const drawnParents = new Set<number>()

  function addCard(item: MapItem) {
    if (item.x <= bounds.right && item.x + cardWidth >= bounds.left &&
        item.y - cardHeight / 2 <= bounds.bottom && item.y + cardHeight / 2 >= bounds.top) cards.push(item)
  }

  function curve(x1: number, y1: number, x2: number, y2: number, vertical = false) {
    if (Math.max(x1, x2) < bounds.left || Math.min(x1, x2) > bounds.right ||
        Math.max(y1, y2) < bounds.top || Math.min(y1, y2) > bounds.bottom) return ''
    const mid = vertical ? (y1 + y2) / 2 : (x1 + x2) / 2
    const controls = vertical ? `${x1} ${mid} ${x2} ${mid}` : `${mid} ${y1} ${mid} ${y2}`
    return `M${x1} ${y1}C${controls} ${x2} ${y2}`
  }

  function drawParent(base: MapItem) {
    if (base.first < 0 || drawnParents.has(base.id)) return
    drawnParents.add(base.id)
    const parent = positionedItem(base, offsets)
    if (base.childCount <= individualCurveLimit) {
      for (let i = base.first; i >= 0; i = items[i].nextSibling) {
        const child = positionedItem(items[i], offsets)
        const vertical = Math.abs(child.x - parent.x) < cardWidth && Math.abs(child.y - parent.y) >= cardHeight
        let path: string
        if (vertical) {
          const half = child.y >= parent.y ? cardHeight / 2 : -cardHeight / 2
          path = curve(parent.x + cardWidth / 2, parent.y + half, child.x + cardWidth / 2, child.y - half, true)
        } else {
          const rightward = child.x >= parent.x
          path = curve(parent.x + (rightward ? cardWidth : 0), parent.y, child.x + (rightward ? 0 : cardWidth), child.y)
        }
        if (path) twigs.push({ from: base.id, to: child.id, path })
      }
    } else {
      // Keep each child's port on the trunk fixed so dragging one node never moves its siblings.
      const trunkX = base.x + (columnStep + cardWidth) / 2
      const port = parent.x + (parent.x + cardWidth / 2 <= trunkX ? cardWidth : 0)
      let path = curve(port, parent.y, trunkX, base.y)
      const top = Math.max(items[base.first].y, bounds.top)
      const bottom = Math.min(items[base.last].y, bounds.bottom)
      if (trunkX >= bounds.left && trunkX <= bounds.right && top <= bottom) path += `M${trunkX} ${top}V${bottom}`
      if (path) stems.push({ id: base.id, path })
    }
  }

  function drawWideTwig(base: MapItem, item: MapItem) {
    if (base.parent < 0 || items[base.parent].childCount <= individualCurveLimit) return
    const trunkX = base.x - (columnStep - cardWidth) / 2
    const port = item.x + (item.x + cardWidth / 2 < trunkX ? cardWidth : 0)
    const path = curve(trunkX, base.y, port, item.y)
    if (path) twigs.push({ from: items[base.parent].id, to: base.id, path })
  }

  for (let depth = start; depth <= end; depth++) {
    const column = columns[depth]
    for (let i = lowerBound(column, bounds.top - cardHeight / 2, centerY); i < column.length; i++) {
      const item = column[i]
      if (item.y > bounds.bottom + cardHeight / 2) break
      if (offsets?.has(item.id)) continue
      addCard(item)
      drawWideTwig(item, item)
    }
    for (let i = lowerBound(column, bounds.top, bottomY); i < column.length; i++) {
      const item = column[i]
      const top = item.first < 0 ? item.y : items[item.first].y
      if (top > bounds.bottom) break
      drawParent(item)
    }
  }
  // Dragged cards may have left their layout column entirely. Recheck only their
  // incident families; the ordered indices remain valid for every untouched node.
  if (offsets) for (const id of offsets.keys()) {
    const base = layout.byId.get(id)
    if (!base) continue
    const item = positionedItem(base, offsets)
    addCard(item)
    drawWideTwig(base, item)
    if (base.parent >= 0) drawParent(items[base.parent])
    drawParent(base)
  }
  return { cards, stems, twigs }
}
