import {
  ALLOWED_KEY_MASK,
  MAX_PLAYERS,
  PALETTE,
  PROTOCOL_VERSION,
} from './config'
import { normalizeAngle } from './math'
import { sanitizeNick } from './sanitize'
import type { WeaponData } from './weapons'

const CODE_RE = /^\d{4}$/
const TOKEN_RE = /^[a-f0-9]{32}$/

export type Phase = 'lobby' | 'playing' | 'ended'
export type TrapKind = 'mine' | 'bear' | 'bounce' | 'decoy' | 'magnet'
export type VehicleKind = 'car' | 'plane' | 'mech'
export type WeatherEventKind = 'none' | 'meteor' | 'fog' | 'magnetic_storm' | 'low_gravity' | 'golden_drop'
export type PickupKind = 'medkit' | 'battery' | 'repair' | 'fuel' | 'weapon' | 'trap' | 'golden_weapon' | 'mystery'
export type MysteryEffectKind =
  | 'none'
  | 'drunk'
  | 'mirror'
  | 'blind_fog'
  | 'slippery'
  | 'tiny_slow'
  | 'jammed'
  | 'turbo'
  | 'berserk'
  | 'vampire'

export interface JoinMessage {
  t: 'join'
  v: number
  nick: string
  color: number
  code?: string
  token?: string
}

export interface InputMessage {
  t: 'input'
  seq: number
  aim: number
  keys: number
  slot?: number // 0, 1, 2
}

export interface PingMessage {
  t: 'ping'
  id: number
  clientTime: number
  serverTime?: number
}

export interface LeaveMessage {
  t: 'leave'
}

export interface StartMessage {
  t: 'start'
}

export interface AddBotMessage {
  t: 'add_bot'
}

export interface RematchMessage {
  t: 'rematch'
}

export type ClientMessage =
  | JoinMessage
  | InputMessage
  | PingMessage
  | LeaveMessage
  | StartMessage
  | AddBotMessage
  | RematchMessage

export interface RoomPlayerInfo {
  id: string
  nick: string
  color: number
  frags: number
  deaths: number
  connected: boolean
  host: boolean
  isBot: boolean
}

export interface RoomStateMessage {
  t: 'room_state'
  code: string
  seed: number
  phase: Phase
  you: string
  token: string
  players: RoomPlayerInfo[]
}

export interface SnapshotPlayer {
  id: string
  nick: string
  color: number
  x: number
  y: number
  aim: number
  hp: number
  shield: number
  alive: boolean
  ghost: boolean
  ghostUsed: boolean
  invuln: boolean
  dashing: boolean
  burning: boolean
  poisoned: boolean
  slowed: boolean
  rooted: boolean
  parachuting: boolean
  forging: number // 0..1 прогрес кузні
  bounty: boolean
  frags: number
  deaths: number
  streak: number
  connected: boolean
  isBot: boolean
  vehicleId: string | null
  weaponColor: number
  weaponName: string
  weaponMelee: boolean
  swordSwing: number // >0 коли анімація удару
  mysteryEffect: MysteryEffectKind
}

export interface SnapshotSelfExtra {
  slot: number
  weapons: (WeaponData | null)[]
  ammo: number[]
  reloading: number // залишок сек
  reloadTotal: number
  overheat: number // 0..100
  overheated: boolean
  dashCd: number // залишок сек
  traps: TrapKind[]
  respawnTimer: number
  ghostTimer: number
  canForge: boolean
  nearPrompt: string
  mysteryEffect: MysteryEffectKind
  mysteryLabel: string
  mysteryTimer: number
  mysteryGood: boolean
}

export interface SnapshotBullet {
  id: string
  x: number
  y: number
  vx: number
  vy: number
  color: number
  r: number
  kind: 'bullet' | 'rocket' | 'bomb' | 'disc' | 'arrow' | 'aa'
  core?: string
}

export interface SnapshotPickup {
  id: string
  x: number
  y: number
  kind: PickupKind
  label: string
  color: number
  rarity?: string
}

