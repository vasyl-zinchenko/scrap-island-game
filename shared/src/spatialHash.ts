import { SPATIAL_CELL_SIZE } from './config'

export interface SpatialItem {
  id: string
  x: number
  y: number
  r: number
}

/** Просторовий хеш для швидких перевірок колізій і пошуку в радіусі. */
export class SpatialHash<T extends SpatialItem> {
  private readonly cells = new Map<number, T[]>()
  private readonly cellSize: number

  constructor(cellSize = SPATIAL_CELL_SIZE) {
    this.cellSize = cellSize
  }

  clear(): void {
    this.cells.clear()
  }

  private key(cx: number, cy: number): number {
    return ((cx + 2048) << 12) | ((cy + 2048) & 0xfff)
  }

  insert(item: T): void {
    const minX = Math.floor((item.x - item.r) / this.cellSize)
    const maxX = Math.floor((item.x + item.r) / this.cellSize)
    const minY = Math.floor((item.y - item.r) / this.cellSize)
    const maxY = Math.floor((item.y + item.r) / this.cellSize)
    for (let cy = minY; cy <= maxY; cy++) {
      for (let cx = minX; cx <= maxX; cx++) {
        const k = this.key(cx, cy)
        let bucket = this.cells.get(k)
        if (!bucket) {
          bucket = []
          this.cells.set(k, bucket)
        }
        bucket.push(item)
      }
    }
  }

  insertRect(item: T & { w: number; h: number }): void {
    const minX = Math.floor(item.x / this.cellSize)
    const maxX = Math.floor((item.x + item.w) / this.cellSize)
    const minY = Math.floor(item.y / this.cellSize)
    const maxY = Math.floor((item.y + item.h) / this.cellSize)
    for (let cy = minY; cy <= maxY; cy++) {
      for (let cx = minX; cx <= maxX; cx++) {
        const k = this.key(cx, cy)
        let bucket = this.cells.get(k)
        if (!bucket) {
          bucket = []
          this.cells.set(k, bucket)
        }
        bucket.push(item)
      }
    }
  }

  query(x: number, y: number, radius: number): T[] {
    const minX = Math.floor((x - radius) / this.cellSize)
    const maxX = Math.floor((x + radius) / this.cellSize)
    const minY = Math.floor((y - radius) / this.cellSize)
    const maxY = Math.floor((y + radius) / this.cellSize)
    const result: T[] = []
    const seen = new Set<string>()
    for (let cy = minY; cy <= maxY; cy++) {
      for (let cx = minX; cx <= maxX; cx++) {
        const bucket = this.cells.get(this.key(cx, cy))
        if (!bucket) continue
        for (let i = 0; i < bucket.length; i++) {
          const item = bucket[i]!
          if (seen.has(item.id)) continue
          seen.add(item.id)
          result.push(item)
        }
      }
    }
    return result
  }
}
