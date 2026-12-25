/** Усі числа балансу, фізики, зброї, техніки, пасток, подій і мережі. */

export const PROTOCOL_VERSION = 2

// --- Мережа та симуляція ---
export const TICK_RATE = 30
export const TICK_DT = 1 / TICK_RATE
export const SNAPSHOT_RATE = 20
export const SNAPSHOT_MS = 1000 / SNAPSHOT_RATE

export const MAX_PLAYERS = 8
export const MAX_NICK = 16
export const RECONNECT_MS = 30_000
export const LIVENESS_MS = 20_000

export const MAX_MESSAGE_BYTES = 4096
export const MESSAGE_RATE = 60
export const MESSAGE_BURST = 30
export const BAD_MESSAGE_LIMIT = 12
export const IP_JOIN_LIMIT = 40
export const IP_JOIN_WINDOW_MS = 10_000

// --- Матч ---
export const FRAGS_TO_WIN = 20
export const MATCH_DURATION_SEC = 600 // 10 хвилин
export const BOUNTY_STREAK = 3
export const BOUNTY_FRAGS = 2

// --- Світ ---
export const MAP_SIZE = 6000
export const SPATIAL_CELL_SIZE = 240
export const VISION_RADIUS = 1350
export const FOG_VISION_RADIUS = 580
export const FOREST_STEALTH_RADIUS = 320
export const SPAWN_RING = 340
export const LANDMARK_RADIUS = 180
export const LANDMARK_COUNT = 14
export const DECOR_COUNT = 260

// --- Гравець ---
export const PLAYER_RADIUS = 18
export const PLAYER_SPEED = 270
export const SWAMP_SPEED_MULT = 0.58
export const DESERT_CAR_SPEED_MULT = 1.28
export const MAX_HP = 100
export const MAX_SHIELD = 50
export const MEDKIT_HEAL = 35
export const BATTERY_SHIELD = 25
export const REPAIR_KIT_ARMOR = 80
export const FUEL_CAN_AMOUNT = 45

export const DASH_SPEED = 860
export const DASH_DURATION = 0.16
export const DASH_COOLDOWN = 4.0

export const RESPAWN_TIME = 4.0
export const GHOST_DURATION = 3.0
export const GHOST_SPEED = 420
export const GHOST_SPOOK_DURATION = 1.35
export const GHOST_BARREL_PUSH = 340
export const RESPAWN_INVULN = 2.0
export const EJECT_INVULN = 1.0

// --- Кузня ---
export const FORGE_RADIUS = 110
export const FORGE_DURATION = 5.0

// --- Портали ---
export const PORTAL_RADIUS = 42
export const PORTAL_COOLDOWN = 1.2

// --- Статус-ефекти ---
export const BURN_DURATION = 3.0
export const BURN_DPS = 10
export const POISON_DURATION = 4.0
export const POISON_DPS = 7
export const SLOW_DURATION = 2.5
export const SLOW_MULT = 0.55
export const SHOCK_VEHICLE_DISABLE = 1.5
export const SHOCK_VEHICLE_IMMUNITY = 6.0
export const CHAIN_LIGHTNING_RADIUS = 220
export const CHAIN_LIGHTNING_DAMAGE_MULT = 0.6
export const GRAVITY_PULL_RADIUS = 175
export const GRAVITY_PULL_FORCE = 420

// --- Зброя ---
export const WEAPON_SLOTS = 3
export const WEAPON_EVOLVE_FRAGS = 3
export const SWORD_DEFLECT_RADIUS = 68
export const SWORD_ARC = Math.PI * 0.85
export const OVERHEAT_MAX = 100
export const OVERHEAT_COOL_RATE = 28 // за секунду
export const OVERHEAT_LOCK_TIME = 1.8

// --- Бочки та руйнівні об'єкти ---
export const BARREL_HP = 45
export const BARREL_EXPLOSION_RADIUS = 170
export const BARREL_EXPLOSION_DAMAGE = 75
export const CRATE_HP = 55
export const DESTRUCTIBLE_RESPAWN_SEC = 35
export const PICKUP_RADIUS = 38
export const LOOT_DESPAWN_SEC = 90

// --- Техніка ---
export const VEHICLE_RESPAWN_SEC = 45
export const VEHICLE_INTERACT_RADIUS = 72
export const VEHICLE_EXPLOSION_RADIUS = 190
export const VEHICLE_EXPLOSION_DAMAGE = 65