export interface SnapshotProp {
  id: string
  kind: 'barrel' | 'crate'
  x: number
  y: number
  hp: number
  maxHp: number
}

export interface SnapshotVehicle {
  id: string
  kind: VehicleKind
  x: number
  y: number
  angle: number
  turretAngle: number
  armor: number
  maxArmor: number
  fuel: number
  maxFuel: number
  driverId: string | null
  airborne: boolean
  disabled: number // >0 якщо вимкнена струмом
  heat: number // для робота
  bombs: number // для літака
}

export interface SnapshotTrap {
  id: string
  kind: TrapKind
  x: number
  y: number
  ownerId: string
  mine: boolean // чи належить поточному гравцю
}

export interface SnapshotHazard {
  spikesActive: boolean[]
  lasersActive: boolean[]
  flameJetsPhase: number[] // 0 = вимк, 1 = попередження, 2 = палає!
}

export interface SnapshotMeteor {
  id: string
  x: number
  y: number
  r: number
  progress: number // 0..1
}

export interface MinimapMarker {
  x: number
  y: number
  kind: 'bounty' | 'forge' | 'loud' | 'golden' | 'portal' | 'vehicle'
  color: number
}

export interface SnapshotMessage {
  t: 'snapshot'
  tick: number
  serverTime: number
  ack: number
  matchTimeLeft: number
  weather: WeatherEventKind
  weatherWarning: WeatherEventKind
  weatherTimer: number
  self: SnapshotPlayer
  selfExtra: SnapshotSelfExtra
  players: SnapshotPlayer[]
  bullets: SnapshotBullet[]
  pickups: SnapshotPickup[]
  props: SnapshotProp[]
  vehicles: SnapshotVehicle[]
  traps: SnapshotTrap[]
  hazards: SnapshotHazard
  meteors: SnapshotMeteor[]
  markers: MinimapMarker[]
}

export type RejectReason = 'nick' | 'code' | 'full' | 'session' | 'version' | 'rate'

export interface Nomination {
  title: string
  winner: string
  detail: string
}

export interface MatchSummary {
  winnerNick: string
  reason: 'frags' | 'time'
  standings: { id: string; nick: string; color: number; frags: number; deaths: number; isBot: boolean }[]
  nominations: Nomination[]
}

export type EventMessage =
  | { t: 'event'; name: 'reject'; reason: RejectReason; text: string }
  | {
      t: 'event'
      name: 'kill'
      killerId: string
      killerNick: string
      victimId: string
      victimNick: string
      weapon: string
      bounty: boolean
    }
  | {
      t: 'event'
      name: 'hit'
      x: number
      y: number
      damage: number
      targetId: string
      fromX: number
      fromY: number
      crit?: boolean
    }
  | { t: 'event'; name: 'explosion'; x: number; y: number; r: number; kind: 'barrel' | 'rocket' | 'vehicle' | 'meteor' | 'mine' }
  | { t: 'event'; name: 'sound'; kind: 'shoot' | 'sword' | 'deflect' | 'dash' | 'pickup' | 'portal' | 'forge' | 'shock' | 'slam' | 'trap' | 'spook'; x: number; y: number }
  | { t: 'event'; name: 'weather'; kind: WeatherEventKind; warning: boolean; text: string }
  | { t: 'event'; name: 'ghost_spook'; targetId: string; byNick: string }
  | { t: 'event'; name: 'notice'; text: string }
  | { t: 'event'; name: 'match_end'; summary: MatchSummary }

export type ServerMessage = RoomStateMessage | SnapshotMessage | EventMessage | PingMessage

export type ClientParse =
  | { ok: true; msg: ClientMessage }
  | { ok: false; reason: 'nick' | 'code' | 'version' | 'session' | 'shape'; error: string }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isInt(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max
}

function isNum(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
}

