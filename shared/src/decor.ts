import { DECOR_COUNT, LANDMARK_COUNT, LANDMARK_RADIUS, MAP_SIZE } from './config'
import { mulberry32 } from './math'

export type DecorKind = 'pile' | 'beam' | 'rock' | 'marker'

export interface Decor {
  x: number
  y: number
  r: number
  kind: DecorKind
  shade: number
}

/** Однаковий seed дає однакову розкладку купи брухту всім у кімнаті. */
export function generateDecor(seed: number): Decor[] {
  const rand = mulberry32(seed)
  const list: Decor[] = []
  for (let i = 0; i < LANDMARK_COUNT; i++) {
    const angle = (i / LANDMARK_COUNT) * Math.PI * 2
    list.push({
      x: MAP_SIZE / 2 + Math.cos(angle) * LANDMARK_RADIUS,
      y: MAP_SIZE / 2 + Math.sin(angle) * LANDMARK_RADIUS,
      r: 16,
      kind: 'marker',
      shade: i / LANDMARK_COUNT,
    })
  }
  const kinds: DecorKind[] = ['pile', 'beam', 'rock']
  for (let i = 0; i < DECOR_COUNT; i++) {
    const roll = rand()
    const kind = kinds[Math.min(kinds.length - 1, Math.floor(roll * kinds.length))]!
    list.push({
      x: rand() * MAP_SIZE,
      y: rand() * MAP_SIZE,
      r: 8 + rand() * 26,
      kind,
      shade: rand(),
    })
  }
  return list
}
