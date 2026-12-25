import { randomInt } from 'node:crypto'
import type { WebSocket } from 'ws'

export type DuelSegmentName =
  | 'torso'
  | 'lUpperArm'
  | 'lForearm'
  | 'rUpperArm'
  | 'rForearm'
  | 'lThigh'
  | 'lShin'
  | 'rThigh'
  | 'rShin'

export type DuelAction =
  | 'idle'
  | 'run'
  | 'jump'
  | 'punch'
  | 'kick'
  | 'jump_attack'
  | 'throw'
  | 'super'
  | 'dodge'
  | 'hurt'
  | 'dead'

export interface DuelInputBit {
  left: boolean
  right: boolean
  jump: boolean
  punch: boolean
  kick: boolean
  throwMatch: boolean
  superMove: boolean
  dodge: boolean
}

export interface DuelFighterNet {
  id: 'p1' | 'p2'
  nick: string
  x: number
  y: number
  facing: 1 | -1
  hp: number
  pendingBurnDmg: number
  superCharge: number
  action: DuelAction
  actionTimer: number
  actionDuration: number
  invulnTimer: number
  animTime: number
  roundsWon: number
  flameHue: number
  segments: { name: DuelSegmentName; burn: number; burning: boolean }[]
}

export interface DuelThrownNet {
  x: number
  y: number
  angle: number
  hue: number
}

export interface DuelSlashNet {
  x: number
  y: number
  facing: 1 | -1
  kind: 'punch' | 'kick' | 'jump_attack' | 'super'
  life: number
  maxLife: number
}

export interface DuelSnapshotMsg {
  t: 'duel_snap'
  code: string
  you: 'p1' | 'p2'
  status: 'waiting' | 'playing' | 'ended'
  round: number
  timer: number
  banner: string
  matchOver: boolean
  winnerText: string
  shake: number
  p1: DuelFighterNet
  p2: DuelFighterNet
  thrown: DuelThrownNet[]
  slashes: DuelSlashNet[]
  sfx?: string[]
}

interface ServerFighter extends DuelFighterNet {
  vx: number
  vy: number
  grounded: boolean
  attackHitDone: boolean
  dodgeCd: number
  throwCd: number
  ws: WebSocket | null
  input: DuelInputBit
  prevInput: DuelInputBit
}

interface ServerThrown extends DuelThrownNet {
  ownerId: 'p1' | 'p2'
  vx: number
  vy: number
  life: number
}

const ARENA_W = 1280
const GROUND_Y = 545
const LEFT_BOUND = 110
const RIGHT_BOUND = ARENA_W - 110
const GRAVITY = 1750
const ROUND_TIME = 99

const SEGMENTS: DuelSegmentName[] = [
  'rForearm',
  'lForearm',
  'rUpperArm',
  'lUpperArm',
  'rShin',
  'lShin',
  'rThigh',
  'lThigh',
  'torso',
]

const ZERO_INPUT: DuelInputBit = {
  left: false,
  right: false,
  jump: false,
  punch: false,
  kick: false,
  throwMatch: false,
  superMove: false,
  dodge: false,
}

function makeFighter(id: 'p1' | 'p2', nick: string, ws: WebSocket | null): ServerFighter {
  return {
    id,
    nick,
    x: id === 'p1' ? 380 : 900,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing: id === 'p1' ? 1 : -1,
    grounded: true,
    hp: 100,
    pendingBurnDmg: 0,
    superCharge: 25,
    action: 'idle',
    actionTimer: 0,
    actionDuration: 0,
    attackHitDone: false,
    dodgeCd: 0,
    throwCd: 0,
    invulnTimer: 0,
    animTime: 0,
    roundsWon: 0,
    flameHue: id === 'p1' ? 32 : 16,
    segments: SEGMENTS.map((name) => ({ name, burn: 0, burning: false })),
    ws,
    input: { ...ZERO_INPUT },
    prevInput: { ...ZERO_INPUT },
  }
}

