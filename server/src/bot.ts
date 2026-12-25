import { KEY, MAP_SIZE, normalizeAngle } from '@scrap/shared'
import type { Player, Room } from './room'

/** ШІ-бот: патрулює острів, збирає лут, стріляє, ухиляється ривком, ставить пастки. */
export function updateBotAI(room: Room, bot: Player, dt: number): void {
  bot.botThinkTimer -= dt
  if (bot.botThinkTimer > 0) return
  bot.botThinkTimer = 0.14 + Math.random() * 0.1

  let keys = 0

  // Якщо привид — летимо до вбивці або найближчої бочки й використовуємо дію
  if (!bot.alive) {
    if (bot.ghost && !bot.ghostUsed && bot.lastKillerId) {
      const killer = room.players.get(bot.lastKillerId)
      if (killer && killer.alive) {
        const dx = killer.x - bot.x
        const dy = killer.y - bot.y
        bot.aim = normalizeAngle(Math.atan2(dy, dx))
        if (Math.abs(dx) > 30) keys |= dx > 0 ? KEY.right : KEY.left
        if (Math.abs(dy) > 30) keys |= dy > 0 ? KEY.down : KEY.up
        if (Math.hypot(dx, dy) < 130) keys |= KEY.fire
      }
    }
    bot.keys = keys
    return
  }

  // Пошук найближчого живого ворога
  let target: Player | null = null
  let bestDist = 920
  for (const other of room.players.values()) {
    if (other.id === bot.id || !other.alive) continue
    const d = Math.hypot(other.x - bot.x, other.y - bot.y)
    if (d < bestDist) {
      bestDist = d
      target = other
    }
  }

  // Пошук вигідного луту поруч (аптечка коли мало HP, або зброя)
  let lootX = 0
  let lootY = 0
  let hasLoot = false
  let bestLootDist = bot.hp < 65 ? 520 : 320
  for (const pickup of room.pickups.values()) {
    const useful =
      (pickup.kind === 'medkit' && bot.hp < 80) ||
      (pickup.kind === 'battery' && bot.shield < 40) ||
      pickup.kind === 'golden_weapon' ||
      (pickup.kind === 'weapon' && bot.weapons.filter(Boolean).length < 3) ||
      (pickup.kind === 'trap' && bot.traps.length < 2)
    if (!useful) continue
    const d = Math.hypot(pickup.x - bot.x, pickup.y - bot.y)
    if (d < bestLootDist) {
      bestLootDist = d
      lootX = pickup.x
      lootY = pickup.y
      hasLoot = true
    }
  }

  if (target) {
    const dx = target.x - bot.x
    const dy = target.y - bot.y
    const dist = Math.hypot(dx, dy) || 1
    const baseAngle = Math.atan2(dy, dx)
    bot.aim = normalizeAngle(baseAngle + (Math.random() - 0.5) * 0.16)

    // Вибір кращої зброї в слотах
    let bestSlot = bot.slot
    let bestScore = -1
    for (let i = 0; i < bot.weapons.length; i++) {
      const w = bot.weapons[i]
      if (!w) continue
      const score = (w.kind === 'unique' ? 50 : 20) + (w.melee ? (dist < 110 ? 45 : -20) : w.damage)
      if (score > bestScore) {
        bestScore = score
        bestSlot = i
      }
    }
    bot.slot = bestSlot

    // Стрейф і тримання дистанції
    const desiredDist = bot.weapons[bot.slot]?.melee ? 45 : 320
    const strafeDir = bot.botStrafeDir
    let moveX = 0
    let moveY = 0
    if (dist > desiredDist + 80) {
      moveX += dx / dist
      moveY += dy / dist
    } else if (dist < desiredDist - 80) {
      moveX -= dx / dist
      moveY -= dy / dist
    }
    moveX += (-dy / dist) * strafeDir * 0.75
    moveY += (dx / dist) * strafeDir * 0.75

    if (moveX > 0.25) keys |= KEY.right
    else if (moveX < -0.25) keys |= KEY.left
    if (moveY > 0.25) keys |= KEY.down
    else if (moveY < -0.25) keys |= KEY.up

    if (dist < 760) keys |= KEY.fire
    if (bot.dashCd <= 0 && (bot.hp < 50 || Math.random() < 0.08)) keys |= KEY.dash
    if (bot.traps.length > 0 && dist < 240 && Math.random() < 0.15) keys |= KEY.trap
    if (Math.random() < 0.08) bot.botStrafeDir *= -1
  } else if (hasLoot) {
    const dx = lootX - bot.x
    const dy = lootY - bot.y
    bot.aim = normalizeAngle(Math.atan2(dy, dx))
    if (dx > 22) keys |= KEY.right
    else if (dx < -22) keys |= KEY.left
    if (dy > 22) keys |= KEY.down
    else if (dy < -22) keys |= KEY.up
    if (bestLootDist < 52) keys |= KEY.interact
  } else {
    // Блукання до випадкової точки інтересу
    const distGoal = Math.hypot(bot.botGoalX - bot.x, bot.botGoalY - bot.y)
    if (distGoal < 110 || Math.random() < 0.04) {
      bot.botGoalX = 650 + Math.random() * (MAP_SIZE - 1300)
      bot.botGoalY = 650 + Math.random() * (MAP_SIZE - 1300)
    }
    const dx = bot.botGoalX - bot.x
    const dy = bot.botGoalY - bot.y
    bot.aim = normalizeAngle(Math.atan2(dy, dx))
    if (dx > 30) keys |= KEY.right
    else if (dx < -30) keys |= KEY.left
    if (dy > 30) keys |= KEY.down
    else if (dy < -30) keys |= KEY.up
  }

  bot.keys = keys
}
