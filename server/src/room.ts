import { randomBytes, randomInt } from 'node:crypto'
import {
  AA_TURRET_COOLDOWN,
  AA_TURRET_DAMAGE,
  AA_TURRET_RANGE,
  AA_TURRET_SPEED,
  BARREL_EXPLOSION_DAMAGE,
  BARREL_EXPLOSION_RADIUS,
  BARREL_HP,
  BATTERY_SHIELD,
  BEAR_TRAP_DAMAGE,
  BEAR_TRAP_ROOT_SEC,
  BOT_NAMES,
  BOUNCE_PAD_IMPULSE,
  BOUNTY_FRAGS,
  BOUNTY_STREAK,
  BURN_DPS,
  BURN_DURATION,
  CHAIN_LIGHTNING_DAMAGE_MULT,
  CHAIN_LIGHTNING_RADIUS,
  COMMON_WEAPONS,
  CRATE_HP,
  DASH_COOLDOWN,
  DASH_DURATION,
  DECOY_CRATE_DAMAGE,
  DECOY_CRATE_RADIUS,
  DESERT_CAR_SPEED_MULT,
  DESTRUCTIBLE_RESPAWN_SEC,
  EJECT_INVULN,
  EVENT_DURATION_SEC,
  EVENT_INTERVAL_SEC,
  EVENT_WARNING_SEC,
  FOG_VISION_RADIUS,
  FOREST_STEALTH_RADIUS,
  FORGE_DURATION,
  FORGE_RADIUS,
  FRAGS_TO_WIN,
  FUEL_CAN_AMOUNT,
  GHOST_BARREL_PUSH,
  GHOST_DURATION,
  GHOST_SPEED,
  GOLDEN_WEAPONS,
  GRAVITY_PULL_FORCE,
  GRAVITY_PULL_RADIUS,
  KEY,
  LASER_DAMAGE,
  LEGENDARY_WEAPONS,
  LEVER_INTERACT_RADIUS,
  LIVENESS_MS,
  LOOT_DESPAWN_SEC,
  LOW_GRAVITY_RANGE_MULT,
  LOW_GRAVITY_SPEED_MULT,
  MAGNETIC_STORM_VEHICLE_MULT,
  MAGNET_TRAP_DURATION,
  MAGNET_TRAP_RADIUS,
  MAP_SIZE,
  MATCH_DURATION_SEC,
  MAX_HP,
  MAX_PLAYERS,
  MAX_SHIELD,
  MAX_TRAPS_CARRIED,
  MEDKIT_HEAL,
  METEOR_DAMAGE,
  METEOR_FALL_TIME,
  METEOR_RADIUS,
  MINE_BLAST_RADIUS,
  MINE_DAMAGE,
  MINE_VISIBLE_RADIUS,
  OVERHEAT_COOL_RATE,
  OVERHEAT_LOCK_TIME,
  OVERHEAT_MAX,
  PALETTE,
  PICKUP_RADIUS,
  PLAYER_RADIUS,
  POISON_DPS,
  POISON_DURATION,
  PORTAL_COOLDOWN,
  RARE_WEAPONS,
  RECONNECT_MS,
  REPAIR_KIT_ARMOR,
  RESPAWN_INVULN,
  RESPAWN_TIME,
  SHOCK_VEHICLE_DISABLE,
  SHOCK_VEHICLE_IMMUNITY,
  SLOW_DURATION,
  SPIKE_ACTIVE_SEC,
  SPIKE_CYCLE_SEC,
  SPIKE_DAMAGE,
  SWAMP_SPEED_MULT,
  SWORD_ARC,
  SWORD_DEFLECT_RADIUS,
  TICK_DT,
  TRAP_HP,
  TRAP_PLACE_COOLDOWN,
  TRAP_TRIGGER_RADIUS,
  VEHICLE_CONFIG,
  VEHICLE_EXPLOSION_DAMAGE,
  VEHICLE_EXPLOSION_RADIUS,
  VEHICLE_INTERACT_RADIUS,
  VEHICLE_RESPAWN_SEC,
  VISION_RADIUS,
  WEAPON_EVOLVE_FRAGS,
  WEAPON_SLOTS,
  axesFromKeys,
  clamp,
  createBasicWeapon,
  evolveWeapon,
  forgeWeapons,
  generateUniqueWeapon,
  generateWorld,
  getBiomeAt,
  isOnRunway,
  normalizeAngle,
  pointHitsWall,
  resolveWorldCollision,
  stepPlayer,
  withinRadius,
  type BasicWeaponKind,
  type EventMessage,
  type InputMessage,
  type MatchSummary,
  type MinimapMarker,
  type MysteryEffectKind,
  type Nomination,
  type Phase,
  type PickupKind,
  type RoomStateMessage,
  type SnapshotBullet,
  type SnapshotMessage,
  type SnapshotMeteor,
  type SnapshotPickup,
  type SnapshotPlayer,
  type SnapshotProp,
  type SnapshotTrap,
  type SnapshotVehicle,
  type TrapKind,
  type VehicleKind,
  type WeaponData,
  type WeatherEventKind,
  type WorldData,
} from '@scrap/shared'
import type { WebSocket } from 'ws'
import { updateBotAI } from './bot'

export interface Player {
  id: string
  token: string
  nick: string
  color: number
  isBot: boolean
  frags: number
  deaths: number
  streak: number
  x: number
  y: number
  vx: number
  vy: number
  aim: number
  keys: number
  prevKeys: number
  seq: number
  connected: boolean
  disconnectAt: number
  lastHeard: number
  ws: WebSocket | null

  hp: number
  shield: number
  alive: boolean
  respawnTimer: number
  ghost: boolean
  ghostTimer: number
  ghostUsed: boolean
  lastKillerId: string | null
  invulnTimer: number
  dashTimer: number
  dashCd: number
  dashDirX: number
  dashDirY: number
  portalCd: number

  burnTimer: number
  burnOwnerId: string | null
  poisonTimer: number
  poisonOwnerId: string | null
  slowTimer: number
  rootTimer: number
  parachuteTimer: number

  slot: number
  weapons: (WeaponData | null)[]
  ammo: number[]
  fireCd: number
  reloadTimer: number
  reloadTotal: number
  overheat: number
  overheatLock: number
  swordSwingTimer: number

  traps: TrapKind[]
  trapCd: number
  vehicleId: string | null
  forgeTimer: number

  mysteryEffect: MysteryEffectKind
  mysteryLabel: string
  mysteryTimer: number
  mysteryGood: boolean

  // Статистика для смішних номінацій
  ramKills: number
  trapsHit: number
  forgesDone: number
  ghostSpooks: number
  bulletsDeflected: number
  damageDealt: number

  // Поля бота
  botThinkTimer: number
  botGoalX: number
  botGoalY: number
  botStrafeDir: number
}

interface Bullet {
  id: string
  ownerId: string
  weaponId: string
  weaponName: string
  x: number
  y: number
  vx: number
  vy: number
  speed: number
  r: number
  damage: number
  life: number
  maxLife: number
  color: number
  kind: SnapshotBullet['kind']
  core?: WeaponData['core']
  mutation?: WeaponData['mutation']
  splashRadius: number
  bouncesLeft: number
  splitDone: boolean
  boomerangReturned: boolean
  portalCd: number
  aaTargetPlane: boolean
}

export interface Pickup {
  id: string
  x: number
  y: number
  kind: PickupKind
  weapon?: WeaponData
  trapKind?: TrapKind
  label: string
  color: number
  rarity?: string
  ttl: number
}

interface PropEntity {
  id: string
  kind: 'barrel' | 'crate'
  x: number
  y: number
  vx: number
  vy: number
  spawnX: number
  spawnY: number
  hp: number
  maxHp: number
  alive: boolean
  respawnTimer: number
}

interface VehicleEntity {
  id: string
  kind: VehicleKind
  spawnX: number
  spawnY: number
  spawnAngle: number
  x: number
  y: number
  vx: number
  vy: number
  angle: number
  turretAngle: number
  speed: number
  armor: number
  maxArmor: number
  fuel: number
  maxFuel: number
  driverId: string | null
  alive: boolean
  respawnTimer: number
  airborne: boolean
  fireCd: number
  altCd: number
  bombs: number
  heat: number
  heatLock: number
  disabledTimer: number
  shockImmunity: number
  magnetSlowTimer: number
}

interface TrapEntity {
  id: string
  kind: TrapKind
  ownerId: string
  x: number
  y: number
  hp: number
  armedTimer: number
}

interface MeteorEntity {
  id: string
  x: number
  y: number
  r: number
  timer: number
  total: number
}

interface LoudPing {
  x: number
  y: number
  ttl: number
}

function round1(v: number): number {
  return Math.round(v * 10) / 10
}

function round2(v: number): number {
  return Math.round(v * 100) / 100
}

const TRAP_POOL: TrapKind[] = ['mine', 'bear', 'bounce', 'decoy', 'magnet']
const TRAP_NAMES: Record<TrapKind, string> = {
  mine: 'Міна',
  bear: 'Капкан',
  bounce: 'Батут',
  decoy: 'Фальш-ящик',
  magnet: 'Магніт',
}
const WEATHER_POOL: WeatherEventKind[] = ['meteor', 'fog', 'magnetic_storm', 'low_gravity', 'golden_drop']
const WEATHER_LABELS: Record<WeatherEventKind, string> = {
  none: '',
  meteor: 'Метеоритний дощ',
  fog: 'Густий туман',
  magnetic_storm: 'Магнітна буря (техніка повільніша)',
  low_gravity: 'Низька гравітація (кулі летять далі)',
  golden_drop: 'Золотий дроп із легендарною зброєю!',
}

export class Room {
  readonly players = new Map<string, Player>()
  readonly world: WorldData
  readonly pickups = new Map<string, Pickup>()
  private readonly bullets = new Map<string, Bullet>()
  private readonly props = new Map<string, PropEntity>()
  private readonly vehicles = new Map<string, VehicleEntity>()
  private readonly traps = new Map<string, TrapEntity>()
  private readonly meteors = new Map<string, MeteorEntity>()
  private readonly loudPings: LoudPing[] = []
  private readonly laserActive: boolean[] = []
  private readonly aaCooldowns: number[] = []
  private readonly queuedEvents: { targetId?: string; msg: EventMessage }[] = []

  phase: Phase = 'lobby'
  hostId: string
  tick = 0
  matchTimeLeft = MATCH_DURATION_SEC
  weather: WeatherEventKind = 'none'
  weatherWarning: WeatherEventKind = 'none'
  weatherTimer = EVENT_INTERVAL_SEC
  private meteorSpawnTimer = 0
  private mysterySpawnTimer = 16
  private nextEntityId = 1
  private weaponSeq = 1
  private lastSummary: MatchSummary | null = null

  constructor(
    readonly code: string,
    readonly seed: number,
    host: Player,
  ) {
    this.world = generateWorld(seed)
    this.hostId = host.id
    this.players.set(host.id, host)
    this.placeAtSpawn(host, 0)
    this.initWorldEntities()
  }

  private uid(prefix: string): string {
    return `${prefix}${this.nextEntityId++}`
  }

  private initWorldEntities(): void {
    this.pickups.clear()
    this.bullets.clear()
    this.props.clear()
    this.vehicles.clear()
    this.traps.clear()
    this.meteors.clear()
    this.loudPings.length = 0

    this.laserActive.length = 0
    for (let i = 0; i < this.world.laserGates.length; i++) this.laserActive.push(true)
    this.aaCooldowns.length = 0
    for (let i = 0; i < this.world.aaTurrets.length; i++) this.aaCooldowns.push(0)

    for (const sp of this.world.propSpawns) {
      const maxHp = sp.kind === 'barrel' ? BARREL_HP : CRATE_HP
      this.props.set(sp.id, {
        id: sp.id,
        kind: sp.kind,
        x: sp.x,
        y: sp.y,
        vx: 0,
        vy: 0,
        spawnX: sp.x,
        spawnY: sp.y,
        hp: maxHp,
        maxHp,
        alive: true,
        respawnTimer: 0,
      })
    }

    for (const vs of this.world.vehicleSpawns) {
      const cfg = VEHICLE_CONFIG[vs.kind]
      this.vehicles.set(vs.id, {
        id: vs.id,
        kind: vs.kind,
        spawnX: vs.x,
        spawnY: vs.y,
        spawnAngle: vs.angle,
        x: vs.x,
        y: vs.y,
        vx: 0,
        vy: 0,
        angle: vs.angle,
        turretAngle: vs.angle,
        speed: 0,
        armor: cfg.armor,
        maxArmor: cfg.armor,
        fuel: cfg.fuelMax,
        maxFuel: cfg.fuelMax,
        driverId: null,
        alive: true,
        respawnTimer: 0,
        airborne: false,
        fireCd: 0,
        altCd: 0,
        bombs: vs.kind === 'plane' ? VEHICLE_CONFIG.plane.bombsMax : 0,
        heat: 0,
        heatLock: 0,
        disabledTimer: 0,
        shockImmunity: 0,
        magnetSlowTimer: 0,
      })
    }

    // Початковий лут на карті (зброя всіх 4 рідкостей, аптечки, батареї)
    for (let i = 0; i < this.world.spawnPoints.length; i++) {
      const sp = this.world.spawnPoints[i]!
      const w = this.rollTieredWeapon(i % 4 === 0 ? 'rare' : 'common')
      this.spawnPickup(sp.x + 65, sp.y - 45, 'weapon', w)
    }
    for (let i = 0; i < 6; i++) {
      const sp = this.world.spawnPoints[(i * 2) % this.world.spawnPoints.length]!
      const w =
        i === 0
          ? this.rollTieredWeapon('golden')
          : i <= 2
            ? this.rollTieredWeapon('legendary')
            : generateUniqueWeapon(this.seed + this.weaponSeq++ * 7919, this.uid('uw'))
      this.spawnPickup(sp.x - 70, sp.y + 60, w.rarity === 'golden' ? 'golden_weapon' : 'weapon', w)
    }
    for (let i = 0; i < 8; i++) {
      const sp = this.world.spawnPoints[i % this.world.spawnPoints.length]!
      this.spawnPickup(sp.x + 40, sp.y + 85, i % 2 === 0 ? 'medkit' : 'battery')
    }
    // Початкові рандомні ящики-сюрпризи
    for (let i = 0; i < 8; i++) {
      this.spawnMysteryBox()
    }
  }