export class DuelRoom {
  status: 'waiting' | 'playing' | 'ended' = 'waiting'
  p1: ServerFighter
  p2: ServerFighter
  round = 1
  timer = ROUND_TIME
  roundOverTimer = 0
  banner = 'Очікуємо суперника…'
  bannerTimer = 0
  matchOver = false
  winnerText = ''
  shake = 0
  hitstop = 0
  thrown: ServerThrown[] = []
  slashes: DuelSlashNet[] = []
  pendingSfx: string[] = []

  constructor(
    readonly code: string,
    p1Nick: string,
    p1Ws: WebSocket,
  ) {
    this.p1 = makeFighter('p1', p1Nick, p1Ws)
    this.p2 = makeFighter('p2', 'Очікування…', null)
  }

  get full(): boolean {
    return this.p2.ws !== null
  }

  get empty(): boolean {
    return this.p1.ws === null && this.p2.ws === null
  }

  joinP2(nick: string, ws: WebSocket): boolean {
    if (this.p2.ws) return false
    this.p2.nick = nick
    this.p2.ws = ws
    this.startMatch()
    return true
  }

  startMatch(): void {
    this.p1.roundsWon = 0
    this.p2.roundsWon = 0
    this.round = 1
    this.matchOver = false
    this.winnerText = ''
    this.status = 'playing'
    this.startRound()
  }

  private startRound(): void {
    const p1Ws = this.p1.ws
    const p2Ws = this.p2.ws
    const p1Nick = this.p1.nick
    const p2Nick = this.p2.nick
    const w1 = this.p1.roundsWon
    const w2 = this.p2.roundsWon
    this.p1 = makeFighter('p1', p1Nick, p1Ws)
    this.p2 = makeFighter('p2', p2Nick, p2Ws)
    this.p1.roundsWon = w1
    this.p2.roundsWon = w2
    this.timer = ROUND_TIME
    this.roundOverTimer = 0
    this.hitstop = 0
    this.shake = 0
    this.thrown = []
    this.slashes = []
    this.banner = `РАУНД ${this.round} — БІЙ!`
    this.bannerTimer = 1.5
  }

  setInput(ws: WebSocket, raw: Partial<DuelInputBit>): void {
    const target = this.p1.ws === ws ? this.p1 : this.p2.ws === ws ? this.p2 : null
    if (!target) return
    target.input = {
      left: Boolean(raw.left),
      right: Boolean(raw.right),
      jump: Boolean(raw.jump),
      punch: Boolean(raw.punch),
      kick: Boolean(raw.kick),
      throwMatch: Boolean(raw.throwMatch),
      superMove: Boolean(raw.superMove),
      dodge: Boolean(raw.dodge),
    }
  }

  detach(ws: WebSocket): void {
    if (this.p1.ws === ws) {
      this.p1.ws = null
      this.status = 'waiting'
      this.banner = 'Суперник вийшов'
    } else if (this.p2.ws === ws) {
      this.p2.ws = null
      this.status = 'waiting'
      this.banner = 'Суперник вийшов'
    }
  }

