export function clamp(value: number, min: number, max: number): number {
  if (value < min) return min
  if (value > max) return max
  return value
}

/** Кут у діапазоні [0, 2π). Нескінченні значення стають 0. */
export function normalizeAngle(angle: number): number {
  if (!Number.isFinite(angle)) return 0
  const tau = Math.PI * 2
  const wrapped = angle % tau
  return wrapped < 0 ? wrapped + tau : wrapped
}

/** Найкоротший крок від from до to. t = 0 лишає from, t = 1 доходить до to. */
export function lerpAngle(from: number, to: number, t: number): number {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from))
  return normalizeAngle(from + delta * t)
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function colorHex(color: number): string {
  return `#${(color >>> 0).toString(16).padStart(6, '0').slice(-6)}`
}