  private spawnMysteryBox(): void {
    for (let attempt = 0; attempt < 20; attempt++) {
      const sp = this.world.spawnPoints[randomInt(0, this.world.spawnPoints.length)]!
      const x = clamp(sp.x + (Math.random() - 0.5) * 420, 220, MAP_SIZE - 220)
      const y = clamp(sp.y + (Math.random() - 0.5) * 420, 220, MAP_SIZE - 220)
      if (pointHitsWall(this.world, x, y, 28)) continue
      this.spawnPickup(x, y, 'mystery')
      return
    }
  }

  get full(): boolean {
    return this.players.size >= MAX_PLAYERS
  }

  add(player: Player): void {
    this.players.set(player.id, player)
    this.placeAtSpawn(player, this.players.size)
  }

  addBot(by: Player): boolean {
    if (this.full) return false
    if (by.id !== this.hostId) return false
    const usedNicks = new Set([...this.players.values()].map((p) => p.nick))
    const nick =
      BOT_NAMES.find((n) => !usedNicks.has(n)) ?? `Бот-${this.players.size + 1}`
    const color = this.players.size % PALETTE.length
    const bot = createPlayer(nick, color, null, true)
    this.add(bot)
    return true
  }

  private placeAtSpawn(player: Player, index: number): void {
    const sp = this.world.spawnPoints[index % this.world.spawnPoints.length]!
    player.x = sp.x
    player.y = sp.y
  }

  private pickFarthestSpawn(excludeId: string): { x: number; y: number } {
    let best = this.world.spawnPoints[0]!
    let bestMinDist = -1
    for (const sp of this.world.spawnPoints) {
      let minDist = Infinity
      for (const p of this.players.values()) {
        if (p.id === excludeId || !p.alive) continue
        const d = Math.hypot(p.x - sp.x, p.y - sp.y)
        if (d < minDist) minDist = d
      }
      if (minDist > bestMinDist) {
        bestMinDist = minDist
        best = sp
      }
    }
    return best
  }

  private resetPlayerForMatch(player: Player, index: number): void {
    const sp = this.world.spawnPoints[index % this.world.spawnPoints.length]!
    player.x = sp.x
    player.y = sp.y
    player.vx = 0
    player.vy = 0
    player.keys = 0
    player.prevKeys = 0
    player.aim = 0
    player.frags = 0
    player.deaths = 0
    player.streak = 0
    player.hp = MAX_HP
    player.shield = 25
    player.alive = true
    player.respawnTimer = 0
    player.ghost = false
    player.ghostTimer = 0
    player.ghostUsed = false
    player.lastKillerId = null
    player.invulnTimer = RESPAWN_INVULN
    player.dashTimer = 0
    player.dashCd = 0
    player.portalCd = 0
    player.burnTimer = 0
    player.poisonTimer = 0
    player.slowTimer = 0
    player.rootTimer = 0
    player.parachuteTimer = 0
    player.slot = 0
    const pistol = createBasicWeapon('pistol', this.uid('w'))
    player.weapons = [pistol, null, null]
    player.ammo = [0, 0, 0]
    player.fireCd = 0
    player.reloadTimer = 0
    player.reloadTotal = 0
    player.overheat = 0
    player.overheatLock = 0
    player.swordSwingTimer = 0
    player.traps = [TRAP_POOL[index % TRAP_POOL.length]!]
    player.trapCd = 0
    player.vehicleId = null
    player.forgeTimer = 0
    player.mysteryEffect = 'none'
    player.mysteryLabel = ''
    player.mysteryTimer = 0
    player.mysteryGood = false
    player.ramKills = 0
    player.trapsHit = 0
    player.forgesDone = 0
    player.ghostSpooks = 0
    player.bulletsDeflected = 0
    player.damageDealt = 0
  }

  start(by: Player): boolean {
    if (this.phase !== 'lobby') return false
    if (by.id !== this.hostId) return false
    if (![...this.players.values()].some((p) => p.connected && !p.isBot)) return false
    this.beginMatch()
    return true
  }

  rematch(by: Player): boolean {
    if (this.phase !== 'ended') return false
    if (by.id !== this.hostId) return false
    this.beginMatch()
    return true
  }

  private beginMatch(): void {
    this.initWorldEntities()
    let idx = 0
    for (const player of this.players.values()) {
      this.resetPlayerForMatch(player, idx++)
    }
    this.phase = 'playing'
    this.tick = 0
    this.matchTimeLeft = MATCH_DURATION_SEC
    this.weather = 'none'
    this.weatherWarning = 'none'
    this.weatherTimer = EVENT_INTERVAL_SEC
    this.lastSummary = null
  }

  applyInput(player: Player, msg: InputMessage): void {
    if (this.phase !== 'playing') return
    if (msg.seq <= player.seq) return
    player.seq = msg.seq
    player.keys = msg.keys
    player.aim = msg.aim
    if (msg.slot !== undefined && msg.slot >= 0 && msg.slot < WEAPON_SLOTS) {
      if (player.weapons[msg.slot] && msg.slot !== player.slot) {
        player.slot = msg.slot
        player.reloadTimer = 0
        player.reloadTotal = 0
      }
    }
  }

  drainEvents(): { targetId?: string; msg: EventMessage }[] {
    if (this.queuedEvents.length === 0) return []
    return this.queuedEvents.splice(0, this.queuedEvents.length)
  }

  private emitEvent(msg: EventMessage, targetId?: string): void {
    this.queuedEvents.push({ targetId, msg })
  }

  simulate(): void {
    if (this.phase !== 'playing') return
    const dt = TICK_DT
    this.tick += 1

    // Таймер матчу
    this.matchTimeLeft = Math.max(0, this.matchTimeLeft - dt)
    if (this.matchTimeLeft <= 0) {
      this.finishMatch('time')
      return
    }

    // Згасання гучних пінгів
    for (let i = this.loudPings.length - 1; i >= 0; i--) {
      this.loudPings[i]!.ttl -= dt
      if (this.loudPings[i]!.ttl <= 0) this.loudPings.splice(i, 1)
    }

    // Події погоди / кожні 90 с
    this.stepWeather(dt)

    // Боти
    for (const player of this.players.values()) {
      if (player.isBot) updateBotAI(this, player, dt)
    }

    // Гравці
    for (const player of this.players.values()) {
      if (!player.connected && !player.isBot) continue
      this.stepPlayerEntity(player, dt)
    }

    // Техніка
    this.stepVehicles(dt)

    // Кулі
    this.stepBullets(dt)

    // Хазарди (шипи, лазери, зенітні вежі)
    this.stepHazards(dt)

    // Пастки
    this.stepTraps(dt)

    // Бочки/ящики (фізика поштовху привидом і респавн)
    this.stepProps(dt)

    // Лут (TTL) + періодичний спавн ящиків-сюрпризів
    let mysteryCount = 0
    for (const [id, p] of this.pickups) {
      p.ttl -= dt
      if (p.ttl <= 0) this.pickups.delete(id)
      else if (p.kind === 'mystery') mysteryCount++
    }
    this.mysterySpawnTimer -= dt
    if (this.mysterySpawnTimer <= 0) {
      this.mysterySpawnTimer = 15
      if (mysteryCount < 8) this.spawnMysteryBox()
    }
  }

  private stepWeather(dt: number): void {
    this.weatherTimer -= dt
    if (this.weather === 'none') {
      if (this.weatherWarning === 'none' && this.weatherTimer <= EVENT_WARNING_SEC) {
        const next = WEATHER_POOL[randomInt(0, WEATHER_POOL.length)]!
        this.weatherWarning = next
        this.emitEvent({
          t: 'event',
          name: 'weather',
          kind: next,
          warning: true,
          text: `Через ${EVENT_WARNING_SEC} с: ${WEATHER_LABELS[next]}`,
        })
      }
      if (this.weatherTimer <= 0) {
        this.weather = this.weatherWarning !== 'none' ? this.weatherWarning : 'meteor'
        this.weatherWarning = 'none'
        this.weatherTimer = EVENT_DURATION_SEC
        this.emitEvent({
          t: 'event',
          name: 'weather',
          kind: this.weather,
          warning: false,
          text: `Подія: ${WEATHER_LABELS[this.weather]}`,
        })
        if (this.weather === 'golden_drop') {
          this.spawnGoldenDrop()
          this.weatherTimer = 14
        }
      }
    } else {
      if (this.weather === 'meteor') {
        this.meteorSpawnTimer -= dt
        if (this.meteorSpawnTimer <= 0) {
          this.meteorSpawnTimer = 0.85
          const mx = 500 + Math.random() * (MAP_SIZE - 1000)
          const my = 500 + Math.random() * (MAP_SIZE - 1000)
          this.meteors.set(this.uid('m'), {
            id: this.uid('met'),
            x: mx,
            y: my,
            r: METEOR_RADIUS,
            timer: METEOR_FALL_TIME,
            total: METEOR_FALL_TIME,
          })
        }
      }
      if (this.weatherTimer <= 0) {
        this.weather = 'none'
        this.weatherTimer = EVENT_INTERVAL_SEC
      }
    }

    // Падіння метеоритів
    for (const [id, m] of this.meteors) {
      m.timer -= dt
      if (m.timer <= 0) {
        this.meteors.delete(id)
        this.explode(m.x, m.y, m.r, METEOR_DAMAGE, null, 'Метеорит', 'meteor')
      }
    }
  }

  private rollTieredWeapon(forced?: 'common' | 'rare' | 'legendary' | 'golden'): WeaponData {
    const r = Math.random()
    const tier = forced ?? (r > 0.9 ? 'golden' : r > 0.7 ? 'legendary' : r > 0.38 ? 'rare' : 'common')
    const pool =
      tier === 'golden'
        ? GOLDEN_WEAPONS
        : tier === 'legendary'
          ? LEGENDARY_WEAPONS
          : tier === 'rare'
            ? RARE_WEAPONS
            : COMMON_WEAPONS.filter((k) => k !== 'pistol')
    const kind = pool[randomInt(0, pool.length)]!
    return createBasicWeapon(kind, this.uid('w'))
  }

  private spawnGoldenDrop(): void {
    const sp = this.world.spawnPoints[randomInt(0, this.world.spawnPoints.length)]!
    const golden =
      Math.random() < 0.75
        ? this.rollTieredWeapon('golden')
        : generateUniqueWeapon(this.seed + this.weaponSeq++ * 13337, this.uid('gw'), 'golden')
    this.spawnPickup(sp.x, sp.y, 'golden_weapon', golden)
  }

  private stepPlayerEntity(p: Player, dt: number): void {
    const justPressed = (mask: number) => (p.keys & mask) !== 0 && (p.prevKeys & mask) === 0

    if (!p.alive) {
      p.respawnTimer -= dt
      if (p.ghost) {
        p.ghostTimer -= dt
        if (p.ghostTimer <= 0) {
          p.ghost = false
        } else {
          const moved = stepPlayer(p, p.keys, dt, { ghost: true, speedMult: GHOST_SPEED / 270 })
          p.x = moved.x
          p.y = moved.y
          if (!p.ghostUsed && (justPressed(KEY.fire) || justPressed(KEY.interact))) {
            this.tryGhostAction(p)
          }
        }
      }
      if (p.respawnTimer <= 0) {
        this.respawnPlayer(p)
      }
      p.prevKeys = p.keys
      return
    }

    // Таймери гравця
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt)
    if (p.dashCd > 0) p.dashCd = Math.max(0, p.dashCd - dt)
    if (p.dashTimer > 0) p.dashTimer = Math.max(0, p.dashTimer - dt)
    if (p.portalCd > 0) p.portalCd = Math.max(0, p.portalCd - dt)
    if (p.fireCd > 0) p.fireCd = Math.max(0, p.fireCd - dt)
    if (p.trapCd > 0) p.trapCd = Math.max(0, p.trapCd - dt)
    if (p.swordSwingTimer > 0) p.swordSwingTimer = Math.max(0, p.swordSwingTimer - dt)
    if (p.slowTimer > 0) p.slowTimer = Math.max(0, p.slowTimer - dt)
    if (p.rootTimer > 0) p.rootTimer = Math.max(0, p.rootTimer - dt)
    if (p.parachuteTimer > 0) p.parachuteTimer = Math.max(0, p.parachuteTimer - dt)
    if (p.mysteryTimer > 0) {
      p.mysteryTimer = Math.max(0, p.mysteryTimer - dt)
      if (p.mysteryTimer <= 0) {
        p.mysteryEffect = 'none'
        p.mysteryLabel = ''
        p.mysteryGood = false
      }
    }

    // Охолодження перегріву
    if (p.overheatLock > 0) {
      p.overheatLock = Math.max(0, p.overheatLock - dt)
      p.overheat = Math.max(0, p.overheat - OVERHEAT_COOL_RATE * 1.4 * dt)
    } else if (p.overheat > 0) {
      p.overheat = Math.max(0, p.overheat - OVERHEAT_COOL_RATE * dt)
    }

    // Горіння й отрута
    if (p.burnTimer > 0) {
      p.burnTimer = Math.max(0, p.burnTimer - dt)
      this.damagePlayer(p, BURN_DPS * dt, p.burnOwnerId, 'Вогонь', p.x, p.y, true)
      if (!p.alive) {
        p.prevKeys = p.keys
        return
      }
    }
    if (p.poisonTimer > 0) {
      p.poisonTimer = Math.max(0, p.poisonTimer - dt)
      this.damagePlayer(p, POISON_DPS * dt, p.poisonOwnerId, 'Отрута', p.x, p.y, true)
      if (!p.alive) {
        p.prevKeys = p.keys
        return
      }
    }