  step(dt: number): void {
    if (this.status !== 'playing') return
    if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt)
      return
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt)
      if (this.bannerTimer <= 0 && !this.matchOver && this.roundOverTimer <= 0) this.banner = ''
    }
    if (this.shake > 0.2) this.shake *= Math.exp(-12 * dt)
    else this.shake = 0

    if (!this.matchOver && this.roundOverTimer <= 0) {
      this.timer = Math.max(0, this.timer - dt)
      if (this.timer <= 0) {
        this.finishRound(this.p1.hp >= this.p2.hp ? this.p1 : this.p2, 'ЧАС ВИЙШОВ!')
      }
    } else if (this.roundOverTimer > 0) {
      this.roundOverTimer -= dt
      if (this.roundOverTimer <= 0 && !this.matchOver) {
        this.round += 1
        this.startRound()
      }
    }

    const canControl = !this.matchOver && this.roundOverTimer <= 0
    this.stepFighter(this.p1, this.p2, canControl, dt)
    this.stepFighter(this.p2, this.p1, canControl, dt)

    if (canControl) {
      this.resolveCombat(this.p1, this.p2)
      this.resolveCombat(this.p2, this.p1)
      this.stepThrown(dt)
    }

    this.stepSmoldering(this.p1, this.p2, dt)
    this.stepSmoldering(this.p2, this.p1, dt)

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i]!.life -= dt
      if (this.slashes[i]!.life <= 0) this.slashes.splice(i, 1)
    }
  }

  private stepFighter(f: ServerFighter, opp: ServerFighter, canControl: boolean, dt: number): void {
    f.animTime += dt
    if (f.dodgeCd > 0) f.dodgeCd = Math.max(0, f.dodgeCd - dt)
    if (f.throwCd > 0) f.throwCd = Math.max(0, f.throwCd - dt)
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt)
    if (f.action !== 'dead') f.superCharge = Math.min(100, f.superCharge + 4.5 * dt)

    const inp = canControl ? f.input : ZERO_INPUT
    const jp = (k: keyof DuelInputBit) => inp[k] && !f.prevInput[k]

    if (f.action === 'dead') {
      f.vy += GRAVITY * dt
      f.y = Math.min(GROUND_Y, f.y + f.vy * dt)
      f.vx *= Math.exp(-6 * dt)
      f.x = Math.max(LEFT_BOUND, Math.min(RIGHT_BOUND, f.x + f.vx * dt))
      f.prevInput = { ...inp }
      return
    }

    const charredLegs = f.segments.filter(
      (s) => (s.name.includes('Thigh') || s.name.includes('Shin')) && s.burn >= 0.99,
    ).length
    const moveSpeed = 375 * (1 - charredLegs * 0.06)

    if (f.actionTimer > 0) {
      f.actionTimer -= dt
      if (f.actionTimer <= 0) f.action = f.grounded ? 'idle' : 'jump'
    }

    const busy =
      f.action === 'punch' ||
      f.action === 'kick' ||
      f.action === 'jump_attack' ||
      f.action === 'throw' ||
      f.action === 'super' ||
      f.action === 'dodge' ||
      f.action === 'hurt'

    if (!f.grounded && !busy && (jp('punch') || jp('kick'))) {
      f.facing = opp.x >= f.x ? 1 : -1
      f.action = 'jump_attack'
      f.actionDuration = 0.34
      f.actionTimer = 0.34
      f.attackHitDone = false
      f.vx = f.facing * 330
      f.vy = Math.max(f.vy, 160)
      this.pendingSfx.push('sword')
    } else if (!busy) {
      f.facing = opp.x >= f.x ? 1 : -1

      if (jp('superMove') && f.superCharge >= 100 && f.grounded) {
        f.superCharge = 0
        f.action = 'super'
        f.actionDuration = 0.56
        f.actionTimer = 0.56
        f.attackHitDone = false
        f.invulnTimer = 0.35
        f.vx = f.facing * 640
        this.shake = 10
        this.pendingSfx.push('explosion')
      } else if (jp('dodge') && f.dodgeCd <= 0) {
        f.action = 'dodge'
        f.actionDuration = 0.27
        f.actionTimer = 0.27
        f.dodgeCd = 0.85
        f.invulnTimer = 0.25
        const dir = inp.left ? -1 : inp.right ? 1 : -f.facing
        f.vx = dir * 640
        for (const seg of f.segments) {
          if (seg.burning) seg.burn = Math.max(0, seg.burn - 0.08)
        }
        this.pendingSfx.push('dash')
      } else if (jp('throwMatch') && f.throwCd <= 0) {
        f.action = 'throw'
        f.actionDuration = 0.26
        f.actionTimer = 0.26
        f.throwCd = 2.0
        f.vx = -f.facing * 60
        this.thrown.push({
          ownerId: f.id,
          x: f.x + f.facing * 36,
          y: f.y - 84,
          vx: f.facing * 720,
          vy: -120,
          angle: 0,
          life: 1.5,
          hue: f.flameHue,
        })
        this.pendingSfx.push('shoot')
      } else if (jp('kick')) {
        f.action = 'kick'
        f.actionDuration = 0.36
        f.actionTimer = 0.36
        f.attackHitDone = false
        f.vx = f.facing * 230
        this.pendingSfx.push('sword')
      } else if (jp('punch')) {
        f.action = 'punch'
        f.actionDuration = 0.25
        f.actionTimer = 0.25
        f.attackHitDone = false
        f.vx = f.facing * 150
        this.pendingSfx.push('sword')
      } else {
        let mv = 0
        if (inp.left) mv -= 1
        if (inp.right) mv += 1
        f.vx = mv * moveSpeed
        if (jp('jump') && f.grounded) {
          f.vy = -700
          f.grounded = false
          f.action = 'jump'
        } else if (f.grounded) {
          f.action = mv !== 0 ? 'run' : 'idle'
        }
      }
    } else if (f.action === 'hurt' || f.action === 'punch' || f.action === 'kick' || f.action === 'throw') {
      f.vx *= Math.exp(-8 * dt)
    } else if (f.action === 'super') {
      f.vx *= Math.exp(-3.2 * dt)
    }

    f.vy += GRAVITY * dt
    f.x += f.vx * dt
    f.y += f.vy * dt
    if (f.y >= GROUND_Y) {
      f.y = GROUND_Y
      f.vy = 0
      if (!f.grounded && f.action === 'jump_attack') {
        f.action = 'idle'
        f.actionTimer = 0
      }
      f.grounded = true
    } else {
      f.grounded = false
    }

    const sep = opp.x - f.x
    if (Math.abs(sep) < 48 && Math.abs(opp.y - f.y) < 90 && f.action !== 'dodge' && opp.action !== 'dodge' && f.action !== 'super') {
      f.x -= (sep >= 0 ? 1 : -1) * (48 - Math.abs(sep)) * 0.5
    }
    f.x = Math.max(LEFT_BOUND, Math.min(RIGHT_BOUND, f.x))
    f.prevInput = { ...inp }
  }

  private resolveCombat(attacker: ServerFighter, defender: ServerFighter): void {
    const act = attacker.action
    if (act !== 'punch' && act !== 'kick' && act !== 'jump_attack' && act !== 'super') return
    if (attacker.attackHitDone) return

    const progress = 1 - attacker.actionTimer / attacker.actionDuration
    const hitWindow =
      act === 'super'
        ? progress >= 0.3 && progress <= 0.72
        : act === 'kick'
          ? progress >= 0.38 && progress <= 0.68
          : progress >= 0.3 && progress <= 0.65
    if (!hitWindow) return

    attacker.attackHitDone = true
    const reach = act === 'super' ? 210 : act === 'kick' ? 152 : act === 'jump_attack' ? 148 : 128
    this.slashes.push({
      x: Math.round(attacker.x + attacker.facing * (act === 'kick' ? 46 : 56)),
      y: Math.round(attacker.y - (act === 'kick' ? 52 : 78)),
      facing: attacker.facing,
      kind: act,
      life: act === 'super' ? 0.28 : 0.18,
      maxLife: act === 'super' ? 0.28 : 0.18,
    })

    const dx = defender.x - attacker.x
    if (dx * attacker.facing <= -20 || Math.abs(dx) > reach) return
    if (Math.abs(defender.y - attacker.y) >= (act === 'jump_attack' || act === 'super' ? 125 : 95)) return

    if (act !== 'super' && (defender.action === 'punch' || defender.action === 'kick') && !defender.attackHitDone) {
      defender.attackHitDone = true
      attacker.vx = -attacker.facing * 360
      defender.vx = -defender.facing * 360
      this.hitstop = 0.08
      this.shake = 10
      this.pendingSfx.push('deflect')
      return
    }
    if (defender.invulnTimer > 0 || defender.action === 'dead') return

    const dmg = act === 'super' ? 22 : act === 'jump_attack' ? 11 : act === 'kick' ? 9 : 6
    const ign = act === 'super' ? 3 : 1
    const kx = act === 'super' ? 620 : act === 'kick' ? 480 : act === 'jump_attack' ? 340 : 230
    const ky = act === 'super' ? -340 : act === 'kick' ? -180 : -90
    this.applyHit(attacker, defender, dmg, ign, kx, ky, act === 'super')
  }

  private stepThrown(dt: number): void {
    for (let i = this.thrown.length - 1; i >= 0; i--) {
      const m = this.thrown[i]!
      m.life -= dt
      m.vy += 420 * dt
      m.x += m.vx * dt
      m.y += m.vy * dt
      m.angle += (m.vx >= 0 ? 1 : -1) * 16 * dt

      const target = m.ownerId === 'p1' ? this.p2 : this.p1
      const owner = m.ownerId === 'p1' ? this.p1 : this.p2
      if (
        target.action !== 'dead' &&
        target.invulnTimer <= 0 &&
        Math.abs(m.x - target.x) < 38 &&
        m.y > target.y - 135 &&
        m.y < target.y + 10
      ) {
        this.applyHit(owner, target, 7, 1, 210, -80, false)
        this.thrown.splice(i, 1)
        continue
      }
      if (m.life <= 0 || m.y >= GROUND_Y || m.x < 0 || m.x > ARENA_W) {
        this.thrown.splice(i, 1)
      }
    }
  }

  private applyHit(
    attacker: ServerFighter,
    defender: ServerFighter,
    dmg: number,
    igniteCount: number,
    kx: number,
    ky: number,
    isSuper: boolean,
  ): void {
    defender.hp = Math.max(0, defender.hp - dmg)
    defender.action = 'hurt'
    defender.actionDuration = isSuper ? 0.38 : 0.2
    defender.actionTimer = defender.actionDuration
    const dir = defender.x >= attacker.x ? 1 : -1
    defender.vx = dir * kx
    defender.vy = ky
    if (!isSuper) attacker.superCharge = Math.min(100, attacker.superCharge + 18)
    defender.superCharge = Math.min(100, defender.superCharge + 14)
    this.hitstop = isSuper ? 0.11 : 0.045
    this.shake = isSuper ? 18 : 7
    this.pendingSfx.push(isSuper ? 'explosion' : 'hit')

    let ignited = 0
    for (const seg of defender.segments) {
      if (!seg.burning && seg.burn < 0.99) {
        seg.burning = true
        seg.burn = Math.max(seg.burn, 0.05)
        ignited++
        if (ignited >= igniteCount) break
      }
    }
    if (defender.hp <= 0) this.killFighter(defender, attacker)
  }

  private stepSmoldering(f: ServerFighter, opp: ServerFighter, dt: number): void {
    if (f.action === 'dead') {
      f.pendingBurnDmg = 0
      return
    }
    let pending = 0
    for (const seg of f.segments) {
      if (!seg.burning) continue
      const delta = Math.min(1 - seg.burn, 0.16 * dt)
      seg.burn += delta
      f.hp = Math.max(0, f.hp - delta * 10)
      pending += (1 - seg.burn) * 10
      if (seg.burn >= 1) {
        seg.burn = 1
        seg.burning = false
      }
    }
    f.pendingBurnDmg = Math.min(f.hp, pending)
    if (f.hp <= 0) this.killFighter(f, opp)
  }

  private killFighter(loser: ServerFighter, winner: ServerFighter): void {
    if (loser.action === 'dead') return
    loser.action = 'dead'
    loser.hp = 0
    loser.pendingBurnDmg = 0
    for (const seg of loser.segments) {
      seg.burn = 1
      seg.burning = false
    }
    this.shake = 16
    this.pendingSfx.push('explosion')
    this.finishRound(winner, `${winner.nick} ПЕРЕМІГ РАУНД!`)
  }

  private finishRound(winner: ServerFighter, text: string): void {
    if (this.roundOverTimer > 0 || this.matchOver) return
    winner.roundsWon += 1
    if (winner.roundsWon >= 2) {
      this.matchOver = true
      this.status = 'ended'
      this.winnerText = `ПЕРЕМОЖЕЦЬ: ${winner.nick}!`
      this.banner = this.winnerText
      this.bannerTimer = 99
    } else {
      this.banner = text
      this.bannerTimer = 2.4
      this.roundOverTimer = 2.4
    }
  }

  private netFighter(f: ServerFighter): DuelFighterNet {
    return {
      id: f.id,
      nick: f.nick,
      x: Math.round(f.x * 10) / 10,
      y: Math.round(f.y * 10) / 10,
      facing: f.facing,
      hp: Math.ceil(f.hp),
      pendingBurnDmg: Math.round(f.pendingBurnDmg),
      superCharge: Math.floor(f.superCharge),
      action: f.action,
      actionTimer: Math.round(f.actionTimer * 100) / 100,
      actionDuration: Math.round(f.actionDuration * 100) / 100,
      invulnTimer: Math.round(f.invulnTimer * 100) / 100,
      animTime: Math.round(f.animTime * 100) / 100,
      roundsWon: f.roundsWon,
      flameHue: f.flameHue,
      segments: f.segments.map((s) => ({
        name: s.name,
        burn: Math.round(s.burn * 100) / 100,
        burning: s.burning,
      })),
    }
  }

  broadcast(): void {
    const sfx = this.pendingSfx.splice(0, this.pendingSfx.length)
    const base = {
      t: 'duel_snap' as const,
      code: this.code,
      status: this.status,
      round: this.round,
      timer: Math.ceil(this.timer),
      banner: this.banner,
      matchOver: this.matchOver,
      winnerText: this.winnerText,
      shake: Math.round(this.shake * 10) / 10,
      p1: this.netFighter(this.p1),
      p2: this.netFighter(this.p2),
      thrown: this.thrown.map((m) => ({
        x: Math.round(m.x),
        y: Math.round(m.y),
        angle: Math.round(m.angle * 100) / 100,
        hue: m.hue,
      })),
      slashes: this.slashes,
      sfx: sfx.length ? sfx : undefined,
    }
    if (this.p1.ws?.readyState === 1) {
      this.p1.ws.send(JSON.stringify({ ...base, you: 'p1' }))
    }
    if (this.p2.ws?.readyState === 1) {
      this.p2.ws.send(JSON.stringify({ ...base, you: 'p2' }))
    }
  }
}