export function parseClientMessage(data: unknown): ClientParse {
  if (!isRecord(data) || typeof data.t !== 'string') {
    return { ok: false, reason: 'shape', error: 'Невідоме повідомлення' }
  }
  switch (data.t) {
    case 'join':
      return parseJoin(data)
    case 'input':
      return parseInput(data)
    case 'ping':
      return parsePing(data)
    case 'leave':
      return { ok: true, msg: { t: 'leave' } }
    case 'start':
      return { ok: true, msg: { t: 'start' } }
    case 'add_bot':
      return { ok: true, msg: { t: 'add_bot' } }
    case 'rematch':
      return { ok: true, msg: { t: 'rematch' } }
    default:
      return { ok: false, reason: 'shape', error: 'Невідоме повідомлення' }
  }
}

function parseJoin(data: Record<string, unknown>): ClientParse {
  if (data.v !== PROTOCOL_VERSION) {
    return { ok: false, reason: 'version', error: 'Оновіть сторінку: інша версія гри.' }
  }
  const nick = sanitizeNick(data.nick)
  if (!nick) {
    return { ok: false, reason: 'nick', error: 'Вкажіть нік до 16 символів.' }
  }
  if (!isInt(data.color, 0, PALETTE.length - 1)) {
    return { ok: false, reason: 'shape', error: 'Невірний колір' }
  }
  const msg: JoinMessage = { t: 'join', v: PROTOCOL_VERSION, nick, color: data.color }
  if (data.code !== undefined) {
    if (typeof data.code !== 'string' || !CODE_RE.test(data.code)) {
      return { ok: false, reason: 'code', error: 'Код кімнати — це 4 цифри.' }
    }
    msg.code = data.code
  }
  if (data.token !== undefined) {
    if (typeof data.token !== 'string' || !TOKEN_RE.test(data.token)) {
      return { ok: false, reason: 'session', error: 'Сесію відновлення не знайдено. Зайдіть знову.' }
    }
    msg.token = data.token
  }
  return { ok: true, msg }
}

function parseInput(data: Record<string, unknown>): ClientParse {
  if (!isInt(data.seq, 0, Number.MAX_SAFE_INTEGER)) {
    return { ok: false, reason: 'shape', error: 'Невірний номер введення' }
  }
  if (typeof data.aim !== 'number' || !Number.isFinite(data.aim) || Math.abs(data.aim) > 1e6) {
    return { ok: false, reason: 'shape', error: 'Невірний кут' }
  }
  if (!isInt(data.keys, 0, 65535)) {
    return { ok: false, reason: 'shape', error: 'Невірні клавіші' }
  }
  const msg: InputMessage = {
    t: 'input',
    seq: data.seq,
    aim: normalizeAngle(data.aim),
    keys: data.keys & ALLOWED_KEY_MASK,
  }
  if (data.slot !== undefined) {
    if (!isInt(data.slot, 0, 2)) {
      return { ok: false, reason: 'shape', error: 'Невірний слот зброї' }
    }
    msg.slot = data.slot
  }
  return { ok: true, msg }
}

function parsePing(data: Record<string, unknown>): ClientParse {
  if (!isInt(data.id, 0, 1_000_000_000) || !isNum(data.clientTime, 0, 1e15)) {
    return { ok: false, reason: 'shape', error: 'Невірний пінг' }
  }
  return { ok: true, msg: { t: 'ping', id: data.id, clientTime: data.clientTime } }
}

export function parseServerMessage(data: unknown): ServerMessage | null {
  if (!isRecord(data) || typeof data.t !== 'string') return null
  if (
    data.t === 'room_state' ||
    data.t === 'snapshot' ||
    data.t === 'event' ||
    data.t === 'ping'
  ) {
    if (data.t === 'room_state') {
      if (typeof data.code !== 'string' || !CODE_RE.test(data.code)) return null
      if (!Array.isArray(data.players) || data.players.length > MAX_PLAYERS) return null
    }
    return data as unknown as ServerMessage
  }
  return null
}