    // Якщо в техніці — керування технікою в stepVehicles, але вихід на E обробляємо тут
    if (p.vehicleId) {
      if (justPressed(KEY.interact)) {
        this.tryExitVehicle(p)
      }
      p.prevKeys = p.keys
      return
    }

    // Перезарядка
    if (p.reloadTimer > 0) {
      p.reloadTimer -= dt
      if (p.reloadTimer <= 0) {
        const w = p.weapons[p.slot]
        if (w && w.magSize > 0) p.ammo[p.slot] = w.magSize
        p.reloadTimer = 0
        p.reloadTotal = 0
      }
    } else if (justPressed(KEY.reload)) {
      this.startReload(p)
    }

    // Ривок (Shift)
    if (justPressed(KEY.dash) && p.dashCd <= 0 && p.rootTimer <= 0 && p.parachuteTimer <= 0) {
      const ax = axesFromKeys(p.keys)
      let dx = ax.x
      let dy = ax.y
      if (dx === 0 && dy === 0) {
        dx = Math.cos(p.aim)
        dy = Math.sin(p.aim)
      } else {
        const len = Math.hypot(dx, dy) || 1
        dx /= len
        dy /= len
      }
      p.dashDirX = dx
      p.dashDirY = dy
      p.dashTimer = DASH_DURATION
      p.dashCd = DASH_COOLDOWN
      p.forgeTimer = 0
      this.emitEvent({ t: 'event', name: 'sound', kind: 'dash', x: p.x, y: p.y })
    }

    // Рух + інерція віддачі/батута/слизькості/п'яного хитання
    const prevX = p.x
    const prevY = p.y
    const speedMult =
      p.mysteryEffect === 'turbo' ? 1.55 : p.mysteryEffect === 'tiny_slow' ? 0.5 : 1
    const moved = stepPlayer(p, p.keys, dt, {
      world: this.world,
      dashing: p.dashTimer > 0,
      dashDirX: p.dashDirX,
      dashDirY: p.dashDirY,
      slowed: p.slowTimer > 0 || p.parachuteTimer > 0,
      rooted: p.rootTimer > 0,
      mirror: p.mysteryEffect === 'mirror',
      speedMult,
    })
    if (p.mysteryEffect === 'drunk') {
      const wobble = this.tick * 0.16
      p.vx += Math.cos(wobble) * 140 * dt
      p.vy += Math.sin(wobble * 1.3) * 140 * dt
    } else if (p.mysteryEffect === 'slippery') {
      const ax = axesFromKeys(p.keys)
      p.vx += ax.x * 520 * dt
      p.vy += ax.y * 520 * dt
    }
    let nx = moved.x + p.vx * dt
    let ny = moved.y + p.vy * dt
    const friction = p.mysteryEffect === 'slippery' ? 1.4 : 7
    p.vx *= Math.exp(-friction * dt)
    p.vy *= Math.exp(-friction * dt)
    if (Math.abs(p.vx) < 2) p.vx = 0
    if (Math.abs(p.vy) < 2) p.vy = 0

    const resolved = resolveWorldCollision(this.world, nx, ny, PLAYER_RADIUS)
    p.x = resolved.x
    p.y = resolved.y

    // Автоматичний підбір аптечок/батарей/ремонтів/палива при наближенні
    this.checkAutoPickups(p)

    // Портали
    if (p.portalCd <= 0) {
      for (const portal of this.world.portals) {
        if (Math.hypot(p.x - portal.x, p.y - portal.y) < portal.r) {
          const dest = this.world.portals.find((o) => o.id === portal.pairId)
          if (dest) {
            p.x = dest.x
            p.y = dest.y
            p.portalCd = PORTAL_COOLDOWN
            this.emitEvent({ t: 'event', name: 'sound', kind: 'portal', x: dest.x, y: dest.y })
            break
          }
        }
      }
    }

    // Кузня: якщо гравець рухається або відійшов — перериваємо кування
    if (p.forgeTimer > 0) {
      const distForge = Math.hypot(p.x - this.world.forge.x, p.y - this.world.forge.y)
      if (distForge > FORGE_RADIUS || Math.hypot(p.x - prevX, p.y - prevY) > 12) {
        p.forgeTimer = 0
      } else {
        p.forgeTimer += dt
        if (p.forgeTimer >= FORGE_DURATION) {
          p.forgeTimer = 0
          this.completeForge(p)
        }
      }
    }

    // Взаємодія (E): підбір зброї/пастки, сісти в техніку, важіль лазера, кузня
    if (justPressed(KEY.interact)) {
      this.tryInteract(p)
    }

    // Поставити пастку (Q)
    if (justPressed(KEY.trap) && p.trapCd <= 0 && p.traps.length > 0) {
      this.placeTrap(p)
    }

    // Стрільба / удар мечем (ЛКМ)
    if ((p.keys & KEY.fire) !== 0 && p.parachuteTimer <= 0) {
      p.forgeTimer = 0
      this.tryShoot(p)
    }