export const VEHICLE_CONFIG = {
  car: {
    name: 'Машина',
    armor: 200,
    radius: 30,
    maxSpeed: 540,
    accel: 680,
    drag: 2.2,
    turnRate: 3.3,
    driftGrip: 3.4,
    fuelMax: 100,
    fuelBurnPerSec: 2.2,
    ramMinSpeed: 220,
    ramDamage: 48,
    gunDamage: 14,
    gunCooldown: 0.14,
    gunSpeed: 1050,
    gunRange: 850,
  },
  plane: {
    name: 'Літачок',
    armor: 120,
    radius: 32,
    minSpeed: 310,
    maxSpeed: 560,
    accel: 340,
    turnRate: 2.4,
    fuelMax: 40,
    fuelBurnPerSec: 1.0,
    gunDamage: 16,
    gunCooldown: 0.13,
    gunSpeed: 1180,
    gunRange: 950,
    bombsMax: 3,
    bombCooldown: 0.85,
    bombDamage: 85,
    bombRadius: 165,
    parachuteDuration: 2.2,
  },
  mech: {
    name: 'Робот',
    armor: 350,
    radius: 34,
    maxSpeed: 195,
    fuelMax: 100,
    fuelBurnPerSec: 0,
    rocketDamage: 52,
    rocketCooldown: 0.45,
    rocketSpeed: 760,
    rocketRange: 900,
    rocketRadius: 110,
    rocketHeat: 24,
    slamDamage: 62,
    slamRadius: 155,
    slamCooldown: 3.2,
    slamHeat: 35,
  },
} as const

export const AA_TURRET_RANGE = 760
export const AA_TURRET_COOLDOWN = 0.75
export const AA_TURRET_DAMAGE = 18
export const AA_TURRET_SPEED = 980

// --- Пастки ---
export const MAX_TRAPS_CARRIED = 2
export const TRAP_PLACE_COOLDOWN = 0.6
export const TRAP_HP = 30
export const TRAP_TRIGGER_RADIUS = 30
export const MINE_VISIBLE_RADIUS = 135
export const MINE_DAMAGE = 70
export const MINE_BLAST_RADIUS = 135
export const BEAR_TRAP_DAMAGE = 25
export const BEAR_TRAP_ROOT_SEC = 2.0
export const BOUNCE_PAD_IMPULSE = 780
export const DECOY_CRATE_DAMAGE = 80
export const DECOY_CRATE_RADIUS = 145
export const MAGNET_TRAP_RADIUS = 130
export const MAGNET_TRAP_DURATION = 3.5

// --- Хазарди карти ---
export const SPIKE_CYCLE_SEC = 4.0
export const SPIKE_ACTIVE_SEC = 1.5
export const SPIKE_DAMAGE = 28
export const LASER_DAMAGE = 35
export const LEVER_INTERACT_RADIUS = 64

// --- Події кожні 90 с ---
export const EVENT_INTERVAL_SEC = 90
export const EVENT_WARNING_SEC = 10
export const EVENT_DURATION_SEC = 28
export const METEOR_RADIUS = 125
export const METEOR_DAMAGE = 85
export const METEOR_FALL_TIME = 1.6
export const MAGNETIC_STORM_VEHICLE_MULT = 0.55
export const LOW_GRAVITY_RANGE_MULT = 1.45
export const LOW_GRAVITY_SPEED_MULT = 1.25

// --- Клієнт: камера та візуал ---
export const VISUAL_LERP = 15
export const CAMERA_LERP = 9
export const INTERP_DELAY_MS = 85

// --- Клавіші (бітова маска) ---
export const KEY = {
  up: 1 << 0,
  left: 1 << 1,
  down: 1 << 2,
  right: 1 << 3,
  fire: 1 << 4,
  altFire: 1 << 5,
  dash: 1 << 6,
  interact: 1 << 7,
  trap: 1 << 8,
  reload: 1 << 9,
} as const

export const ALLOWED_KEY_MASK =
  KEY.up |
  KEY.left |
  KEY.down |
  KEY.right |
  KEY.fire |
  KEY.altFire |
  KEY.dash |
  KEY.interact |
  KEY.trap |
  KEY.reload

export const PALETTE = [
  0xe24a4a,
  0x3d8bfd,
  0x3cba6a,
  0xf0c14a,
  0xd46ad4,
  0xf08a3c,
  0x4ad6d6,
  0xf4f1ea,
] as const

export const COLOR_NAMES = [
  'Червоний',
  'Синій',
  'Зелений',
  'Жовтий',
  'Фіолетовий',
  'Помаранчевий',
  'Бірюзовий',
  'Білий',
] as const

export const BOT_NAMES = [
  'Брухт-9',
  'Іржавий Макс',
  'Гайка',
  'Іскра-Бот',
  'Клепка',
  'Дизель',
  'Шестерня',
  'Болт-77',
] as const
