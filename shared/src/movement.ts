import {
  ALLOWED_KEY_MASK,
  DASH_SPEED,
  KEY,
  MAP_SIZE,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  SLOW_MULT,
  SPAWN_RING,
  SWAMP_SPEED_MULT,
} from './config'
import { clamp } from './math'
import { getBiomeAt, resolveWorldCollision, type WorldData } from './world'

export interface Vec {
  x: number
  y: number
}

export function axesFromKeys(keys: number): Vec {
  const masked = keys & ALLOWED_KEY_MASK
  let x = 0
  let y = 0
  if (masked & KEY.left) x -= 1
  if (masked & KEY.right) x += 1
  if (masked & KEY.up) y -= 1
  if (masked & KEY.down) y += 1
  return { x, y }
}

export interface StepOptions {
  world?: WorldData
  dashing?: boolean
  dashDirX?: number
  dashDirY?: number
  slowed?: boolean
  rooted?: boolean
  ghost?: boolean
  mirror?: boolean
  speedMult?: number
}

/**
 * Спільний крок фізики руху гравця для авторитетного сервера та client-side prediction.
 */
export function stepPlayer(body: Vec, keys: number, dt: number, opts: StepOptions = {}): Vec {
  const safeDt = Math.max(0, dt)
  if (opts.rooted && !opts.ghost) {
    return { x: body.x, y: body.y }
  }

  let mx = 0
  let my = 0
  let speed = PLAYER_SPEED * (opts.speedMult ?? 1)

  if (opts.dashing && !opts.ghost) {
    mx = opts.dashDirX ?? 0
    my = opts.dashDirY ?? 0
    speed = DASH_SPEED
  } else {
    const axis = axesFromKeys(keys)
    mx = opts.mirror ? -axis.x : axis.x
    my = opts.mirror ? -axis.y : axis.y
    const length = Math.hypot(mx, my)
    if (length > 1) {
      mx /= length
      my /= length
    }
    if (opts.world && !opts.ghost) {
      const biome = getBiomeAt(opts.world, body.x, body.y)
      if (biome === 'swamp') speed *= SWAMP_SPEED_MULT
    }
    if (opts.slowed && !opts.ghost) speed *= SLOW_MULT
  }

  const nextX = clamp(body.x + mx * speed * safeDt, PLAYER_RADIUS, MAP_SIZE - PLAYER_RADIUS)
  const nextY = clamp(body.y + my * speed * safeDt, PLAYER_RADIUS, MAP_SIZE - PLAYER_RADIUS)

  if (opts.world && !opts.ghost) {
    const resolved = resolveWorldCollision(opts.world, nextX, nextY, PLAYER_RADIUS)
    return { x: resolved.x, y: resolved.y }
  }
  return { x: nextX, y: nextY }
}

export function spawnPoint(index: number): Vec {
  const angle = index * 2.399963229728653
  return {
    x: MAP_SIZE / 2 + Math.cos(angle) * SPAWN_RING,
    y: MAP_SIZE / 2 + Math.sin(angle) * SPAWN_RING,
  }
}