export class DuelManager {
  private readonly rooms = new Map<string, DuelRoom>()
  private readonly bySocket = new Map<WebSocket, DuelRoom>()

  handle(ws: WebSocket, raw: Record<string, unknown>): boolean {
    const t = raw.t
    if (typeof t !== 'string' || !t.startsWith('duel_')) return false

    if (t === 'duel_create') {
      this.leave(ws)
      const nick = typeof raw.nick === 'string' && raw.nick.trim() ? raw.nick.trim().slice(0, 14) : 'Сірник-1'
      const code = this.genCode()
      const room = new DuelRoom(code, nick, ws)
      this.rooms.set(code, room)
      this.bySocket.set(ws, room)
      room.broadcast()
      return true
    }

    if (t === 'duel_join') {
      this.leave(ws)
      const code = typeof raw.code === 'string' ? raw.code.trim() : ''
      const nick = typeof raw.nick === 'string' && raw.nick.trim() ? raw.nick.trim().slice(0, 14) : 'Сірник-2'
      const room = this.rooms.get(code)
      if (!room) {
        ws.send(JSON.stringify({ t: 'duel_error', text: 'Дуель із таким кодом не знайдено.' }))
        return true
      }
      if (!room.joinP2(nick, ws)) {
        ws.send(JSON.stringify({ t: 'duel_error', text: 'У цій дуелі вже є 2 гравці.' }))
        return true
      }
      this.bySocket.set(ws, room)
      room.broadcast()
      return true
    }

    if (t === 'duel_input') {
      const room = this.bySocket.get(ws)
      if (room && typeof raw.input === 'object' && raw.input !== null) {
        room.setInput(ws, raw.input as Partial<DuelInputBit>)
      }
      return true
    }

    if (t === 'duel_rematch') {
      const room = this.bySocket.get(ws)
      if (room && room.p1.ws && room.p2.ws) {
        room.startMatch()
        room.broadcast()
      }
      return true
    }

    if (t === 'duel_leave') {
      this.leave(ws)
      return true
    }

    return true
  }

  leave(ws: WebSocket): void {
    const room = this.bySocket.get(ws)
    if (!room) return
    this.bySocket.delete(ws)
    room.detach(ws)
    if (room.empty) {
      this.rooms.delete(room.code)
    } else {
      room.broadcast()
    }
  }

  tick(dt: number): void {
    for (const room of this.rooms.values()) {
      room.step(dt)
    }
  }

  broadcastAll(): void {
    for (const room of this.rooms.values()) {
      room.broadcast()
    }
  }

  private genCode(): string {
    for (let i = 0; i < 40; i++) {
      const c = String(randomInt(1000, 10000))
      if (!this.rooms.has(c)) return c
    }
    return String(randomInt(1000, 10000))
  }
}