    p.prevKeys = p.keys
  }

  private tryGhostAction(ghost: Player): void {
    // 1. Спроба зрушити бочку поруч
    for (const prop of this.props.values()) {
      if (!prop.alive || prop.kind !== 'barrel') continue
      if (Math.hypot(prop.x - ghost.x, prop.y - ghost.y) < 110) {
        prop.vx = Math.cos(ghost.aim) * GHOST_BARREL_PUSH
        prop.vy = Math.sin(ghost.aim) * GHOST_BARREL_PUSH
        ghost.ghostUsed = true
        this.emitEvent({ t: 'event', name: 'sound', kind: 'spook', x: prop.x, y: prop.y })
        this.emitEvent({ t: 'event', name: 'notice', text: 'Ви штовхнули бочку!' }, ghost.id)
        return
      }
    }
    // 2. Налякати вбивцю (коротке затемнення екрана)
    if (ghost.lastKillerId) {
      const killer = this.players.get(ghost.lastKillerId)
      if (killer && killer.alive && Math.hypot(killer.x - ghost.x, killer.y - ghost.y) < 260) {
        ghost.ghostUsed = true
        ghost.ghostSpooks += 1
        this.emitEvent({ t: 'event', name: 'ghost_spook', targetId: killer.id, byNick: ghost.nick }, killer.id)
        this.emitEvent({ t: 'event', name: 'sound', kind: 'spook', x: killer.x, y: killer.y })
        this.emitEvent({ t: 'event', name: 'notice', text: `Ви налякали ${killer.nick}!` }, ghost.id)
      }
    }
  }

  private respawnPlayer(p: Player): void {
    const sp = this.pickFarthestSpawn(p.id)
    p.x = sp.x
    p.y = sp.y
    p.vx = 0
    p.vy = 0
    p.hp = MAX_HP
    p.shield = 20
    p.alive = true
    p.ghost = false
    p.ghostUsed = false
    p.invulnTimer = RESPAWN_INVULN
    p.burnTimer = 0
    p.poisonTimer = 0
    p.slowTimer = 0
    p.rootTimer = 0
    p.overheat = 0
    p.overheatLock = 0
    p.reloadTimer = 0
    p.vehicleId = null
    p.forgeTimer = 0
    p.mysteryEffect = 'none'
    p.mysteryLabel = ''
    p.mysteryTimer = 0
    p.mysteryGood = false
    if (!p.weapons[0]) {
      p.weapons[0] = createBasicWeapon('pistol', this.uid('w'))
    }
    p.slot = 0
  }

  private checkAutoPickups(p: Player): void {
    for (const [id, item] of this.pickups) {
      if (Math.hypot(p.x - item.x, p.y - item.y) > PICKUP_RADIUS) continue
      if (item.kind === 'medkit' && p.hp < MAX_HP) {
        p.hp = Math.min(MAX_HP, p.hp + MEDKIT_HEAL)
        this.pickups.delete(id)
        this.emitEvent({ t: 'event', name: 'sound', kind: 'pickup', x: p.x, y: p.y })
      } else if (item.kind === 'battery' && p.shield < MAX_SHIELD) {
        p.shield = Math.min(MAX_SHIELD, p.shield + BATTERY_SHIELD)
        this.pickups.delete(id)
        this.emitEvent({ t: 'event', name: 'sound', kind: 'pickup', x: p.x, y: p.y })
      } else if (item.kind === 'trap' && item.trapKind && p.traps.length < MAX_TRAPS_CARRIED) {
        p.traps.push(item.trapKind)
        this.pickups.delete(id)
        this.emitEvent({ t: 'event', name: 'sound', kind: 'pickup', x: p.x, y: p.y })
      } else if (item.kind === 'mystery') {
        this.pickups.delete(id)
        this.triggerMysteryBox(p)
      }
    }
  }

  private triggerMysteryBox(p: Player): void {
    // 50% шанс хорошого бонусу, 50% шанс смішного прокляття ("лайна")
    const good = Math.random() < 0.5
    if (good) {
      const roll = randomInt(0, 6)
      this.emitEvent({ t: 'event', name: 'sound', kind: 'pickup', x: p.x, y: p.y })
      if (roll === 0) {
        p.mysteryEffect = 'turbo'
        p.mysteryLabel = 'ТУРБО +55% ШВИДКОСТІ'
        p.mysteryTimer = 10
        p.mysteryGood = true
        p.dashCd = 0
        this.emitEvent({ t: 'event', name: 'notice', text: 'Сюрприз: ТУРБО-ПРИСКОРЕННЯ! +55% швидкості (10 с)' }, p.id)
      } else if (roll === 1) {
        p.mysteryEffect = 'berserk'
        p.mysteryLabel = 'БЕРСЕРК (+ШКОДА І ТЕМП)'
        p.mysteryTimer = 10
        p.mysteryGood = true
        this.emitEvent({ t: 'event', name: 'notice', text: 'Сюрприз: БЕРСЕРК! +60% темпу і +35% шкоди (10 с)' }, p.id)
      } else if (roll === 2) {
        p.hp = MAX_HP
        p.shield = MAX_SHIELD
        p.invulnTimer = Math.max(p.invulnTimer, 4.0)
        this.emitEvent({ t: 'event', name: 'notice', text: 'Сюрприз: ПОВНИЙ ХІЛ + ЩИТ + 4 с НЕВРАЗЛИВОСТІ!' }, p.id)
      } else if (roll === 3) {
        p.mysteryEffect = 'vampire'
        p.mysteryLabel = 'ВАМПІРИЗМ (ЛІКУЄ ВІД ШКОДИ)'
        p.mysteryTimer = 12
        p.mysteryGood = true
        this.emitEvent({ t: 'event', name: 'notice', text: 'Сюрприз: ВАМПІРИЗМ! Влучання лікують тебе (12 с)' }, p.id)
      } else if (roll === 4) {
        const leg = Math.random() < 0.5 ? this.rollTieredWeapon('golden') : this.rollTieredWeapon('legendary')
        this.spawnPickup(p.x + 26, p.y, leg.rarity === 'golden' ? 'golden_weapon' : 'weapon', leg)
        this.emitEvent({ t: 'event', name: 'notice', text: `Сюрприз: ${leg.rarity === 'golden' ? 'ЗОЛОТА' : 'ЛЕГЕНДАРНА'} ЗБРОЯ! Підбери [E]: ${leg.name}` }, p.id)
      } else {
        while (p.traps.length < MAX_TRAPS_CARRIED) {
          p.traps.push(TRAP_POOL[randomInt(0, TRAP_POOL.length)]!)
        }
        p.hp = Math.min(MAX_HP, p.hp + MEDKIT_HEAL)
        this.emitEvent({ t: 'event', name: 'notice', text: 'Сюрприз: НАБІР ПАСТОК + 35 HP!' }, p.id)
      }
    } else {
      const roll = randomInt(0, 7)
      this.emitEvent({ t: 'event', name: 'sound', kind: 'spook', x: p.x, y: p.y })
      if (roll === 0) {
        p.mysteryEffect = 'drunk'
        p.mysteryLabel = "П'ЯНИЙ (ХИТАЄ Й КРУТИТЬ)"
        p.mysteryTimer = 9
        p.mysteryGood = false
        this.emitEvent({ t: 'event', name: 'notice', text: "Сюрприз: П'ЯНИЙ! Світ поплив і приціл гуляє (9 с)" }, p.id)
      } else if (roll === 1) {
        p.mysteryEffect = 'mirror'
        p.mysteryLabel = 'ДЗЕРКАЛЬНЕ КЕРУВАННЯ'
        p.mysteryTimer = 8
        p.mysteryGood = false
        this.emitEvent({ t: 'event', name: 'notice', text: 'Сюрприз: ДЗЕРКАЛЬНЕ КЕРУВАННЯ! WASD навпаки (8 с)' }, p.id)
      } else if (roll === 2) {
        p.mysteryEffect = 'blind_fog'
        p.mysteryLabel = 'ОСОБИСТИЙ ТУМАН'
        p.mysteryTimer = 9
        p.mysteryGood = false
        this.emitEvent({ t: 'event', name: 'notice', text: 'Сюрприз: ГУСТИЙ ТУМАН В ОЧАХ! Нічого не видно (9 с)' }, p.id)
      } else if (roll === 3) {
        p.mysteryEffect = 'slippery'
        p.mysteryLabel = 'СЛИЗЬКІ ЧЕРЕВИКИ (ЛІД)'
        p.mysteryTimer = 8
        p.mysteryGood = false
        this.emitEvent({ t: 'event', name: 'notice', text: 'Сюрприз: СЛИЗЬКІ ЧЕРЕВИКИ! Заносить як на льоду (8 с)' }, p.id)
      } else if (roll === 4) {
        p.mysteryEffect = 'tiny_slow'
        p.mysteryLabel = 'РАВЛИК (-50% ШВИДКОСТІ)'
        p.mysteryTimer = 7
        p.mysteryGood = false
        this.emitEvent({ t: 'event', name: 'notice', text: 'Сюрприз: РАВЛИК! Швидкість впала вдвічі (7 с)' }, p.id)
      } else if (roll === 5) {
        p.mysteryEffect = 'jammed'
        p.mysteryLabel = 'ЗАКЛИНИЛО ЗБРОЮ!'
        p.mysteryTimer = 5
        p.mysteryGood = false
        this.emitEvent({ t: 'event', name: 'notice', text: 'Сюрприз: ЗАКЛИНИЛО ЗБРОЮ! Не можна стріляти 5 с!' }, p.id)
      } else {
        // Несподівана міні-міна під ноги!
        this.explode(p.x, p.y, 110, 28, null, 'Ящик-пастка', 'mine')
        this.emitEvent({ t: 'event', name: 'notice', text: 'Сюрприз: ТАМ БУЛА БОМБА! Бабах!' }, p.id)
      }
    }
  }

  private tryInteract(p: Player): void {
    // 1. Важелі лазерних воріт
    for (let i = 0; i < this.world.laserGates.length; i++) {
      const gate = this.world.laserGates[i]!
      if (Math.hypot(p.x - gate.leverX, p.y - gate.leverY) <= LEVER_INTERACT_RADIUS) {
        this.laserActive[i] = !this.laserActive[i]
        this.emitEvent({ t: 'event', name: 'sound', kind: 'pickup', x: gate.leverX, y: gate.leverY })
        return
      }
    }

    // 2. Фальшивий ящик (ворожий)
    for (const [tid, trap] of this.traps) {
      if (trap.kind === 'decoy' && trap.ownerId !== p.id && Math.hypot(p.x - trap.x, p.y - trap.y) <= 58) {
        this.traps.delete(tid)
        p.trapsHit += 1
        this.explode(trap.x, trap.y, DECOY_CRATE_RADIUS, DECOY_CRATE_DAMAGE, trap.ownerId, 'Фальшивий ящик', 'mine')
        return
      }
    }

    // 3. Підбір зброї / ремкомплекту / палива
    for (const [id, item] of this.pickups) {
      if (Math.hypot(p.x - item.x, p.y - item.y) > PICKUP_RADIUS + 16) continue
      if ((item.kind === 'weapon' || item.kind === 'golden_weapon') && item.weapon) {
        let targetSlot = p.weapons.findIndex((w) => w === null)
        if (targetSlot === -1) {
          targetSlot = p.slot === 0 ? 1 : p.slot
          const dropped = p.weapons[targetSlot]
          if (dropped) this.spawnPickup(p.x + 24, p.y, 'weapon', dropped)
        }
        p.weapons[targetSlot] = item.weapon
        p.ammo[targetSlot] = item.weapon.magSize
        p.slot = targetSlot
        p.reloadTimer = 0
        this.pickups.delete(id)
        this.emitEvent({ t: 'event', name: 'sound', kind: 'pickup', x: p.x, y: p.y })
        return
      }
      if (item.kind === 'repair' || item.kind === 'fuel') {
        // Якщо поруч техніка — ремонтуємо/заправляємо її
        for (const v of this.vehicles.values()) {
          if (!v.alive) continue
          if (Math.hypot(v.x - p.x, v.y - p.y) < 120) {
            if (item.kind === 'repair') v.armor = Math.min(v.maxArmor, v.armor + REPAIR_KIT_ARMOR)
            else v.fuel = Math.min(v.maxFuel, v.fuel + FUEL_CAN_AMOUNT)
            this.pickups.delete(id)
            this.emitEvent({ t: 'event', name: 'sound', kind: 'pickup', x: v.x, y: v.y })
            return
          }
        }
      }
    }

    // 4. Сісти в техніку
    for (const v of this.vehicles.values()) {
      if (!v.alive || v.driverId) continue
      if (Math.hypot(p.x - v.x, p.y - v.y) <= VEHICLE_INTERACT_RADIUS) {
        v.driverId = p.id
        p.vehicleId = v.id
        p.forgeTimer = 0
        p.x = v.x
        p.y = v.y
        if (v.kind === 'plane' && isOnRunway(this.world, v.x, v.y)) {
          v.airborne = true
          v.speed = VEHICLE_CONFIG.plane.minSpeed
        }
        this.emitEvent({ t: 'event', name: 'sound', kind: 'pickup', x: v.x, y: v.y })
        return
      }
    }

    // 5. Кузня (сплавити дві зброї за 5 с)
    if (Math.hypot(p.x - this.world.forge.x, p.y - this.world.forge.y) <= FORGE_RADIUS) {
      const filled = p.weapons.filter((w): w is WeaponData => w !== null)
      if (filled.length >= 2 && p.forgeTimer <= 0) {
        p.forgeTimer = 0.01
        this.emitEvent({ t: 'event', name: 'sound', kind: 'forge', x: p.x, y: p.y })
        this.emitEvent({ t: 'event', name: 'notice', text: 'Кування почалося (5 с)... Не рухайтесь!' }, p.id)
      }
    }
  }

  private completeForge(p: Player): void {
    const indices: number[] = []
    for (let i = 0; i < p.weapons.length; i++) {
      if (p.weapons[i]) indices.push(i)
    }
    if (indices.length < 2) return
    const firstIdx = indices.includes(p.slot) ? p.slot : indices[0]!
    const secondIdx = indices.find((i) => i !== firstIdx)!
    const first = p.weapons[firstIdx]!
    const second = p.weapons[secondIdx]!

    const forged = forgeWeapons(first, second, this.uid('fw'), this.seed + this.weaponSeq++ * 3571)
    p.weapons[firstIdx] = forged
    p.ammo[firstIdx] = forged.magSize
    p.weapons[secondIdx] = secondIdx === 0 ? createBasicWeapon('pistol', this.uid('w')) : null
    p.ammo[secondIdx] = 0
    p.slot = firstIdx
    p.forgesDone += 1
    this.emitEvent({ t: 'event', name: 'sound', kind: 'forge', x: p.x, y: p.y })
    this.emitEvent({ t: 'event', name: 'notice', text: `Сковано: ${forged.name}!` }, p.id)
  }

  private tryExitVehicle(p: Player): void {
    if (!p.vehicleId) return
    const v = this.vehicles.get(p.vehicleId)
    if (!v) {
      p.vehicleId = null
      return
    }
    if (v.kind === 'plane' && v.airborne) {
      // Посадка дозволена лише на смузі, інакше стрибок з парашутом!
      if (isOnRunway(this.world, v.x, v.y)) {
        v.airborne = false
        v.speed = 0
      } else {
        p.parachuteTimer = VEHICLE_CONFIG.plane.parachuteDuration
      }
    }
    v.driverId = null
    p.vehicleId = null
    p.x = clamp(v.x + Math.cos(v.angle + Math.PI * 0.5) * 44, PLAYER_RADIUS, MAP_SIZE - PLAYER_RADIUS)
    p.y = clamp(v.y + Math.sin(v.angle + Math.PI * 0.5) * 44, PLAYER_RADIUS, MAP_SIZE - PLAYER_RADIUS)
  }

  private placeTrap(p: Player): void {
    const kind = p.traps.shift()
    if (!kind) return
    p.trapCd = TRAP_PLACE_COOLDOWN
    const tx = p.x + Math.cos(p.aim) * 34
    const ty = p.y + Math.sin(p.aim) * 34
    const id = this.uid('tr')
    this.traps.set(id, {
      id,
      kind,
      ownerId: p.id,
      x: tx,
      y: ty,
      hp: TRAP_HP,
      armedTimer: 0.45,
    })
    this.emitEvent({ t: 'event', name: 'sound', kind: 'trap', x: tx, y: ty })
  }

  private startReload(p: Player): void {
    const w = p.weapons[p.slot]
    if (!w || w.magSize <= 0 || p.ammo[p.slot]! >= w.magSize) return
    p.reloadTimer = w.reloadTime
    p.reloadTotal = w.reloadTime
  }

  private tryShoot(p: Player): void {
    const w = p.weapons[p.slot]
    if (!w || p.fireCd > 0 || p.reloadTimer > 0) return
    if (p.mysteryEffect === 'jammed') return
    if (w.flaw === 'overheat' && p.overheatLock > 0) return

    if (w.magSize > 0) {
      if ((p.ammo[p.slot] ?? 0) <= 0) {
        this.startReload(p)
        return
      }
      p.ammo[p.slot] = (p.ammo[p.slot] ?? 1) - 1
      if (p.ammo[p.slot]! <= 0) this.startReload(p)
    }

    // Невразливість зникає після пострілу
    p.invulnTimer = 0
    const berserk = p.mysteryEffect === 'berserk'
    p.fireCd = 1 / (w.fireRate * (berserk ? 1.6 : 1))

    if (w.melee) {
      this.performSwordSwing(p, w)
      return
    }

    // Недоліки унікальної зброї
    if (w.flaw === 'recoil') {
      p.vx -= Math.cos(p.aim) * 290
      p.vy -= Math.sin(p.aim) * 290
    } else if (w.flaw === 'overheat') {
      p.overheat = Math.min(OVERHEAT_MAX, p.overheat + 19)
      if (p.overheat >= OVERHEAT_MAX) p.overheatLock = OVERHEAT_LOCK_TIME
    } else if (w.flaw === 'teleport_back' && Math.random() < 0.25) {
      const back = resolveWorldCollision(
        this.world,
        p.x - Math.cos(p.aim) * 58,
        p.y - Math.sin(p.aim) * 58,
        PLAYER_RADIUS,
      )
      p.x = back.x
      p.y = back.y
    } else if (w.flaw === 'loud') {
      this.loudPings.push({ x: p.x, y: p.y, ttl: 2.2 })
    }

    const lowGrav = this.weather === 'low_gravity'
    const speedMult = lowGrav ? LOW_GRAVITY_SPEED_MULT : 1
    const rangeMult = lowGrav ? LOW_GRAVITY_RANGE_MULT : 1

    const kind: SnapshotBullet['kind'] =
      w.splashRadius > 0
        ? 'rocket'
        : w.body === 'disc'
          ? 'disc'
          : w.body === 'bow'
            ? 'arrow'
            : 'bullet'

    for (let i = 0; i < w.pellets; i++) {
      const spreadOffset =
        w.pellets === 1
          ? (Math.random() - 0.5) * w.spread
          : ((i / (w.pellets - 1)) - 0.5) * w.spread + (Math.random() - 0.5) * 0.04
      const drunkOffset = p.mysteryEffect === 'drunk' ? (Math.random() - 0.5) * 0.28 : 0
      const angle = p.aim + spreadOffset + drunkOffset
      const spd = w.bulletSpeed * speedMult
      const life = (w.range * rangeMult) / spd
      const bid = this.uid('b')
      this.bullets.set(bid, {
        id: bid,
        ownerId: p.id,
        weaponId: w.id,
        weaponName: w.name,
        x: p.x + Math.cos(angle) * (PLAYER_RADIUS + 8),
        y: p.y + Math.sin(angle) * (PLAYER_RADIUS + 8),
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        speed: spd,
        r: kind === 'rocket' ? 7 : kind === 'disc' ? 6 : 4,
        damage: Math.round(w.damage * (berserk ? 1.35 : 1)),
        life,
        maxLife: life,
        color: w.color,
        kind,
        core: w.core,
        mutation: w.mutation,
        splashRadius: w.splashRadius,
        bouncesLeft: w.mutation === 'ricochet' ? 3 : 0,
        splitDone: false,
        boomerangReturned: false,
        portalCd: 0,
        aaTargetPlane: false,
      })
    }
    this.emitEvent({ t: 'event', name: 'sound', kind: 'shoot', x: p.x, y: p.y })
  }

  private performSwordSwing(p: Player, w: WeaponData): void {
    p.swordSwingTimer = 0.22
    this.emitEvent({ t: 'event', name: 'sound', kind: 'sword', x: p.x, y: p.y })

    // Відбиття ворожих куль у секторі удару!
    for (const b of this.bullets.values()) {
      if (b.ownerId === p.id) continue
      const dx = b.x - p.x
      const dy = b.y - p.y
      if (Math.hypot(dx, dy) > SWORD_DEFLECT_RADIUS) continue
      const angleToBullet = Math.atan2(dy, dx)
      const diff = Math.abs(Math.atan2(Math.sin(angleToBullet - p.aim), Math.cos(angleToBullet - p.aim)))
      if (diff <= SWORD_ARC * 0.65) {
        b.ownerId = p.id
        b.vx = Math.cos(p.aim) * b.speed * 1.15
        b.vy = Math.sin(p.aim) * b.speed * 1.15
        b.life = Math.max(b.life, 0.7)
        p.bulletsDeflected += 1
        this.emitEvent({ t: 'event', name: 'sound', kind: 'deflect', x: b.x, y: b.y })
      }
    }

    // Удар по ворогах
    for (const other of this.players.values()) {
      if (other.id === p.id || !other.alive || other.vehicleId) continue
      const dx = other.x - p.x
      const dy = other.y - p.y
      if (Math.hypot(dx, dy) > w.range + PLAYER_RADIUS) continue
      const ang = Math.atan2(dy, dx)
      const diff = Math.abs(Math.atan2(Math.sin(ang - p.aim), Math.cos(ang - p.aim)))
      if (diff <= SWORD_ARC * 0.6) {
        this.damagePlayer(other, w.damage, p.id, w.name, p.x, p.y, false, w.id)
      }
    }

    // Удар по ящиках/бочках
    for (const prop of this.props.values()) {
      if (!prop.alive) continue
      if (Math.hypot(prop.x - p.x, prop.y - p.y) <= w.range + 22) {
        this.damageProp(prop, w.damage, p.id)
      }
    }
  }

  private stepVehicles(dt: number): void {
    const stormMult = this.weather === 'magnetic_storm' ? MAGNETIC_STORM_VEHICLE_MULT : 1

    for (const v of this.vehicles.values()) {
      if (!v.alive) {
        v.respawnTimer -= dt
        if (v.respawnTimer <= 0) {
          v.alive = true
          v.x = v.spawnX
          v.y = v.spawnY
          v.vx = 0
          v.vy = 0
          v.speed = 0
          v.angle = v.spawnAngle
          v.turretAngle = v.spawnAngle
          v.armor = v.maxArmor
          v.fuel = v.maxFuel
          v.driverId = null
          v.airborne = false
          v.bombs = v.kind === 'plane' ? VEHICLE_CONFIG.plane.bombsMax : 0
          v.heat = 0
          v.heatLock = 0
          v.disabledTimer = 0
          v.shockImmunity = 0
        }
        continue
      }

      if (v.fireCd > 0) v.fireCd = Math.max(0, v.fireCd - dt)
      if (v.altCd > 0) v.altCd = Math.max(0, v.altCd - dt)
      if (v.disabledTimer > 0) v.disabledTimer = Math.max(0, v.disabledTimer - dt)
      if (v.shockImmunity > 0) v.shockImmunity = Math.max(0, v.shockImmunity - dt)
      if (v.magnetSlowTimer > 0) v.magnetSlowTimer = Math.max(0, v.magnetSlowTimer - dt)
      if (v.heatLock > 0) {
        v.heatLock = Math.max(0, v.heatLock - dt)
        v.heat = Math.max(0, v.heat - 32 * dt)
      } else if (v.heat > 0) {
        v.heat = Math.max(0, v.heat - 22 * dt)
      }

      const driver = v.driverId ? this.players.get(v.driverId) : null
      if (driver && !driver.alive) {
        v.driverId = null
      }

      const slowFactor = (v.magnetSlowTimer > 0 ? 0.18 : 1) * stormMult

      if (driver && driver.alive && v.disabledTimer <= 0) {
        v.turretAngle = driver.aim
        const ax = axesFromKeys(driver.keys)

        if (v.kind === 'car') {
          const cfg = VEHICLE_CONFIG.car
          const biome = getBiomeAt(this.world, v.x, v.y)
          const biomeMult = biome === 'desert' ? DESERT_CAR_SPEED_MULT : biome === 'swamp' ? SWAMP_SPEED_MULT : 1
          const hasFuel = v.fuel > 0
          const throttle = hasFuel ? -ax.y : 0 // W = газ, S = гальмо/задній
          const steer = ax.x

          if (Math.abs(throttle) > 0) {
            v.fuel = Math.max(0, v.fuel - cfg.fuelBurnPerSec * dt)
          }

          const forwardX = Math.cos(v.angle)
          const forwardY = Math.sin(v.angle)
          v.vx += forwardX * throttle * cfg.accel * biomeMult * slowFactor * dt
          v.vy += forwardY * throttle * cfg.accel * biomeMult * slowFactor * dt

          const curSpd = Math.hypot(v.vx, v.vy)
          if (curSpd > 20) {
            const turnSign = v.vx * forwardX + v.vy * forwardY >= -10 ? 1 : -1
            v.angle = normalizeAngle(v.angle + steer * cfg.turnRate * turnSign * dt)
          }

          // Дрифт: бічна швидкість гаситься повільніше, даючи занос
          const fX = Math.cos(v.angle)
          const fY = Math.sin(v.angle)
          const rX = -fY
          const rY = fX
          const fwdVel = v.vx * fX + v.vy * fY
          const latVel = (v.vx * rX + v.vy * rY) * Math.exp(-cfg.driftGrip * dt)
          const maxSpd = cfg.maxSpeed * biomeMult * slowFactor
          const clampedFwd = clamp(fwdVel * Math.exp(-cfg.drag * (throttle === 0 ? 1 : 0.25) * dt), -maxSpd * 0.45, maxSpd)
          v.vx = fX * clampedFwd + rX * latVel
          v.vy = fY * clampedFwd + rY * latVel
          v.speed = Math.hypot(v.vx, v.vy)

          const res = resolveWorldCollision(this.world, v.x + v.vx * dt, v.y + v.vy * dt, cfg.radius, {
            blockedByForest: true,
          })
          v.x = res.x
          v.y = res.y
          if (res.hitWall) {
            v.vx *= 0.45
            v.vy *= 0.45
          }

          // Таран пішоходів на швидкості
          if (v.speed >= cfg.ramMinSpeed) {
            for (const other of this.players.values()) {
              if (other.id === driver.id || !other.alive || other.vehicleId) continue
              if (Math.hypot(other.x - v.x, other.y - v.y) < cfg.radius + PLAYER_RADIUS + 4) {
                const wasAlive = other.alive
                this.damagePlayer(other, cfg.ramDamage, driver.id, 'Таран машиною', v.x, v.y)
                other.vx += v.vx * 0.9
                other.vy += v.vy * 0.9
                if (wasAlive && !other.alive) driver.ramKills += 1
              }
            }
          }

          // Кулемет на машині
          if ((driver.keys & KEY.fire) !== 0 && v.fireCd <= 0) {
            v.fireCd = cfg.gunCooldown
            this.spawnVehicleBullet(v, driver.id, v.turretAngle, cfg.gunDamage, cfg.gunSpeed, cfg.gunRange, 'bullet', 0, 0xffd166)
          }
        } else if (v.kind === 'plane') {
          const cfg = VEHICLE_CONFIG.plane
          if (!v.airborne && -ax.y > 0 && v.fuel > 0 && isOnRunway(this.world, v.x, v.y)) {
            v.airborne = true
            v.speed = cfg.minSpeed
          }
          if (v.airborne) {
            v.fuel = Math.max(0, v.fuel - cfg.fuelBurnPerSec * dt)
            if (v.fuel <= 0) {
              // Паливо закінчилося в повітрі — пілот стрибає з парашутом!
              driver.parachuteTimer = cfg.parachuteDuration
              driver.vehicleId = null
              v.driverId = null
              this.destroyVehicle(v, null)
              continue
            }
            v.angle = normalizeAngle(v.angle + ax.x * cfg.turnRate * dt)
            const accel = -ax.y * cfg.accel
            v.speed = clamp(v.speed + accel * dt, cfg.minSpeed * slowFactor, cfg.maxSpeed * slowFactor)
            v.vx = Math.cos(v.angle) * v.speed
            v.vy = Math.sin(v.angle) * v.speed
            v.x = clamp(v.x + v.vx * dt, cfg.radius, MAP_SIZE - cfg.radius)
            v.y = clamp(v.y + v.vy * dt, cfg.radius, MAP_SIZE - cfg.radius)
          } else {
            // На землі можна розвертатися на смузі й відстрілюватися
            v.angle = normalizeAngle(v.angle + ax.x * cfg.turnRate * 0.7 * dt)
          }

          // Літак може стріляти по наземних цілях (і в повітрі, і на землі) за напрямком прицілу миші!
          if ((driver.keys & KEY.fire) !== 0 && v.fireCd <= 0) {
            v.fireCd = cfg.gunCooldown
            this.spawnVehicleBullet(v, driver.id, driver.aim, cfg.gunDamage, cfg.gunSpeed, cfg.gunRange, 'bullet', 0, 0x90e0ef)
          }
          // 3 бомби по наземних цілях (ПКМ або Пробіл)
          if (v.airborne && (driver.keys & KEY.altFire) !== 0 && v.altCd <= 0 && v.bombs > 0) {
            v.altCd = cfg.bombCooldown
            v.bombs -= 1
            this.explode(v.x, v.y, cfg.bombRadius, cfg.bombDamage, driver.id, 'Авіабомба', 'rocket')
          }
        } else if (v.kind === 'mech') {
          const cfg = VEHICLE_CONFIG.mech
          const len = Math.hypot(ax.x, ax.y)
          const mx = len > 1 ? ax.x / len : ax.x
          const my = len > 1 ? ax.y / len : ax.y
          const biome = getBiomeAt(this.world, v.x, v.y)
          const spd = cfg.maxSpeed * slowFactor * (biome === 'swamp' ? SWAMP_SPEED_MULT : 1)
          v.vx = mx * spd
          v.vy = my * spd
          if (len > 0.1) v.angle = normalizeAngle(Math.atan2(my, mx))
          const res = resolveWorldCollision(this.world, v.x + v.vx * dt, v.y + v.vy * dt, cfg.radius)
          v.x = res.x
          v.y = res.y

          // Ракети робота (перегрівається)
          if ((driver.keys & KEY.fire) !== 0 && v.fireCd <= 0 && v.heatLock <= 0) {
            v.fireCd = cfg.rocketCooldown
            v.heat = Math.min(OVERHEAT_MAX, v.heat + cfg.rocketHeat)
            if (v.heat >= OVERHEAT_MAX) v.heatLock = OVERHEAT_LOCK_TIME
            this.spawnVehicleBullet(v, driver.id, v.turretAngle, cfg.rocketDamage, cfg.rocketSpeed, cfg.rocketRange, 'rocket', cfg.rocketRadius, 0xff6b35)
          }
          // Удар по землі (ПКМ)
          if ((driver.keys & KEY.altFire) !== 0 && v.altCd <= 0 && v.heatLock <= 0) {
            v.altCd = cfg.slamCooldown
            v.heat = Math.min(OVERHEAT_MAX, v.heat + cfg.slamHeat)
            if (v.heat >= OVERHEAT_MAX) v.heatLock = OVERHEAT_LOCK_TIME
            this.emitEvent({ t: 'event', name: 'sound', kind: 'slam', x: v.x, y: v.y })
            this.explode(v.x, v.y, cfg.slamRadius, cfg.slamDamage, driver.id, 'Удар робота', 'vehicle')
          }
        }

        driver.x = v.x
        driver.y = v.y
      } else {
        // Вільний вибіг без пілота
        if (v.kind === 'plane' && v.airborne) {
          v.x = clamp(v.x + Math.cos(v.angle) * v.speed * dt, 40, MAP_SIZE - 40)
          v.y = clamp(v.y + Math.sin(v.angle) * v.speed * dt, 40, MAP_SIZE - 40)
          v.fuel = Math.max(0, v.fuel - dt * 2)
          if (v.fuel <= 0) this.destroyVehicle(v, null)
        } else {
          v.vx *= Math.exp(-4 * dt)
          v.vy *= Math.exp(-4 * dt)
          const res = resolveWorldCollision(this.world, v.x + v.vx * dt, v.y + v.vy * dt, VEHICLE_CONFIG[v.kind].radius)
          v.x = res.x
          v.y = res.y
        }
      }
    }
  }

  private spawnVehicleBullet(
    v: VehicleEntity,
    ownerId: string,
    angle: number,
    damage: number,
    speed: number,
    range: number,
    kind: SnapshotBullet['kind'],
    splashRadius: number,
    color: number,
  ): void {
    const bid = this.uid('vb')
    const r = VEHICLE_CONFIG[v.kind].radius + 8
    this.bullets.set(bid, {
      id: bid,
      ownerId,
      weaponId: v.id,
      weaponName: VEHICLE_CONFIG[v.kind].name,
      x: v.x + Math.cos(angle) * r,
      y: v.y + Math.sin(angle) * r,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      speed,
      r: kind === 'rocket' ? 7 : 4,
      damage,
      life: range / speed,
      maxLife: range / speed,
      color,
      kind,
      splashRadius,
      bouncesLeft: 0,
      splitDone: false,
      boomerangReturned: false,
      portalCd: 0,
      aaTargetPlane: false,
    })
    this.emitEvent({ t: 'event', name: 'sound', kind: 'shoot', x: v.x, y: v.y })
  }

  private damageVehicle(v: VehicleEntity, amount: number, attackerId: string | null, shock = false): void {
    if (!v.alive) return
    v.armor -= amount
    if (shock && v.shockImmunity <= 0) {
      v.disabledTimer = SHOCK_VEHICLE_DISABLE
      v.shockImmunity = SHOCK_VEHICLE_DISABLE + SHOCK_VEHICLE_IMMUNITY
      this.emitEvent({ t: 'event', name: 'sound', kind: 'shock', x: v.x, y: v.y })
    }
    this.emitEvent({ t: 'event', name: 'hit', x: v.x, y: v.y, damage: Math.round(amount), targetId: v.id, fromX: v.x, fromY: v.y })
    if (v.armor <= 0) {
      this.destroyVehicle(v, attackerId)
    }
  }

  private destroyVehicle(v: VehicleEntity, attackerId: string | null): void {
    if (!v.alive) return
    v.alive = false
    v.respawnTimer = VEHICLE_RESPAWN_SEC
    const driver = v.driverId ? this.players.get(v.driverId) : null
    if (driver) {
      driver.vehicleId = null
      driver.invulnTimer = Math.max(driver.invulnTimer, EJECT_INVULN)
      if (v.kind === 'plane' && v.airborne) {
        driver.parachuteTimer = VEHICLE_CONFIG.plane.parachuteDuration
      }
    }
    v.driverId = null
    v.airborne = false
    this.explode(v.x, v.y, VEHICLE_EXPLOSION_RADIUS, VEHICLE_EXPLOSION_DAMAGE, attackerId, 'Вибух техніки', 'vehicle')
  }

  private stepBullets(dt: number): void {
    for (const [id, b] of this.bullets) {
      b.life -= dt
      if (b.portalCd > 0) b.portalCd -= dt
      if (b.life <= 0) {
        if (b.splashRadius > 0) {
          this.explode(b.x, b.y, b.splashRadius, b.damage, b.ownerId, b.weaponName, 'rocket', b.weaponId)
        }
        this.bullets.delete(id)
        continue
      }

      // Мутація: самонаведення (наводиться і на гравців, і на літачки/техніку!)
      if (b.mutation === 'homing') {
        let nearest: { x: number; y: number } | null = null
        let bestD = 420
        for (const p of this.players.values()) {
          if (p.id === b.ownerId || !p.alive) continue
          const d = Math.hypot(p.x - b.x, p.y - b.y)
          if (d < bestD) {
            bestD = d
            nearest = p
          }
        }
        for (const v of this.vehicles.values()) {
          if (!v.alive || !v.driverId || v.driverId === b.ownerId) continue
          const d = Math.hypot(v.x - b.x, v.y - b.y)
          if (d < bestD) {
            bestD = d
            nearest = v
          }
        }
        if (nearest) {
          const desired = Math.atan2(nearest.y - b.y, nearest.x - b.x)
          const cur = Math.atan2(b.vy, b.vx)
          const diff = Math.atan2(Math.sin(desired - cur), Math.cos(desired - cur))
          const nextAng = cur + clamp(diff, -4.2 * dt, 4.2 * dt)
          b.vx = Math.cos(nextAng) * b.speed
          b.vy = Math.sin(nextAng) * b.speed
        }
      }

      // Мутація: бумеранг
      if (b.mutation === 'boomerang' && !b.boomerangReturned && b.life < b.maxLife * 0.5) {
        b.boomerangReturned = true
        b.vx = -b.vx
        b.vy = -b.vy
      }

      // Мутація: розділення кулі на 2 в польоті
      if (b.mutation === 'split' && !b.splitDone && b.life < b.maxLife * 0.68) {
        b.splitDone = true
        const base = Math.atan2(b.vy, b.vx)
        for (const delta of [-0.22, 0.22]) {
          const sid = this.uid('bs')
          this.bullets.set(sid, {
            ...b,
            id: sid,
            vx: Math.cos(base + delta) * b.speed,
            vy: Math.sin(base + delta) * b.speed,
            damage: Math.round(b.damage * 0.65),
            splitDone: true,
          })
        }
      }

      const prevX = b.x
      const prevY = b.y
      b.x += b.vx * dt
      b.y += b.vy * dt

      // Межі карти
      if (b.x < 0 || b.x > MAP_SIZE || b.y < 0 || b.y > MAP_SIZE) {
        this.bullets.delete(id)
        continue
      }

      // Портали переносять кулі!
      if (b.portalCd <= 0) {
        for (const portal of this.world.portals) {
          if (Math.hypot(b.x - portal.x, b.y - portal.y) < portal.r * 0.85) {
            const dest = this.world.portals.find((o) => o.id === portal.pairId)
            if (dest) {
              b.x = dest.x
              b.y = dest.y
              b.portalCd = 0.25
              break
            }
          }
        }
      }

      // Стіни (якщо немає пробиття стін і не зенітка)
      if (b.mutation !== 'pierce' && !b.aaTargetPlane) {
        const hitW = pointHitsWall(this.world, b.x, b.y, b.r)
        if (hitW) {
          if (b.bouncesLeft > 0) {
            b.bouncesLeft -= 1
            // Відбиття по осі
            if (prevX < hitW.x || prevX > hitW.x + hitW.w) b.vx = -b.vx
            else b.vy = -b.vy
            b.x = prevX
            b.y = prevY
          } else {
            if (b.splashRadius > 0) {
              this.explode(b.x, b.y, b.splashRadius, b.damage, b.ownerId, b.weaponName, 'rocket', b.weaponId)
            }
            this.bullets.delete(id)
            continue
          }
        }
      }

      // Постріл у важіль лазерних воріт перемикає його
      for (let i = 0; i < this.world.laserGates.length; i++) {
        const g = this.world.laserGates[i]!
        if (Math.hypot(b.x - g.leverX, b.y - g.leverY) < 20) {
          this.laserActive[i] = !this.laserActive[i]
          this.bullets.delete(id)
          break
        }
      }
      if (!this.bullets.has(id)) continue

      // Влучання в техніку (включно з літачками в повітрі та на землі!)
      let hit = false
      for (const v of this.vehicles.values()) {
        if (!v.alive) continue
        if (v.driverId === b.ownerId) continue
        if (b.aaTargetPlane && v.kind !== 'plane') continue
        const r = VEHICLE_CONFIG[v.kind].radius + (v.kind === 'plane' ? 10 : 0)
        if (Math.hypot(b.x - v.x, b.y - v.y) <= r + b.r) {
          this.damageVehicle(v, b.damage, b.ownerId, b.core === 'shock')
          if (b.splashRadius > 0) {
            this.explode(b.x, b.y, b.splashRadius, b.damage * 0.7, b.ownerId, b.weaponName, 'rocket', b.weaponId)
          }
          hit = true
          break
        }
      }
      if (hit) {
        this.bullets.delete(id)
        continue
      }

      // Влучання в гравців (пішоходів)
      if (!b.aaTargetPlane) {
        for (const p of this.players.values()) {
          if (!p.alive || p.vehicleId || p.id === b.ownerId) continue
          if (Math.hypot(b.x - p.x, b.y - p.y) <= PLAYER_RADIUS + b.r) {
            this.damagePlayer(p, b.damage, b.ownerId, b.weaponName, prevX, prevY, false, b.weaponId)
            this.applyCoreEffects(b, p)
            if (b.splashRadius > 0) {
              this.explode(b.x, b.y, b.splashRadius, b.damage * 0.65, b.ownerId, b.weaponName, 'rocket', b.weaponId)
            }
            hit = true
            break
          }
        }
        if (hit) {
          this.bullets.delete(id)
          continue
        }
      }

      // Влучання в пастки (пастки можна розстріляти)
      for (const [tid, trap] of this.traps) {
        if (Math.hypot(b.x - trap.x, b.y - trap.y) <= 22 + b.r) {
          trap.hp -= b.damage
          if (trap.hp <= 0) {
            this.traps.delete(tid)
            if (trap.kind === 'mine' || trap.kind === 'decoy') {
              this.explode(trap.x, trap.y, MINE_BLAST_RADIUS * 0.8, MINE_DAMAGE * 0.7, b.ownerId, 'Підрив пастки', 'mine')
            }
          }
          hit = true
          break
        }
      }
      if (hit) {
        this.bullets.delete(id)
        continue
      }

      // Влучання в бочки та ящики
      for (const prop of this.props.values()) {
        if (!prop.alive) continue
        if (Math.hypot(b.x - prop.x, b.y - prop.y) <= 24 + b.r) {
          this.damageProp(prop, b.damage, b.ownerId)
          hit = true
          break
        }
      }
      if (hit) {
        this.bullets.delete(id)
      }
    }
  }

  private applyCoreEffects(b: Bullet, target: Player): void {
    if (!b.core) return
    if (b.core === 'fire') {
      target.burnTimer = BURN_DURATION
      target.burnOwnerId = b.ownerId
    } else if (b.core === 'poison') {
      target.poisonTimer = POISON_DURATION
      target.poisonOwnerId = b.ownerId
    } else if (b.core === 'ice') {
      target.slowTimer = SLOW_DURATION
    } else if (b.core === 'shock') {
      // Ланцюг струму на сусідніх ворогів
      for (const other of this.players.values()) {
        if (other.id === target.id || other.id === b.ownerId || !other.alive) continue
        if (Math.hypot(other.x - target.x, other.y - target.y) <= CHAIN_LIGHTNING_RADIUS) {
          this.damagePlayer(
            other,
            Math.round(b.damage * CHAIN_LIGHTNING_DAMAGE_MULT),
            b.ownerId,
            b.weaponName,
            target.x,
            target.y,
            false,
            b.weaponId,
          )
          this.emitEvent({ t: 'event', name: 'sound', kind: 'shock', x: other.x, y: other.y })
        }
      }
    } else if (b.core === 'gravity') {
      // Притягує ворогів у радіусі до точки влучання
      for (const other of this.players.values()) {
        if (other.id === b.ownerId || !other.alive || other.vehicleId) continue
        const dx = target.x - other.x
        const dy = target.y - other.y
        const d = Math.hypot(dx, dy)
        if (d > 8 && d <= GRAVITY_PULL_RADIUS) {
          other.vx += (dx / d) * GRAVITY_PULL_FORCE
          other.vy += (dy / d) * GRAVITY_PULL_FORCE
        }
      }
    }
  }

  private damageProp(prop: PropEntity, amount: number, attackerId: string | null): void {
    if (!prop.alive) return
    prop.hp -= amount
    if (prop.hp > 0) return
    prop.alive = false
    prop.respawnTimer = DESTRUCTIBLE_RESPAWN_SEC
    if (prop.kind === 'barrel') {
      this.explode(prop.x, prop.y, BARREL_EXPLOSION_RADIUS, BARREL_EXPLOSION_DAMAGE, attackerId, 'Вибух бочки', 'barrel')
    } else {
      // З ящика падає зброя з 4 рідкостей (звичайна/рідкісна/легендарна/золота), унікальна зброя або лут
      const roll = Math.random()
      if (roll < 0.42) {
        const w = this.rollTieredWeapon()
        this.spawnPickup(prop.x, prop.y, w.rarity === 'golden' ? 'golden_weapon' : 'weapon', w)
      } else if (roll < 0.68) {
        const uw = generateUniqueWeapon(this.seed + this.weaponSeq++ * 4871, this.uid('uw'))
        this.spawnPickup(prop.x, prop.y, uw.rarity === 'golden' ? 'golden_weapon' : 'weapon', uw)
      } else if (roll < 0.82) {
        this.spawnPickup(prop.x, prop.y, Math.random() < 0.5 ? 'medkit' : 'battery')
      } else if (roll < 0.91) {
        this.spawnPickup(prop.x, prop.y, Math.random() < 0.5 ? 'repair' : 'fuel')
      } else {
        const tk = TRAP_POOL[randomInt(0, TRAP_POOL.length)]!
        this.spawnPickup(prop.x, prop.y, 'trap', undefined, tk)
      }
    }
  }

  private explode(
    x: number,
    y: number,
    radius: number,
    damage: number,
    ownerId: string | null,
    weaponName: string,
    kind: 'barrel' | 'rocket' | 'vehicle' | 'meteor' | 'mine',
    weaponId?: string,
  ): void {
    this.emitEvent({ t: 'event', name: 'explosion', x: round1(x), y: round1(y), r: radius, kind })

    for (const p of this.players.values()) {
      if (!p.alive || p.vehicleId) continue
      const d = Math.hypot(p.x - x, p.y - y)
      if (d <= radius) {
        const falloff = 1 - (d / radius) * 0.55
        this.damagePlayer(p, damage * falloff, ownerId, weaponName, x, y, false, weaponId)
      }
    }

    for (const v of this.vehicles.values()) {
      if (!v.alive) continue
      const d = Math.hypot(v.x - x, v.y - y)
      if (d <= radius + VEHICLE_CONFIG[v.kind].radius) {
        const falloff = 1 - Math.min(1, d / (radius + 40)) * 0.5
        this.damageVehicle(v, damage * falloff, ownerId)
      }
    }

    // Ланцюгова реакція бочок
    for (const prop of this.props.values()) {
      if (!prop.alive) continue
      const d = Math.hypot(prop.x - x, prop.y - y)
      if (d > 4 && d <= radius) {
        this.damageProp(prop, damage * 0.9, ownerId)
      }
    }
  }

  private damagePlayer(
    victim: Player,
    amount: number,
    attackerId: string | null,
    weaponName: string,
    fromX: number,
    fromY: number,
    isDot = false,
    weaponId?: string,
  ): void {
    if (!victim.alive || victim.invulnTimer > 0 || amount <= 0) return

    let remaining = amount
    if (victim.shield > 0) {
      const absorbed = Math.min(victim.shield, remaining)
      victim.shield -= absorbed
      remaining -= absorbed
    }
    victim.hp -= remaining

    if (attackerId && attackerId !== victim.id) {
      const attacker = this.players.get(attackerId)
      if (attacker) {
        attacker.damageDealt += amount
        if (attacker.alive && attacker.mysteryEffect === 'vampire') {
          attacker.hp = Math.min(MAX_HP, attacker.hp + amount * 0.35)
        }
      }
    }

    if (!isDot || this.tick % 10 === 0) {
      this.emitEvent({
        t: 'event',
        name: 'hit',
        x: round1(victim.x),
        y: round1(victim.y),
        damage: Math.max(1, Math.round(amount)),
        targetId: victim.id,
        fromX: round1(fromX),
        fromY: round1(fromY),
      })
    }

    if (victim.hp <= 0) {
      this.killPlayer(victim, attackerId, weaponName, weaponId)
    }
  }

  private killPlayer(victim: Player, attackerId: string | null, weaponName: string, weaponId?: string): void {
    victim.alive = false
    victim.hp = 0
    victim.shield = 0
    victim.deaths += 1
    const wasBounty = victim.streak >= BOUNTY_STREAK
    victim.streak = 0
    victim.respawnTimer = RESPAWN_TIME
    victim.ghost = true
    victim.ghostTimer = GHOST_DURATION
    victim.ghostUsed = false
    victim.lastKillerId = attackerId && attackerId !== victim.id ? attackerId : null
    victim.forgeTimer = 0
    victim.burnTimer = 0
    victim.poisonTimer = 0

    // Випадає унікальна зброя з історією після смерті власника!
    for (let i = 1; i < victim.weapons.length; i++) {
      const w = victim.weapons[i]
      if (w && w.kind === 'unique') {
        this.spawnPickup(victim.x + (i - 1) * 28, victim.y, 'weapon', w)
        victim.weapons[i] = null
        victim.ammo[i] = 0
      }
    }

    const killer = attackerId && attackerId !== victim.id ? this.players.get(attackerId) : null
    if (killer) {
      const gain = wasBounty ? BOUNTY_FRAGS : 1
      killer.frags += gain
      killer.streak += 1

      // Зброя росте після 3 фрагів!
      if (weaponId) {
        const usedWeapon = killer.weapons.find((w) => w && w.id === weaponId)
        if (usedWeapon && usedWeapon.kind === 'unique') {
          if (!usedWeapon.firstVictim) usedWeapon.firstVictim = victim.nick
          usedWeapon.frags += 1
          if (usedWeapon.frags >= WEAPON_EVOLVE_FRAGS && !usedWeapon.evolved) {
            evolveWeapon(usedWeapon)
            this.emitEvent({
              t: 'event',
              name: 'notice',
              text: `Зброя виросла: ${usedWeapon.name}!`,
            }, killer.id)
          }
        }
      }

      this.emitEvent({
        t: 'event',
        name: 'kill',
        killerId: killer.id,
        killerNick: killer.nick,
        victimId: victim.id,
        victimNick: victim.nick,
        weapon: weaponName,
        bounty: wasBounty,
      })

      if (killer.frags >= FRAGS_TO_WIN) {
        this.finishMatch('frags')
      }
    } else {
      this.emitEvent({
        t: 'event',
        name: 'kill',
        killerId: '',
        killerNick: 'Острів',
        victimId: victim.id,
        victimNick: victim.nick,
        weapon: weaponName,
        bounty: false,
      })
    }
  }

  private stepHazards(dt: number): void {
    const timeSec = this.tick * TICK_DT

    // Шипи за ритмом
    for (const sp of this.world.spikes) {
      const phase = (timeSec + sp.phaseOffset) % SPIKE_CYCLE_SEC
      const active = phase < SPIKE_ACTIVE_SEC
      if (!active) continue
      if (this.tick % 12 !== 0) continue
      for (const p of this.players.values()) {
        if (!p.alive || p.vehicleId) continue
        if (p.x >= sp.x && p.x <= sp.x + sp.w && p.y >= sp.y && p.y <= sp.y + sp.h) {
          this.damagePlayer(p, SPIKE_DAMAGE, null, 'Шипи', p.x, p.y)
        }
      }
    }

    // Лазерні ворота
    if (this.tick % 10 === 0) {
      for (let i = 0; i < this.world.laserGates.length; i++) {
        if (!this.laserActive[i]) continue
        const g = this.world.laserGates[i]!
        for (const p of this.players.values()) {
          if (!p.alive || p.vehicleId) continue
          if (pointToSegmentDist(p.x, p.y, g.x1, g.y1, g.x2, g.y2) < PLAYER_RADIUS + 6) {
            this.damagePlayer(p, LASER_DAMAGE, null, 'Лазерні ворота', p.x, p.y)
          }
        }
      }
    }

    // Вогняні ями (постійно палають і підпалюють)
    if (this.tick % 10 === 0) {
      for (const pit of this.world.firePits) {
        for (const p of this.players.values()) {
          if (!p.alive || p.vehicleId) continue
          if (Math.hypot(p.x - pit.x, p.y - pit.y) < pit.r + PLAYER_RADIUS * 0.5) {
            p.burnTimer = Math.max(p.burnTimer, BURN_DURATION)
            p.burnOwnerId = null
            this.damagePlayer(p, 14, null, 'Вогняна яма', pit.x, pit.y)
          }
        }
      }
    }

    // Газові вогнемети (ритмічний струмінь вогню)
    if (this.tick % 8 === 0) {
      for (const jet of this.world.flameJets) {
        const phase = (timeSec + jet.phaseOffset) % 4.5
        if (phase < 2.9) continue // 0..2.1 вимк, 2.1..2.9 попередження, 2.9..4.5 вогонь
        const endX = jet.x + Math.cos(jet.angle) * jet.length
        const endY = jet.y + Math.sin(jet.angle) * jet.length
        for (const p of this.players.values()) {
          if (!p.alive || p.vehicleId) continue
          if (pointToSegmentDist(p.x, p.y, jet.x, jet.y, endX, endY) < jet.width * 0.5 + PLAYER_RADIUS) {
            p.burnTimer = Math.max(p.burnTimer, BURN_DURATION)
            p.burnOwnerId = null
            this.damagePlayer(p, 18, null, 'Вогнеметна перешкода', jet.x, jet.y)
          }
        }
      }
    }

    // Зенітні вежі стріляють по літачках у повітрі
    for (let i = 0; i < this.world.aaTurrets.length; i++) {
      this.aaCooldowns[i] = Math.max(0, (this.aaCooldowns[i] ?? 0) - dt)
      if (this.aaCooldowns[i]! > 0) continue
      const aa = this.world.aaTurrets[i]!
      for (const v of this.vehicles.values()) {
        if (!v.alive || v.kind !== 'plane' || !v.airborne) continue
        const d = Math.hypot(v.x - aa.x, v.y - aa.y)
        if (d <= AA_TURRET_RANGE) {
          this.aaCooldowns[i] = AA_TURRET_COOLDOWN
          const ang = Math.atan2(v.y - aa.y, v.x - aa.x)
          const bid = this.uid('aa')
          this.bullets.set(bid, {
            id: bid,
            ownerId: '',
            weaponId: aa.id,
            weaponName: 'Зенітна вежа',
            x: aa.x,
            y: aa.y,
            vx: Math.cos(ang) * AA_TURRET_SPEED,
            vy: Math.sin(ang) * AA_TURRET_SPEED,
            speed: AA_TURRET_SPEED,
            r: 5,
            damage: AA_TURRET_DAMAGE,
            life: AA_TURRET_RANGE / AA_TURRET_SPEED,
            maxLife: AA_TURRET_RANGE / AA_TURRET_SPEED,
            color: 0xff4d6d,
            kind: 'aa',
            splashRadius: 0,
            bouncesLeft: 0,
            splitDone: false,
            boomerangReturned: false,
            portalCd: 0,
            aaTargetPlane: true,
          })
          break
        }
      }
    }
  }

  private stepTraps(dt: number): void {
    for (const [id, trap] of this.traps) {
      if (trap.armedTimer > 0) {
        trap.armedTimer -= dt
        continue
      }

      // Магнітна пастка зупиняє техніку
      if (trap.kind === 'magnet') {
        let triggered = false
        for (const v of this.vehicles.values()) {
          if (!v.alive || v.kind === 'plane') continue
          if (Math.hypot(v.x - trap.x, v.y - trap.y) <= MAGNET_TRAP_RADIUS) {
            v.magnetSlowTimer = MAGNET_TRAP_DURATION
            v.vx *= 0.2
            v.vy *= 0.2
            triggered = true
          }
        }
        if (triggered) {
          this.emitEvent({ t: 'event', name: 'sound', kind: 'shock', x: trap.x, y: trap.y })
          this.traps.delete(id)
        }
        continue
      }

      for (const p of this.players.values()) {
        if (!p.alive || p.vehicleId) continue
        if (p.id === trap.ownerId && trap.kind !== 'bounce') continue
        if (Math.hypot(p.x - trap.x, p.y - trap.y) > TRAP_TRIGGER_RADIUS + PLAYER_RADIUS) continue

        if (trap.kind === 'mine') {
          p.trapsHit += 1
          this.traps.delete(id)
          this.explode(trap.x, trap.y, MINE_BLAST_RADIUS, MINE_DAMAGE, trap.ownerId, 'Міна', 'mine')
          break
        } else if (trap.kind === 'bear') {
          p.trapsHit += 1
          p.rootTimer = BEAR_TRAP_ROOT_SEC
          this.damagePlayer(p, BEAR_TRAP_DAMAGE, trap.ownerId, 'Капкан', trap.x, trap.y)
          this.emitEvent({ t: 'event', name: 'sound', kind: 'trap', x: trap.x, y: trap.y })
          this.traps.delete(id)
          break
        } else if (trap.kind === 'bounce') {
          const ang = Math.atan2(p.y - trap.y, p.x - trap.x) || p.aim
          p.vx = Math.cos(ang) * BOUNCE_PAD_IMPULSE
          p.vy = Math.sin(ang) * BOUNCE_PAD_IMPULSE
          this.emitEvent({ t: 'event', name: 'sound', kind: 'dash', x: trap.x, y: trap.y })
          this.traps.delete(id)
          break
        } else if (trap.kind === 'decoy') {
          p.trapsHit += 1
          this.traps.delete(id)
          this.explode(trap.x, trap.y, DECOY_CRATE_RADIUS, DECOY_CRATE_DAMAGE, trap.ownerId, 'Фальшивий ящик', 'mine')
          break
        }
      }
    }
  }

  private stepProps(dt: number): void {
    for (const prop of this.props.values()) {
      if (!prop.alive) {
        prop.respawnTimer -= dt
        if (prop.respawnTimer <= 0) {
          prop.alive = true
          prop.x = prop.spawnX
          prop.y = prop.spawnY
          prop.vx = 0
          prop.vy = 0
          prop.hp = prop.maxHp
        }
        continue
      }
      if (Math.abs(prop.vx) > 2 || Math.abs(prop.vy) > 2) {
        const res = resolveWorldCollision(this.world, prop.x + prop.vx * dt, prop.y + prop.vy * dt, 20)
        prop.x = res.x
        prop.y = res.y
        prop.vx *= Math.exp(-4.5 * dt)
        prop.vy *= Math.exp(-4.5 * dt)
      }
    }
  }

  private spawnPickup(
    x: number,
    y: number,
    kind: PickupKind,
    weapon?: WeaponData,
    trapKind?: TrapKind,
  ): void {
    const id = this.uid('pk')
    let label = 'Лут'
    let color = 0xffe066
    if (kind === 'medkit') {
      label = '+35 HP'
      color = 0x52e06e
    } else if (kind === 'battery') {
      label = '+25 Щит'
      color = 0x4cc9f0
    } else if (kind === 'repair') {
      label = '+80 Броня'
      color = 0xf4a261
    } else if (kind === 'fuel') {
      label = 'Паливо'
      color = 0xe76f51
    } else if (kind === 'trap' && trapKind) {
      label = `Пастка: ${TRAP_NAMES[trapKind]}`
      color = 0xd46ad4
    } else if (kind === 'mystery') {
      label = '? СЮРПРИЗ'
      color = 0xff3df0
    } else if ((kind === 'weapon' || kind === 'golden_weapon') && weapon) {
      label = weapon.name
      color = kind === 'golden_weapon' ? 0xffd700 : weapon.color
    }
    this.pickups.set(id, {
      id,
      x: clamp(x, 60, MAP_SIZE - 60),
      y: clamp(y, 60, MAP_SIZE - 60),
      kind,
      weapon,
      trapKind,
      label,
      color,
      rarity: weapon?.rarity,
      ttl: LOOT_DESPAWN_SEC,
    })
  }

  private finishMatch(reason: 'frags' | 'time'): void {
    if (this.phase === 'ended') return
    this.phase = 'ended'
    const list = [...this.players.values()].sort((a, b) => b.frags - a.frags || a.deaths - b.deaths)
    const winner = list[0]

    const nominations: Nomination[] = []
    const topRam = [...list].sort((a, b) => b.ramKills - a.ramKills)[0]
    if (topRam && topRam.ramKills > 0) {
      nominations.push({ title: 'Король тарану', winner: topRam.nick, detail: `${topRam.ramKills} збитих машиною` })
    }
    const topTrap = [...list].sort((a, b) => b.trapsHit - a.trapsHit)[0]
    if (topTrap && topTrap.trapsHit > 0) {
      nominations.push({ title: 'Сапер-невдаха', winner: topTrap.nick, detail: `${topTrap.trapsHit} разів у пастці` })
    }
    const topForge = [...list].sort((a, b) => b.forgesDone - a.forgesDone)[0]
    if (topForge && topForge.forgesDone > 0) {
      nominations.push({ title: 'Майстер кузні', winner: topForge.nick, detail: `${topForge.forgesDone} скованих зброй` })
    }
    const topSpook = [...list].sort((a, b) => b.ghostSpooks - a.ghostSpooks)[0]
    if (topSpook && topSpook.ghostSpooks > 0) {
      nominations.push({ title: 'Привид-месник', winner: topSpook.nick, detail: `${topSpook.ghostSpooks} наляканих вбивць` })
    }
    const topDeflect = [...list].sort((a, b) => b.bulletsDeflected - a.bulletsDeflected)[0]
    if (topDeflect && topDeflect.bulletsDeflected > 0) {
      nominations.push({ title: 'Джедай звалища', winner: topDeflect.nick, detail: `${topDeflect.bulletsDeflected} відбитих куль` })
    }
    const topDmg = [...list].sort((a, b) => b.damageDealt - a.damageDealt)[0]
    if (topDmg && nominations.length < 3) {
      nominations.push({ title: 'Головний руйнівник', winner: topDmg.nick, detail: `${Math.round(topDmg.damageDealt)} завданої шкоди` })
    }

    const summary: MatchSummary = {
      winnerNick: winner?.nick ?? 'Ніхто',
      reason,
      standings: list.map((p) => ({
        id: p.id,
        nick: p.nick,
        color: p.color,
        frags: p.frags,
        deaths: p.deaths,
        isBot: p.isBot,
      })),
      nominations,
    }
    this.lastSummary = summary
    this.emitEvent({ t: 'event', name: 'match_end', summary })
  }

  getSummary(): MatchSummary | null {
    return this.lastSummary
  }

  markDisconnected(player: Player, now: number): void {
    if (!player.connected || player.isBot) return
    player.connected = false
    player.ws = null
    player.keys = 0
    player.disconnectAt = now
  }

  expire(now: number): string[] {
    const gone: string[] = []
    for (const player of [...this.players.values()]) {
      if (player.isBot) continue
      if (player.connected && now - player.lastHeard > LIVENESS_MS) {
        player.ws?.terminate()
      }
      if (!player.connected && now - player.disconnectAt > RECONNECT_MS) {
        this.players.delete(player.id)
        gone.push(player.token)
      }
    }
    const humansLeft = [...this.players.values()].some((p) => !p.isBot)
    if (!humansLeft) {
      this.players.clear()
      return gone
    }
    if (gone.length > 0 && !this.players.has(this.hostId)) this.pickHost()
    return gone
  }

  remove(player: Player): void {
    if (player.vehicleId) {
      const v = this.vehicles.get(player.vehicleId)
      if (v) v.driverId = null
    }
    this.players.delete(player.id)
    if (player.id === this.hostId) this.pickHost()
    const humansLeft = [...this.players.values()].some((p) => !p.isBot)
    if (!humansLeft) this.players.clear()
  }

  private pickHost(): void {
    const next =
      [...this.players.values()].find((p) => !p.isBot && p.connected) ??
      [...this.players.values()].find((p) => !p.isBot)
    this.hostId = next?.id ?? ''
  }

  stateFor(player: Player): RoomStateMessage {
    return {
      t: 'room_state',
      code: this.code,
      seed: this.seed,
      phase: this.phase,
      you: player.id,
      token: player.token,
      players: [...this.players.values()].map((item) => ({
        id: item.id,
        nick: item.nick,
        color: item.color,
        frags: item.frags,
        deaths: item.deaths,
        connected: item.connected,
        host: item.id === this.hostId,
        isBot: item.isBot,
      })),
    }
  }

  private snapPlayer(p: Player): SnapshotPlayer {
    const activeW = p.weapons[p.slot]
    return {
      id: p.id,
      nick: p.nick,
      color: p.color,
      x: round1(p.x),
      y: round1(p.y),
      aim: round2(p.aim),
      hp: Math.ceil(p.hp),
      shield: Math.ceil(p.shield),
      alive: p.alive,
      ghost: p.ghost,
      ghostUsed: p.ghostUsed,
      invuln: p.invulnTimer > 0,
      dashing: p.dashTimer > 0,
      burning: p.burnTimer > 0,
      poisoned: p.poisonTimer > 0,
      slowed: p.slowTimer > 0,
      rooted: p.rootTimer > 0,
      parachuting: p.parachuteTimer > 0,
      forging: p.forgeTimer > 0 ? round2(p.forgeTimer / FORGE_DURATION) : 0,
      bounty: p.streak >= BOUNTY_STREAK,
      frags: p.frags,
      deaths: p.deaths,
      streak: p.streak,
      connected: p.connected,
      isBot: p.isBot,
      vehicleId: p.vehicleId,
      weaponColor: activeW?.color ?? 0xffffff,
      weaponName: activeW?.name ?? 'Пістолет',
      weaponMelee: Boolean(activeW?.melee),
      swordSwing: round2(p.swordSwingTimer),
      mysteryEffect: p.mysteryEffect,
    }
  }

  private nearPromptFor(p: Player): string {
    if (!p.alive) {
      if (p.ghost && !p.ghostUsed) return 'Привид: ЛКМ/E поруч із бочкою або вбивцею'
      return ''
    }
    if (p.vehicleId) {
      const v = this.vehicles.get(p.vehicleId)
      if (v?.kind === 'plane') return 'E — вийти/стрибнути | ЛКМ — кулемет | ПКМ — бомба'
      if (v?.kind === 'mech') return 'E — вийти | ЛКМ — ракети | ПКМ — удар по землі'
      return 'E — вийти з машини | ЛКМ — кулемет'
    }
    for (const item of this.pickups.values()) {
      if ((item.kind === 'weapon' || item.kind === 'golden_weapon') && Math.hypot(p.x - item.x, p.y - item.y) <= PICKUP_RADIUS + 16) {
        return `E — підібрати ${item.label}`
      }
    }
    for (const v of this.vehicles.values()) {
      if (v.alive && !v.driverId && Math.hypot(p.x - v.x, p.y - v.y) <= VEHICLE_INTERACT_RADIUS) {
        return `E — сісти в ${VEHICLE_CONFIG[v.kind].name}`
      }
    }
    for (const g of this.world.laserGates) {
      if (Math.hypot(p.x - g.leverX, p.y - g.leverY) <= LEVER_INTERACT_RADIUS) {
        return 'E — перемкнути лазерні ворота'
      }
    }
    if (Math.hypot(p.x - this.world.forge.x, p.y - this.world.forge.y) <= FORGE_RADIUS) {
      const filled = p.weapons.filter(Boolean).length
      return filled >= 2 ? 'E — сплавити 2 зброї в Кузні (5 с)' : 'Кузня: потрібні щонайменше 2 зброї'
    }
    return ''
  }

  snapshotFor(viewer: Player): SnapshotMessage {
    const visRadius = this.weather === 'fog' ? FOG_VISION_RADIUS : VISION_RADIUS

    const players: SnapshotPlayer[] = []
    for (const other of this.players.values()) {
      if (other.id === viewer.id) continue
      if (!other.alive && !other.ghost) continue
      const inForest = getBiomeAt(this.world, other.x, other.y) === 'forest'
      const effRadius = inForest && other.streak < BOUNTY_STREAK ? Math.min(visRadius, FOREST_STEALTH_RADIUS) : visRadius
      if (!withinRadius(viewer.x, viewer.y, other.x, other.y, effRadius)) continue
      players.push(this.snapPlayer(other))
    }

    const bullets: SnapshotBullet[] = []
    for (const b of this.bullets.values()) {
      if (!withinRadius(viewer.x, viewer.y, b.x, b.y, visRadius + 150)) continue
      bullets.push({
        id: b.id,
        x: round1(b.x),
        y: round1(b.y),
        vx: round1(b.vx),
        vy: round1(b.vy),
        color: b.color,
        r: b.r,
        kind: b.kind,
        core: b.core,
      })
    }

    const pickups: SnapshotPickup[] = []
    for (const pk of this.pickups.values()) {
      if (!withinRadius(viewer.x, viewer.y, pk.x, pk.y, visRadius)) continue
      pickups.push({
        id: pk.id,
        x: round1(pk.x),
        y: round1(pk.y),
        kind: pk.kind,
        label: pk.label,
        color: pk.color,
        rarity: pk.rarity,
      })
    }

    const props: SnapshotProp[] = []
    for (const pr of this.props.values()) {
      if (!pr.alive) continue
      if (!withinRadius(viewer.x, viewer.y, pr.x, pr.y, visRadius)) continue
      props.push({
        id: pr.id,
        kind: pr.kind,
        x: round1(pr.x),
        y: round1(pr.y),
        hp: Math.ceil(pr.hp),
        maxHp: pr.maxHp,
      })
    }

    const vehicles: SnapshotVehicle[] = []
    for (const v of this.vehicles.values()) {
      if (!v.alive) continue
      if (!withinRadius(viewer.x, viewer.y, v.x, v.y, visRadius + 200)) continue
      vehicles.push({
        id: v.id,
        kind: v.kind,
        x: round1(v.x),
        y: round1(v.y),
        angle: round2(v.angle),
        turretAngle: round2(v.turretAngle),
        armor: Math.ceil(v.armor),
        maxArmor: v.maxArmor,
        fuel: Math.ceil(v.fuel),
        maxFuel: v.maxFuel,
        driverId: v.driverId,
        airborne: v.airborne,
        disabled: round1(v.disabledTimer),
        heat: Math.round(v.heat),
        bombs: v.bombs,
      })
    }

    const traps: SnapshotTrap[] = []
    for (const tr of this.traps.values()) {
      if (!withinRadius(viewer.x, viewer.y, tr.x, tr.y, visRadius)) continue
      const isMine = tr.ownerId === viewer.id
      // Міна видима ворогам лише зблизька
      if (tr.kind === 'mine' && !isMine && !withinRadius(viewer.x, viewer.y, tr.x, tr.y, MINE_VISIBLE_RADIUS)) {
        continue
      }
      traps.push({
        id: tr.id,
        kind: tr.kind,
        x: round1(tr.x),
        y: round1(tr.y),
        ownerId: tr.ownerId,
        mine: isMine,
      })
    }

    const timeSec = this.tick * TICK_DT
    const spikesActive = this.world.spikes.map(
      (sp) => ((timeSec + sp.phaseOffset) % SPIKE_CYCLE_SEC) < SPIKE_ACTIVE_SEC,
    )
    const flameJetsPhase = this.world.flameJets.map((jet) => {
      const ph = (timeSec + jet.phaseOffset) % 4.5
      return ph >= 2.9 ? 2 : ph >= 2.1 ? 1 : 0
    })

    const meteors: SnapshotMeteor[] = []
    for (const m of this.meteors.values()) {
      if (!withinRadius(viewer.x, viewer.y, m.x, m.y, visRadius + 200)) continue
      meteors.push({
        id: m.id,
        x: round1(m.x),
        y: round1(m.y),
        r: m.r,
        progress: round2(1 - m.timer / m.total),
      })
    }

    // Глобальні маркери мінімапи (лідер-нагорода, коваль у кузні, гучні постріли, золотий дроп, портали)
    const markers: MinimapMarker[] = []
    for (const portal of this.world.portals) {
      markers.push({ x: portal.x, y: portal.y, kind: 'portal', color: portal.color })
    }
    for (const other of this.players.values()) {
      if (!other.alive) continue
      if (other.streak >= BOUNTY_STREAK) {
        markers.push({ x: round1(other.x), y: round1(other.y), kind: 'bounty', color: 0xffd700 })
      }
      if (other.forgeTimer > 0) {
        markers.push({ x: round1(other.x), y: round1(other.y), kind: 'forge', color: 0xff7b00 })
      }
    }
    for (const lp of this.loudPings) {
      markers.push({ x: round1(lp.x), y: round1(lp.y), kind: 'loud', color: 0xff4444 })
    }
    for (const pk of this.pickups.values()) {
      if (pk.kind === 'golden_weapon') {
        markers.push({ x: round1(pk.x), y: round1(pk.y), kind: 'golden', color: 0xffd700 })
      }
    }
    for (const v of this.vehicles.values()) {
      if (v.alive && !v.driverId) {
        markers.push({ x: round1(v.x), y: round1(v.y), kind: 'vehicle', color: 0x8ecae6 })
      }
    }

    return {
      t: 'snapshot',
      tick: this.tick,
      serverTime: Date.now(),
      ack: viewer.seq,
      matchTimeLeft: Math.ceil(this.matchTimeLeft),
      weather: this.weather,
      weatherWarning: this.weatherWarning,
      weatherTimer: Math.ceil(this.weatherTimer),
      self: this.snapPlayer(viewer),
      selfExtra: {
        slot: viewer.slot,
        weapons: viewer.weapons,
        ammo: viewer.ammo,
        reloading: round2(viewer.reloadTimer),
        reloadTotal: round2(viewer.reloadTotal),
        overheat: Math.round(viewer.overheat),
        overheated: viewer.overheatLock > 0,
        dashCd: round2(viewer.dashCd),
        traps: viewer.traps,
        respawnTimer: round1(viewer.respawnTimer),
        ghostTimer: round1(viewer.ghostTimer),
        canForge:
          Math.hypot(viewer.x - this.world.forge.x, viewer.y - this.world.forge.y) <= FORGE_RADIUS &&
          viewer.weapons.filter(Boolean).length >= 2,
        nearPrompt: this.nearPromptFor(viewer),
        mysteryEffect: viewer.mysteryEffect,
        mysteryLabel: viewer.mysteryLabel,
        mysteryTimer: round1(viewer.mysteryTimer),
        mysteryGood: viewer.mysteryGood,
      },
      players,
      bullets,
      pickups,
      props,
      vehicles,
      traps,
      hazards: {
        spikesActive,
        lasersActive: [...this.laserActive],
        flameJetsPhase,
      },
      meteors,
      markers,
    }
  }
}

function pointToSegmentDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1
  const dy = y2 - y1
  const len2 = dx * dx + dy * dy
  if (len2 === 0) return Math.hypot(px - x1, py - y1)
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1)
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))
}

export function createPlayer(nick: string, color: number, ws: WebSocket | null, isBot = false): Player {
  return {
    id: randomBytes(4).toString('hex'),
    token: randomBytes(16).toString('hex'),
    nick,
    color,
    isBot,
    frags: 0,
    deaths: 0,
    streak: 0,
    x: MAP_SIZE / 2,
    y: MAP_SIZE / 2,
    vx: 0,
    vy: 0,
    aim: 0,
    keys: 0,
    prevKeys: 0,
    seq: 0,
    connected: true,
    disconnectAt: 0,
    lastHeard: Date.now(),
    ws,
    hp: MAX_HP,
    shield: 25,
    alive: true,
    respawnTimer: 0,
    ghost: false,
    ghostTimer: 0,
    ghostUsed: false,
    lastKillerId: null,
    invulnTimer: 0,
    dashTimer: 0,
    dashCd: 0,
    dashDirX: 0,
    dashDirY: 0,
    portalCd: 0,
    burnTimer: 0,
    burnOwnerId: null,
    poisonTimer: 0,
    poisonOwnerId: null,
    slowTimer: 0,
    rootTimer: 0,
    parachuteTimer: 0,
    slot: 0,
    weapons: [createBasicWeapon('pistol', 'init_pistol'), null, null],
    ammo: [0, 0, 0],
    fireCd: 0,
    reloadTimer: 0,
    reloadTotal: 0,
    overheat: 0,
    overheatLock: 0,
    swordSwingTimer: 0,
    traps: [],
    trapCd: 0,
    vehicleId: null,
    forgeTimer: 0,
    mysteryEffect: 'none',
    mysteryLabel: '',
    mysteryTimer: 0,
    mysteryGood: false,
    ramKills: 0,
    trapsHit: 0,
    forgesDone: 0,
    ghostSpooks: 0,
    bulletsDeflected: 0,
    damageDealt: 0,
    botThinkTimer: 0,
    botGoalX: MAP_SIZE / 2,
    botGoalY: MAP_SIZE / 2,
    botStrafeDir: Math.random() < 0.5 ? 1 : -1,
  }
}

export function createRoomCode(used: Set<string>): string {
  for (let attempt = 0; attempt < 50; attempt++) {
    const code = String(randomInt(1000, 10000))
    if (!used.has(code)) return code
  }
  throw new Error('Немає вільних кодів кімнат')
}

export function createSeed(): number {
  return randomInt(1, 2_147_483_646)
}
