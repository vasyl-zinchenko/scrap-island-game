import { sound } from '../game/audio'

export type DuelMode = 'bot' | 'local2p' | 'online'

export type SegmentName =
  | 'torso'
  | 'lUpperArm'
  | 'lForearm'
  | 'rUpperArm'
  | 'rForearm'
  | 'lThigh'
  | 'lShin'
  | 'rThigh'
  | 'rShin'

export type FighterAction =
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

export interface MatchSegment {
  name: SegmentName
  /** 0 = ціле дерево, 0..1 = активно тліє, 1 = повністю згоріло в вугілля */
  burn: number
  burning: boolean
}

export interface FighterState {
  id: 'p1' | 'p2'
  name: string
  x: number
  y: number
  vx: number
  vy: number
  facing: 1 | -1
  grounded: boolean
  hp: number
  maxHp: number
  pendingBurnDmg: number
  superCharge: number // 0..100
  action: FighterAction
  actionTimer: number
  actionDuration: number
  attackHitDone: boolean
  dodgeCd: number
  throwCd: number
  invulnTimer: number
  animTime: number
  segments: MatchSegment[]
  roundsWon: number
  flameHue: number
}

interface ThrownMatch {
  ownerId: 'p1' | 'p2'
  x: number
  y: number
  vx: number
  vy: number
  angle: number
  life: number
  hue: number
}

interface EmberParticle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  r: number
  kind: 'spark' | 'smoke' | 'ash' | 'ring'
  color: string
}

interface SlashArc {
  x: number
  y: number
  facing: 1 | -1
  kind: 'punch' | 'kick' | 'jump_attack' | 'super'
  life: number
  maxLife: number
}

export interface DuelHudSnapshot {
  p1Name: string
  p1Hp: number
  p1Pending: number
  p1Super: number
  p1BurningCount: number
  p1Wins: number
  p2Name: string
  p2Hp: number
  p2Pending: number
  p2Super: number
  p2BurningCount: number
  p2Wins: number
  timer: number
  round: number
  banner: string
  matchOver: boolean
  winnerText: string
  onlineStatus: 'idle' | 'connecting' | 'waiting' | 'playing' | 'ended'
  onlineCode: string
  onlineRole: 'p1' | 'p2' | ''
  onlineError: string
}

const ARENA_W = 1280
const ARENA_H = 720
const GROUND_Y = 545
const LEFT_BOUND = 110
const RIGHT_BOUND = ARENA_W - 110
const GRAVITY = 1750
const ROUND_TIME = 99

const SEGMENT_ORDER: SegmentName[] = [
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

function createSegments(): MatchSegment[] {
  return SEGMENT_ORDER.map((name) => ({ name, burn: 0, burning: false }))
}

function createFighter(id: 'p1' | 'p2', x: number, facing: 1 | -1): FighterState {
  return {
    id,
    name: id === 'p1' ? 'P1' : 'P2',
    x,
    y: GROUND_Y,
    vx: 0,
    vy: 0,
    facing,
    grounded: true,
    hp: 100,
    maxHp: 100,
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
    segments: createSegments(),
    roundsWon: 0,
    flameHue: id === 'p1' ? 32 : 16,
  }
}

interface InputState {
  left: boolean
  right: boolean
  jump: boolean
  punch: boolean
  kick: boolean
  throwMatch: boolean
  superMove: boolean
  dodge: boolean
}

const EMPTY_INPUT: InputState = {
  left: false,
  right: false,
  jump: false,
  punch: false,
  kick: false,
  throwMatch: false,
  superMove: false,
  dodge: false,
}

export class MatchDuelEngine {
  private canvas: HTMLCanvasElement | null = null
  private ctx: CanvasRenderingContext2D | null = null
  private raf = 0
  private lastTs = 0
  private mode: DuelMode = 'bot'
  private onHud: (hud: DuelHudSnapshot) => void

  private p1 = createFighter('p1', 380, 1)
  private p2 = createFighter('p2', 900, -1)
  private round = 1
  private timer = ROUND_TIME
  private hitstop = 0
  private shake = 0
  private roundOverTimer = 0
  private banner = 'РАУНД 1 — БІЙ!'
  private bannerTimer = 1.6
  private matchOver = false
  private winnerText = ''
  private worldTime = 0

  private thrownMatches: ThrownMatch[] = []
  private particles: EmberParticle[] = []
  private slashes: SlashArc[] = []
  private keysDown = new Set<string>()
  private justPressed = new Set<string>()
  private mousePunch = false
  private mouseKick = false

  // Онлайн WebSocket-стан
  private ws: WebSocket | null = null
  private netTimer = 0
  private onlineStatus: 'idle' | 'connecting' | 'waiting' | 'playing' | 'ended' = 'idle'
  private onlineCode = ''
  private onlineRole: 'p1' | 'p2' | '' = ''
  private onlineError = ''

  private botThink = 0
  private botInput: InputState = { ...EMPTY_INPUT }

  constructor(onHud: (hud: DuelHudSnapshot) => void) {
    this.onHud = onHud
  }

  mount(canvas: HTMLCanvasElement, mode: DuelMode): void {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    this.mode = mode
    this.p1.roundsWon = 0
    this.p2.roundsWon = 0
    this.round = 1
    this.matchOver = false
    this.winnerText = ''
    this.startRound()

    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    canvas.addEventListener('mousedown', this.onMouseDown)
    canvas.addEventListener('contextmenu', this.onContextMenu)
    this.lastTs = performance.now()
    this.raf = requestAnimationFrame(this.loop)
  }

  setMode(mode: DuelMode): void {
    if (this.mode === 'online' && mode !== 'online') this.leaveOnline()
    this.mode = mode
    if (mode !== 'online') {
      this.onlineStatus = 'idle'
      this.onlineCode = ''
      this.onlineError = ''
      this.restartMatch()
    } else {
      this.onlineStatus = 'idle'
      this.onlineError = ''
      this.banner = ''
      this.emitHud()
    }
  }

  createOnline(nick: string): void {
    this.openSocket({ t: 'duel_create', nick: nick.trim() || 'Сірник-1' })
  }

  joinOnline(code: string, nick: string): void {
    this.openSocket({ t: 'duel_join', code: code.trim(), nick: nick.trim() || 'Сірник-2' })
  }

  rematchOnline(): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ t: 'duel_rematch' }))
    }
  }

  leaveOnline(): void {
    if (this.netTimer) {
      window.clearInterval(this.netTimer)
      this.netTimer = 0
    }
    const sock = this.ws
    this.ws = null
    if (sock && sock.readyState === WebSocket.OPEN) {
      sock.send(JSON.stringify({ t: 'duel_leave' }))
    }
    sock?.close()
    this.onlineStatus = 'idle'
    this.onlineCode = ''
    this.onlineRole = ''
    this.emitHud()
  }

  private openSocket(firstMsg: Record<string, unknown>): void {
    this.leaveOnline()
    this.mode = 'online'
    this.onlineStatus = 'connecting'
    this.onlineError = ''
    this.emitHud()
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const sock = new WebSocket(`${proto}//${location.host}/ws`)
    this.ws = sock
    sock.onopen = () => {
      if (this.ws !== sock) return
      sock.send(JSON.stringify(firstMsg))
      this.netTimer = window.setInterval(() => this.sendOnlineInput(), 1000 / 30)
    }
    sock.onmessage = (ev) => {
      if (this.ws !== sock) return
      try {
        const msg = JSON.parse(String(ev.data)) as Record<string, unknown>
        if (msg.t === 'duel_error' && typeof msg.text === 'string') {
          this.onlineError = msg.text
          this.onlineStatus = 'idle'
          this.emitHud()
        } else if (msg.t === 'duel_snap') {
          this.applyOnlineSnap(msg)
        }
      } catch {
        // ignore malformed
      }
    }
    sock.onclose = () => {
      if (this.ws !== sock) return
      this.ws = null
      if (this.netTimer) {
        window.clearInterval(this.netTimer)
        this.netTimer = 0
      }
      if (!this.onlineError) this.onlineError = "З'єднання перервано"
      this.onlineStatus = 'idle'
      this.emitHud()
    }
  }

  private sendOnlineInput(): void {
    if (this.ws?.readyState !== WebSocket.OPEN || this.onlineStatus !== 'playing') return
    const k = this.keysDown
    const input = {
      left: k.has('KeyA') || k.has('ArrowLeft'),
      right: k.has('KeyD') || k.has('ArrowRight'),
      jump: k.has('KeyW') || k.has('ArrowUp'),
      punch: k.has('KeyJ') || this.mousePunch,
      kick: k.has('KeyK') || this.mouseKick,
      throwMatch: k.has('KeyL') || k.has('KeyE'),
      superMove: k.has('KeyI') || k.has('KeyU') || k.has('KeyQ'),
      dodge: k.has('Space') || k.has('ShiftLeft') || k.has('KeyS'),
    }
    this.mousePunch = false
    this.mouseKick = false
    this.ws.send(JSON.stringify({ t: 'duel_input', input }))
  }

  private applyOnlineSnap(msg: Record<string, unknown>): void {
    this.onlineCode = String(msg.code ?? '')
    this.onlineRole = (msg.you === 'p1' || msg.you === 'p2' ? msg.you : '') as 'p1' | 'p2' | ''
    const st = msg.status
    this.onlineStatus = st === 'playing' || st === 'ended' || st === 'waiting' ? st : 'waiting'
    this.round = Number(msg.round ?? 1)
    this.timer = Number(msg.timer ?? 99)
    this.banner = String(msg.banner ?? '')
    this.matchOver = Boolean(msg.matchOver)
    this.winnerText = String(msg.winnerText ?? '')
    this.shake = Number(msg.shake ?? 0)

    const mapF = (raw: Record<string, unknown>, target: FighterState) => {
      target.name = String(raw.nick ?? target.name)
      target.x = Number(raw.x ?? target.x)
      target.y = Number(raw.y ?? target.y)
      target.facing = raw.facing === -1 ? -1 : 1
      target.hp = Number(raw.hp ?? 100)
      target.pendingBurnDmg = Number(raw.pendingBurnDmg ?? 0)
      target.superCharge = Number(raw.superCharge ?? 0)
      target.action = (raw.action as FighterAction) ?? 'idle'
      target.actionTimer = Number(raw.actionTimer ?? 0)
      target.actionDuration = Number(raw.actionDuration ?? 0.25)
      target.invulnTimer = Number(raw.invulnTimer ?? 0)
      target.animTime = Number(raw.animTime ?? 0)
      target.roundsWon = Number(raw.roundsWon ?? 0)
      if (Array.isArray(raw.segments)) {
        target.segments = raw.segments as MatchSegment[]
      }
    }
    if (msg.p1 && typeof msg.p1 === 'object') mapF(msg.p1 as Record<string, unknown>, this.p1)
    if (msg.p2 && typeof msg.p2 === 'object') mapF(msg.p2 as Record<string, unknown>, this.p2)

    if (Array.isArray(msg.thrown)) {
      this.thrownMatches = (msg.thrown as { x: number; y: number; angle: number; hue: number }[]).map((m) => ({
        ownerId: 'p1',
        x: m.x,
        y: m.y,
        vx: 0,
        vy: 0,
        angle: m.angle,
        life: 1,
        hue: m.hue,
      }))
    }
    if (Array.isArray(msg.slashes)) {
      this.slashes = msg.slashes as SlashArc[]
    }
    if (Array.isArray(msg.sfx)) {
      for (const s of msg.sfx) {
        if (s === 'sword' || s === 'hit' || s === 'explosion' || s === 'dash' || s === 'shoot' || s === 'deflect') {
          sound.play(s)
        }
      }
    }
    this.emitHud()
  }

  restartMatch(): void {
    if (this.mode === 'online') {
      this.rematchOnline()
      return
    }
    this.p1.roundsWon = 0
    this.p2.roundsWon = 0
    this.round = 1
    this.matchOver = false
    this.winnerText = ''
    this.startRound()
  }

  destroy(): void {
    this.leaveOnline()
    cancelAnimationFrame(this.raf)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    this.canvas?.removeEventListener('mousedown', this.onMouseDown)
    this.canvas?.removeEventListener('contextmenu', this.onContextMenu)
    this.canvas = null
    this.ctx = null
  }

  private startRound(): void {
    const w1 = this.p1.roundsWon
    const w2 = this.p2.roundsWon
    this.p1 = createFighter('p1', 380, 1)
    this.p2 = createFighter('p2', 900, -1)
    this.p1.roundsWon = w1
    this.p2.roundsWon = w2
    this.p2.name = this.mode === 'bot' ? 'БОТ' : 'P2'
    this.timer = ROUND_TIME
    this.roundOverTimer = 0
    this.hitstop = 0
    this.shake = 0
    this.thrownMatches = []
    this.particles = []
    this.slashes = []
    this.banner = `РАУНД ${this.round} — БІЙ!`
    this.bannerTimer = 1.5
    this.emitHud()
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
      e.preventDefault()
    }
    if (!this.keysDown.has(e.code)) {
      this.justPressed.add(e.code)
    }
    this.keysDown.add(e.code)
  }

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysDown.delete(e.code)
  }

  private onMouseDown = (e: MouseEvent): void => {
    if (this.mode === 'local2p') return
    if (e.button === 0) this.mousePunch = true
    else if (e.button === 2) this.mouseKick = true
  }

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault()
  }

  private readP1Input(): InputState {
    const k = this.keysDown
    const jp = this.justPressed
    const solo = this.mode === 'bot'
    const punch = solo ? jp.has('KeyJ') || this.mousePunch : jp.has('KeyF')
    const kick = solo ? jp.has('KeyK') || this.mouseKick : jp.has('KeyG')
    this.mousePunch = false
    this.mouseKick = false
    return {
      left: k.has('KeyA') || (solo && k.has('ArrowLeft')),
      right: k.has('KeyD') || (solo && k.has('ArrowRight')),
      jump: jp.has('KeyW') || (solo && jp.has('ArrowUp')),
      punch,
      kick,
      throwMatch: solo ? jp.has('KeyL') || jp.has('KeyE') : jp.has('KeyH'),
      superMove: solo ? jp.has('KeyI') || jp.has('KeyU') || jp.has('KeyQ') : jp.has('KeyT'),
      dodge: solo ? jp.has('Space') || jp.has('ShiftLeft') || jp.has('KeyS') : jp.has('KeyS') || jp.has('ShiftLeft'),
    }
  }

  private readP2Input(): InputState {
    if (this.mode === 'bot') return this.botInput
    const k = this.keysDown
    const jp = this.justPressed
    return {
      left: k.has('ArrowLeft'),
      right: k.has('ArrowRight'),
      jump: jp.has('ArrowUp'),
      punch: jp.has('KeyJ') || jp.has('Numpad1'),
      kick: jp.has('KeyK') || jp.has('Numpad2'),
      throwMatch: jp.has('KeyL') || jp.has('Numpad3'),
      superMove: jp.has('KeyI') || jp.has('Numpad5') || jp.has('Enter'),
      dodge: jp.has('ArrowDown') || jp.has('ShiftRight') || jp.has('Numpad0'),
    }
  }

  private updateBot(dt: number): void {
    this.botThink -= dt
    this.botInput.jump = false
    this.botInput.punch = false
    this.botInput.kick = false
    this.botInput.throwMatch = false
    this.botInput.superMove = false
    this.botInput.dodge = false
    if (this.botThink > 0) return
    this.botThink = 0.13 + Math.random() * 0.13

    const dx = this.p1.x - this.p2.x
    const dist = Math.abs(dx)
    this.botInput.left = false
    this.botInput.right = false
    if (this.p1.action === 'dead' || this.p2.action === 'dead') return

    // Якщо в повітрі поруч із гравцем — робимо удар у стрибку!
    if (!this.p2.grounded && dist < 170) {
      this.botInput.punch = true
      return
    }

    // Якщо накопичився Супер-удар — використовуємо на середній дистанції!
    if (this.p2.superCharge >= 100 && dist < 260 && Math.random() < 0.6) {
      this.botInput.superMove = true
      return
    }

    // Ухилення від атаки гравця
    if ((this.p1.action === 'punch' || this.p1.action === 'kick' || this.p1.action === 'super') && dist < 175) {
      if (this.p2.dodgeCd <= 0 && Math.random() < 0.52) {
        this.botInput.dodge = true
        return
      }
      if (this.p2.grounded && Math.random() < 0.32) {
        this.botInput.jump = true
        return
      }
    }

    if (dist > 260) {
      // На далекій дистанції може кинути палаючий сірник!
      if (this.p2.throwCd <= 0 && Math.random() < 0.35) {
        this.botInput.throwMatch = true
        return
      }
      if (dx < 0) this.botInput.left = true
      else this.botInput.right = true
    } else if (dist > 140) {
      if (dx < 0) this.botInput.left = true
      else this.botInput.right = true
      if (this.p2.grounded && Math.random() < 0.18) this.botInput.jump = true
      else if (this.p2.throwCd <= 0 && Math.random() < 0.14) this.botInput.throwMatch = true
    } else {
      const roll = Math.random()
      if (roll < 0.44) this.botInput.punch = true
      else if (roll < 0.8) this.botInput.kick = true
      else if (this.p2.dodgeCd <= 0) this.botInput.dodge = true
    }
  }

  private loop = (ts: number): void => {
    const dt = Math.min(0.04, (ts - this.lastTs) / 1000)
    this.lastTs = ts
    this.worldTime += dt

    if (this.mode === 'online') {
      this.stepOnlineVisuals(dt)
    } else if (this.hitstop > 0) {
      this.hitstop = Math.max(0, this.hitstop - dt)
    } else {
      this.step(dt)
    }

    this.render()
    this.justPressed.clear()
    this.raf = requestAnimationFrame(this.loop)
  }

  /** В онлайн-режимі сервер рахує фізику, а клієнт крутить живі частинки диму/іскор! */
  private stepOnlineVisuals(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!
      p.life -= dt
      if (p.life <= 0) {
        this.particles.splice(i, 1)
        continue
      }
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (p.kind === 'spark') p.vy += 420 * dt
      else if (p.kind === 'smoke') p.r += 14 * dt
    }
    for (const f of [this.p1, this.p2]) {
      if (f.action === 'dead') continue
      if (Math.random() < 0.35) {
        this.spawnParticle(f.x + (Math.random() - 0.5) * 14, f.y - 135, (Math.random() - 0.5) * 28, -55, 0.4, 2.2, 'spark', '#ffb703')
      }
      for (const seg of f.segments) {
        if (seg.burning && Math.random() < 0.22) {
          const pt = this.segmentWorldCenter(f, seg.name)
          this.spawnParticle(pt.x, pt.y, (Math.random() - 0.5) * 20, -48, 0.8, 6, 'smoke', 'rgba(130, 120, 115, 0.35)')
          if (Math.random() < 0.5) this.spawnParticle(pt.x, pt.y, (Math.random() - 0.5) * 45, -45, 0.4, 2.2, 'spark', '#ff6b2b')
        }
      }
    }
  }

  private step(dt: number): void {
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt)
      if (this.bannerTimer <= 0 && !this.matchOver && this.roundOverTimer <= 0) {
        this.banner = ''
      }
    }

    if (this.shake > 0.2) this.shake *= Math.exp(-12 * dt)
    else this.shake = 0

    if (!this.matchOver && this.roundOverTimer <= 0) {
      this.timer = Math.max(0, this.timer - dt)
      if (this.timer <= 0) {
        const winner = this.p1.hp >= this.p2.hp ? this.p1 : this.p2
        this.finishRound(winner, 'ЧАС ВИЙШОВ!')
      }
    } else if (this.roundOverTimer > 0) {
      this.roundOverTimer -= dt
      if (this.roundOverTimer <= 0 && !this.matchOver) {
        this.round += 1
        this.startRound()
      }
    }

    if (this.mode === 'bot' && this.roundOverTimer <= 0 && !this.matchOver) {
      this.updateBot(dt)
    }

    const canControl = !this.matchOver && this.roundOverTimer <= 0
    const in1 = canControl ? this.readP1Input() : EMPTY_INPUT
    const in2 = canControl ? this.readP2Input() : EMPTY_INPUT

    this.stepFighter(this.p1, this.p2, in1, dt)
    this.stepFighter(this.p2, this.p1, in2, dt)

    if (canControl) {
      this.resolveCombat(this.p1, this.p2)
      this.resolveCombat(this.p2, this.p1)
      this.stepThrownMatches(dt)
    }

    this.stepSmoldering(this.p1, this.p2, dt)
    this.stepSmoldering(this.p2, this.p1, dt)

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!
      p.life -= dt
      if (p.life <= 0) {
        this.particles.splice(i, 1)
        continue
      }
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (p.kind === 'spark') p.vy += 420 * dt
      else if (p.kind === 'smoke') {
        p.vx += Math.sin(this.worldTime * 4 + p.y * 0.05) * 18 * dt
        p.r += 14 * dt
      } else if (p.kind === 'ring') {
        p.r += 340 * dt
      } else {
        p.vy += 260 * dt
      }
    }

    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i]!.life -= dt
      if (this.slashes[i]!.life <= 0) this.slashes.splice(i, 1)
    }

    if (Math.random() < 0.45) {
      for (const f of [this.p1, this.p2]) {
        if (f.action === 'dead') continue
        this.spawnParticle(
          f.x + (Math.random() - 0.5) * 14,
          f.y - 135,
          (Math.random() - 0.5) * 30,
          -55 - Math.random() * 55,
          0.45,
          2.2,
          'spark',
          '#ffb703',
        )
      }
    }

    this.emitHud()
  }

  private stepFighter(f: FighterState, opp: FighterState, input: InputState, dt: number): void {
    f.animTime += dt
    if (f.dodgeCd > 0) f.dodgeCd = Math.max(0, f.dodgeCd - dt)
    if (f.throwCd > 0) f.throwCd = Math.max(0, f.throwCd - dt)
    if (f.invulnTimer > 0) f.invulnTimer = Math.max(0, f.invulnTimer - dt)
    // Повільне пасивне накопичення Супер-шкали в бою
    if (f.action !== 'dead') {
      f.superCharge = Math.min(100, f.superCharge + 4.5 * dt)
    }

    if (f.action === 'dead') {
      f.vy += GRAVITY * dt
      f.y = Math.min(GROUND_Y, f.y + f.vy * dt)
      f.vx *= Math.exp(-6 * dt)
      f.x = Math.max(LEFT_BOUND, Math.min(RIGHT_BOUND, f.x + f.vx * dt))
      return
    }

    const charredLegs = f.segments.filter(
      (s) => (s.name.includes('Thigh') || s.name.includes('Shin')) && s.burn >= 0.99,
    ).length
    const moveSpeed = 375 * (1 - charredLegs * 0.06)

    if (f.actionTimer > 0) {
      f.actionTimer -= dt
      if (f.actionTimer <= 0) {
        f.action = f.grounded ? 'idle' : 'jump'
      }
    }

    const busy =
      f.action === 'punch' ||
      f.action === 'kick' ||
      f.action === 'jump_attack' ||
      f.action === 'throw' ||
      f.action === 'super' ||
      f.action === 'dodge' ||
      f.action === 'hurt'

    // УДАР У СТРИБКУ: якщо боєць у повітрі й тисне руку або ногу!
    if (!f.grounded && !busy && (input.punch || input.kick)) {
      f.facing = opp.x >= f.x ? 1 : -1
      f.action = 'jump_attack'
      f.actionDuration = 0.34
      f.actionTimer = 0.34
      f.attackHitDone = false
      f.vx = f.facing * 330
      f.vy = Math.max(f.vy, 160) // стрімкий випад зверху!
      sound.play('sword')
    } else if (!busy) {
      f.facing = opp.x >= f.x ? 1 : -1

      if (input.superMove && f.superCharge >= 100 && f.grounded) {
        // СУПЕР-УДАР: «Вогняний Вихор» — стрімкий ривок із полум'яним вибухом!
        f.superCharge = 0
        f.action = 'super'
        f.actionDuration = 0.56
        f.actionTimer = 0.56
        f.attackHitDone = false
        f.invulnTimer = 0.35
        f.vx = f.facing * 640
        this.shake = 10
        sound.play('explosion')
        this.spawnParticle(f.x, f.y - 75, 0, 0, 0.35, 24, 'ring', '#ffd166')
        for (let i = 0; i < 20; i++) {
          this.spawnParticle(f.x, f.y - 70, -f.facing * (120 + Math.random() * 240), (Math.random() - 0.5) * 160, 0.45, 3.5, 'spark', '#ff7b00')
        }
      } else if (input.dodge && f.dodgeCd <= 0) {
        f.action = 'dodge'
        f.actionDuration = 0.27
        f.actionTimer = 0.27
        f.dodgeCd = 0.85
        f.invulnTimer = 0.25
        const dir = input.left ? -1 : input.right ? 1 : -f.facing
        f.vx = dir * 640
        for (const seg of f.segments) {
          if (seg.burning) seg.burn = Math.max(0, seg.burn - 0.08)
        }
        sound.play('dash')
        for (let i = 0; i < 8; i++) {
          this.spawnParticle(f.x, f.y - 40, -dir * (60 + Math.random() * 120), -40 - Math.random() * 60, 0.35, 3, 'spark', '#ffd166')
        }
      } else if (input.throwMatch && f.throwCd <= 0) {
        // КИДАННЯ СІРНИКА: швидкий обертовий палаючий сірник!
        f.action = 'throw'
        f.actionDuration = 0.26
        f.actionTimer = 0.26
        f.throwCd = 2.0
        f.vx = -f.facing * 60
        this.thrownMatches.push({
          ownerId: f.id,
          x: f.x + f.facing * 36,
          y: f.y - 84,
          vx: f.facing * 720,
          vy: -120,
          angle: 0,
          life: 1.5,
          hue: f.flameHue,
        })
        sound.play('shoot')
      } else if (input.kick) {
        // УДАР НОГОЮ: потужний поштовх і дальній розмах ногою
        f.action = 'kick'
        f.actionDuration = 0.36
        f.actionTimer = 0.36
        f.attackHitDone = false
        f.vx = f.facing * 230
        sound.play('sword')
      } else if (input.punch) {
        // УДАР РУКОЮ: швидкий замах палаючим сірником
        f.action = 'punch'
        f.actionDuration = 0.25
        f.actionTimer = 0.25
        f.attackHitDone = false
        f.vx = f.facing * 150
        sound.play('sword')
      } else {
        let mv = 0
        if (input.left) mv -= 1
        if (input.right) mv += 1
        f.vx = mv * moveSpeed
        if (input.jump && f.grounded) {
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
      if (Math.random() < 0.8) {
        this.spawnParticle(f.x, f.y - 68, -f.facing * 120, (Math.random() - 0.5) * 140, 0.3, 4, 'spark', '#ffe066')
      }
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
      const push = (48 - Math.abs(sep)) * 0.5
      f.x -= (sep >= 0 ? 1 : -1) * push
    }

    f.x = Math.max(LEFT_BOUND, Math.min(RIGHT_BOUND, f.x))
  }

  private resolveCombat(attacker: FighterState, defender: FighterState): void {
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
    const reach =
      act === 'super'
        ? 210
        : act === 'kick'
          ? 152
          : act === 'jump_attack'
            ? 148
            : 128

    this.slashes.push({
      x: attacker.x + attacker.facing * (act === 'kick' ? 46 : 56),
      y: attacker.y - (act === 'kick' ? 52 : 78),
      facing: attacker.facing,
      kind: act,
      life: act === 'super' ? 0.28 : 0.18,
      maxLife: act === 'super' ? 0.28 : 0.18,
    })

    const dx = defender.x - attacker.x
    const inFront = dx * attacker.facing > -20 && Math.abs(dx) <= reach
    const sameHeight = Math.abs(defender.y - attacker.y) < (attacker.action === 'jump_attack' || attacker.action === 'super' ? 125 : 95)
    if (!inFront || !sameHeight) return

    // Clash (якщо обидва вдарили одночасно, крім супер-удару)
    if (
      attacker.action !== 'super' &&
      (defender.action === 'punch' || defender.action === 'kick') &&
      !defender.attackHitDone
    ) {
      defender.attackHitDone = true
      attacker.vx = -attacker.facing * 360
      defender.vx = -defender.facing * 360
      this.hitstop = 0.08
      this.shake = 10
      sound.play('deflect')
      const midX = (attacker.x + defender.x) / 2
      for (let i = 0; i < 20; i++) {
        this.spawnParticle(midX, attacker.y - 76, (Math.random() - 0.5) * 420, -100 - Math.random() * 260, 0.45, 3.5, 'spark', '#fff3bf')
      }
      return
    }

    if (defender.invulnTimer > 0 || defender.action === 'dead') return

    const instantDmg =
      attacker.action === 'super'
        ? 22
        : attacker.action === 'jump_attack'
          ? 11
          : attacker.action === 'kick'
            ? 9
            : 6
    const igniteCount =
      attacker.action === 'super' ? 3 : attacker.action === 'kick' || attacker.action === 'jump_attack' ? 1 : 1
    const knockX =
      attacker.action === 'super' ? 620 : attacker.action === 'kick' ? 480 : attacker.action === 'jump_attack' ? 340 : 230
    const knockY =
      attacker.action === 'super' ? -340 : attacker.action === 'kick' ? -180 : -90

    this.applyHit(attacker, defender, instantDmg, igniteCount, knockX, knockY, attacker.action === 'super')
  }

  private stepThrownMatches(dt: number): void {
    for (let i = this.thrownMatches.length - 1; i >= 0; i--) {
      const m = this.thrownMatches[i]!
      m.life -= dt
      m.vy += 420 * dt
      m.x += m.vx * dt
      m.y += m.vy * dt
      m.angle += (m.vx >= 0 ? 1 : -1) * 16 * dt

      if (Math.random() < 0.7) {
        this.spawnParticle(m.x, m.y, -m.vx * 0.1, -30 - Math.random() * 40, 0.3, 2.5, 'spark', '#ff922b')
      }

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
        this.thrownMatches.splice(i, 1)
        continue
      }

      if (m.life <= 0 || m.y >= GROUND_Y || m.x < 0 || m.x > ARENA_W) {
        for (let k = 0; k < 8; k++) {
          this.spawnParticle(m.x, Math.min(m.y, GROUND_Y), (Math.random() - 0.5) * 180, -40 - Math.random() * 110, 0.35, 2.5, 'spark', '#ffd166')
        }
        this.thrownMatches.splice(i, 1)
      }
    }
  }

  private applyHit(
    attacker: FighterState,
    defender: FighterState,
    instantDmg: number,
    igniteCount: number,
    knockX: number,
    knockY: number,
    isSuper: boolean,
  ): void {
    defender.hp = Math.max(0, defender.hp - instantDmg)
    defender.action = 'hurt'
    defender.actionDuration = isSuper ? 0.38 : 0.2
    defender.actionTimer = defender.actionDuration
    const dir = defender.x >= attacker.x ? 1 : -1
    defender.vx = dir * knockX
    defender.vy = knockY

    // Заряджаємо Супер-шкалу обом бійцям
    if (!isSuper) attacker.superCharge = Math.min(100, attacker.superCharge + 18)
    defender.superCharge = Math.min(100, defender.superCharge + 14)

    this.hitstop = isSuper ? 0.11 : 0.045
    this.shake = isSuper ? 18 : 7
    sound.play(isSuper ? 'explosion' : 'hit')
    if (isSuper) {
      this.spawnParticle(defender.x, defender.y - 75, 0, 0, 0.4, 30, 'ring', '#ff6b1a')
    }

    // Підпалюємо цілі сірники тіла — вони починають поступово тліти!
    let ignited = 0
    for (const seg of defender.segments) {
      if (!seg.burning && seg.burn < 0.99) {
        seg.burning = true
        seg.burn = Math.max(seg.burn, 0.05)
        ignited++
        if (ignited >= igniteCount) break
      }
    }

    for (let i = 0; i < (isSuper ? 30 : 14); i++) {
      this.spawnParticle(
        defender.x,
        defender.y - 75,
        dir * (80 + Math.random() * 300),
        -80 - Math.random() * 240,
        0.5 + Math.random() * 0.25,
        2.5 + Math.random() * 2.5,
        'spark',
        Math.random() < 0.5 ? '#ff7b00' : '#ffe066',
      )
    }

    if (defender.hp <= 0) {
      this.killFighter(defender, attacker)
    }
  }

  private stepSmoldering(f: FighterState, opp: FighterState, dt: number): void {
    if (f.action === 'dead') {
      f.pendingBurnDmg = 0
      return
    }
    const burnSpeed = 0.16
    const dmgPerFullSegment = 10
    let pending = 0

    for (const seg of f.segments) {
      if (!seg.burning) continue
      const delta = Math.min(1 - seg.burn, burnSpeed * dt)
      seg.burn += delta
      const dmg = delta * dmgPerFullSegment
      f.hp = Math.max(0, f.hp - dmg)
      pending += (1 - seg.burn) * dmgPerFullSegment

      if (Math.random() < 0.28) {
        const pt = this.segmentWorldCenter(f, seg.name)
        this.spawnParticle(pt.x, pt.y, (Math.random() - 0.5) * 20, -45 - Math.random() * 45, 0.85, 6, 'smoke', 'rgba(130, 120, 115, 0.35)')
        if (Math.random() < 0.55) {
          this.spawnParticle(pt.x, pt.y, (Math.random() - 0.5) * 45, -35 - Math.random() * 65, 0.45, 2.2, 'spark', '#ff6b2b')
        }
      }

      if (seg.burn >= 1) {
        seg.burn = 1
        seg.burning = false
      }
    }

    f.pendingBurnDmg = Math.min(f.hp, pending)
    if (f.hp <= 0) this.killFighter(f, opp)
  }

  private killFighter(loser: FighterState, winner: FighterState): void {
    if (loser.action === 'dead') return
    loser.action = 'dead'
    loser.hp = 0
    loser.pendingBurnDmg = 0
    for (const seg of loser.segments) {
      seg.burn = 1
      seg.burning = false
    }
    this.shake = 16
    sound.play('explosion')
    for (let i = 0; i < 36; i++) {
      this.spawnParticle(
        loser.x + (Math.random() - 0.5) * 30,
        loser.y - 40 - Math.random() * 70,
        (Math.random() - 0.5) * 260,
        -60 - Math.random() * 240,
        0.9 + Math.random() * 0.5,
        3 + Math.random() * 3,
        i % 3 === 0 ? 'ash' : 'spark',
        i % 3 === 0 ? '#3a3532' : '#ff7b00',
      )
    }
    this.finishRound(winner, `${winner.name} ПЕРЕМІГ РАУНД!`)
  }

  private finishRound(winner: FighterState, text: string): void {
    if (this.roundOverTimer > 0 || this.matchOver) return
    winner.roundsWon += 1
    if (winner.roundsWon >= 2) {
      this.matchOver = true
      this.winnerText = `ПЕРЕМОЖЕЦЬ: ${winner.name}!`
      this.banner = this.winnerText
      this.bannerTimer = 99
    } else {
      this.banner = text
      this.bannerTimer = 2.4
      this.roundOverTimer = 2.4
    }
    this.emitHud()
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    maxLife: number,
    r: number,
    kind: EmberParticle['kind'],
    color: string,
  ): void {
    if (this.particles.length > 280) this.particles.shift()
    this.particles.push({ x, y, vx, vy, life: maxLife, maxLife, r, kind, color })
  }

  private segmentWorldCenter(f: FighterState, name: SegmentName): { x: number; y: number } {
    const map: Record<SegmentName, [number, number]> = {
      torso: [0, -78],
      lUpperArm: [-12 * f.facing, -86],
      lForearm: [-22 * f.facing, -66],
      rUpperArm: [14 * f.facing, -86],
      rForearm: [26 * f.facing, -72],
      lThigh: [-12 * f.facing, -40],
      lShin: [-18 * f.facing, -16],
      rThigh: [12 * f.facing, -40],
      rShin: [18 * f.facing, -16],
    }
    const [ox, oy] = map[name]
    return { x: f.x + ox, y: f.y + oy }
  }

  private emitHud(): void {
    this.onHud({
      p1Name: this.p1.name,
      p1Hp: Math.ceil(this.p1.hp),
      p1Pending: Math.round(this.p1.pendingBurnDmg),
      p1Super: Math.floor(this.p1.superCharge),
      p1BurningCount: this.p1.segments.filter((s) => s.burning).length,
      p1Wins: this.p1.roundsWon,
      p2Name: this.p2.name,
      p2Hp: Math.ceil(this.p2.hp),
      p2Pending: Math.round(this.p2.pendingBurnDmg),
      p2Super: Math.floor(this.p2.superCharge),
      p2BurningCount: this.p2.segments.filter((s) => s.burning).length,
      p2Wins: this.p2.roundsWon,
      timer: Math.ceil(this.timer),
      round: this.round,
      banner: this.banner,
      matchOver: this.matchOver,
      winnerText: this.winnerText,
      onlineStatus: this.onlineStatus,
      onlineCode: this.onlineCode,
      onlineRole: this.onlineRole,
      onlineError: this.onlineError,
    })
  }

  private render(): void {
    const ctx = this.ctx
    if (!ctx) return

    ctx.save()
    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake * 2, (Math.random() - 0.5) * this.shake * 2)
    }

    // 1. Фон арени
    const bgGrad = ctx.createLinearGradient(0, 0, 0, ARENA_H)
    bgGrad.addColorStop(0, '#121014')
    bgGrad.addColorStop(0.65, '#1d171c')
    bgGrad.addColorStop(1, '#100d0f')
    ctx.fillStyle = bgGrad
    ctx.fillRect(0, 0, ARENA_W, ARENA_H)

    for (const f of [this.p1, this.p2]) {
      if (f.action === 'dead') continue
      const rad = f.action === 'super' ? 320 : 220
      const glow = ctx.createRadialGradient(f.x, f.y - 105, 10, f.x, f.y - 105, rad)
      glow.addColorStop(0, f.action === 'super' ? 'rgba(255, 190, 40, 0.45)' : 'rgba(255, 145, 40, 0.22)')
      glow.addColorStop(1, 'rgba(255, 100, 20, 0)')
      ctx.fillStyle = glow
      ctx.fillRect(f.x - rad, f.y - 105 - rad, rad * 2, rad * 2)
    }

    ctx.fillStyle = '#18141a'
    ctx.beginPath()
    ctx.moveTo(0, GROUND_Y)
    ctx.lineTo(140, 340)
    ctx.lineTo(320, 410)
    ctx.lineTo(540, 230)
    ctx.lineTo(740, 355)
    ctx.lineTo(940, 245)
    ctx.lineTo(1140, 370)
    ctx.lineTo(ARENA_W, 310)
    ctx.lineTo(ARENA_W, GROUND_Y)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = '#131016'
    for (const [px, py, pw, ph] of [
      [95, 290, 48, 255],
      [220, 420, 36, 125],
      [715, 360, 44, 185],
      [1150, 275, 52, 270],
    ] as const) {
      ctx.fillRect(px, py, pw, ph)
      ctx.fillRect(px - 10, py, pw + 20, 16)
    }

    // 2. Кам'яний карниз
    ctx.fillStyle = '#1c181a'
    ctx.fillRect(0, GROUND_Y, ARENA_W, ARENA_H - GROUND_Y)
    ctx.fillStyle = '#6c5b50'
    ctx.fillRect(0, GROUND_Y, ARENA_W, 24)
    ctx.fillStyle = '#4a3d36'
    ctx.fillRect(0, GROUND_Y + 24, ARENA_W, 36)
    ctx.strokeStyle = '#120f10'
    ctx.lineWidth = 3
    for (let x = 90; x < ARENA_W; x += 155) {
      ctx.beginPath()
      ctx.moveTo(x, GROUND_Y)
      ctx.lineTo(x + 12, GROUND_Y + 18)
      ctx.lineTo(x - 4, GROUND_Y + 46)
      ctx.stroke()
    }
    ctx.strokeStyle = '#473c36'
    ctx.lineWidth = 2.5
    for (const gx of [165, 560, 815, 1110]) {
      ctx.beginPath()
      ctx.moveTo(gx, GROUND_Y)
      ctx.lineTo(gx - 8, GROUND_Y - 18)
      ctx.moveTo(gx + 5, GROUND_Y)
      ctx.lineTo(gx + 12, GROUND_Y - 22)
      ctx.stroke()
    }

    // 3. Кинуті палаючі сірники в польоті
    for (const m of this.thrownMatches) {
      ctx.save()
      ctx.translate(m.x, m.y)
      ctx.rotate(m.angle)
      ctx.strokeStyle = '#ebd4a7'
      ctx.lineWidth = 5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(-22, 0)
      ctx.lineTo(18, 0)
      ctx.stroke()
      ctx.fillStyle = '#c92a2a'
      ctx.beginPath()
      ctx.arc(20, 0, 5.5, 0, Math.PI * 2)
      ctx.fill()
      this.drawFlame(ctx, 20, -2, 0.78, m.hue)
      ctx.restore()
    }

    // 4. Бійці
    this.drawFighter(ctx, this.p1)
    this.drawFighter(ctx, this.p2)

    // 5. Дуги ударів
    for (const s of this.slashes) {
      const a = s.life / s.maxLife
      ctx.save()
      ctx.translate(s.x, s.y)
      ctx.scale(s.facing, 1)
      const rad = s.kind === 'super' ? 128 : s.kind === 'kick' ? 78 : s.kind === 'jump_attack' ? 86 : 66
      const color =
        s.kind === 'super'
          ? `rgba(255, 180, 30, ${a})`
          : s.kind === 'kick'
            ? `rgba(255, 110, 50, ${a * 0.9})`
            : s.kind === 'jump_attack'
              ? `rgba(255, 220, 90, ${a * 0.95})`
              : `rgba(240, 235, 225, ${a * 0.85})`
      ctx.beginPath()
      ctx.arc(0, 0, rad, -1.2, 1.15)
      ctx.strokeStyle = color
      ctx.lineWidth = (s.kind === 'super' ? 24 : 13) * a
      ctx.lineCap = 'round'
      ctx.stroke()
      ctx.restore()
    }

    // 6. Частинки
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife)
      ctx.save()
      ctx.globalAlpha = alpha
      if (p.kind === 'ring') {
        ctx.strokeStyle = p.color
        ctx.lineWidth = 6 * alpha
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.stroke()
      } else {
        ctx.fillStyle = p.color
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    ctx.restore()
  }

  private drawFighter(ctx: CanvasRenderingContext2D, f: FighterState): void {
    const segMap = new Map(f.segments.map((s) => [s.name, s]))
    const dir = f.facing
    const t = f.animTime

    let lean = 0.08
    let hipY = -56
    let lLegAng = -0.35
    let rLegAng = 0.35
    let rKneeExtra = -0.18
    let lArmAng = -0.6
    let rArmAng = 0.45
    let swordAng = 0.25

    if (f.action === 'run') {
      const cyc = Math.sin(t * 14)
      lean = 0.22
      hipY = -54 + Math.abs(cyc) * 4
      lLegAng = cyc * 0.72
      rLegAng = -cyc * 0.72
      lArmAng = -cyc * 0.55
      rArmAng = 0.3 + cyc * 0.35
    } else if (f.action === 'jump') {
      lean = 0.14
      lLegAng = -0.55
      rLegAng = 0.45
      lArmAng = -1.1
      rArmAng = -0.3
    } else if (f.action === 'punch') {
      const p = 1 - f.actionTimer / f.actionDuration
      const swing = p < 0.35 ? -1.4 + p * 2 : -0.7 + (p - 0.35) * 3.1
      lean = 0.28
      lLegAng = -0.5
      rLegAng = 0.55
      lArmAng = -0.85
      rArmAng = swing
      swordAng = swing + 0.35
    } else if (f.action === 'kick') {
      // Високий прямий удар ногою вперед!
      const p = 1 - f.actionTimer / f.actionDuration
      const ext = p < 0.4 ? p / 0.4 : Math.max(0, 1 - (p - 0.4) / 0.6)
      lean = -0.28 * ext
      hipY = -58
      lLegAng = -0.25
      rLegAng = 0.35 + ext * 1.45 // нога вилітає горизонтально вперед!
      rKneeExtra = 0.1 * ext
      lArmAng = -0.9
      rArmAng = -0.5
    } else if (f.action === 'jump_attack') {
      // Удар у стрибку: діагональний вогняний випад зверху вниз!
      lean = 0.52
      hipY = -52
      lLegAng = -0.75
      rLegAng = 1.25
      rKneeExtra = 0.2
      lArmAng = -1.2
      rArmAng = 1.35
      swordAng = 1.65
    } else if (f.action === 'throw') {
      lean = 0.35
      lArmAng = -0.8
      rArmAng = 1.55
      swordAng = 1.4
    } else if (f.action === 'super') {
      // Супер-удар: глибокий палаючий випад обома руками вперед!
      lean = 0.58
      hipY = -48
      lLegAng = -0.85
      rLegAng = 0.78
      lArmAng = 1.25
      rArmAng = 1.45
      swordAng = 1.55
    } else if (f.action === 'dodge') {
      lean = -0.35
      hipY = -38
      lLegAng = -0.8
      rLegAng = 0.7
      lArmAng = -1.2
      rArmAng = 1.1
    } else if (f.action === 'hurt') {
      lean = -0.38
      lLegAng = -0.45
      rLegAng = 0.2
      lArmAng = -1.3
      rArmAng = -0.8
    } else if (f.action === 'dead') {
      lean = -1.42
      hipY = -12
      lLegAng = -0.2
      rLegAng = 0.2
    } else {
      hipY = -56 + Math.sin(t * 4) * 2
    }

    ctx.save()
    ctx.translate(f.x, f.y)
    if (f.invulnTimer > 0) ctx.globalAlpha = 0.65

    // Золота аура коли Супер-удар заряджений на 100%!
    if (f.superCharge >= 100 && f.action !== 'dead') {
      ctx.strokeStyle = 'rgba(255, 215, 0, 0.55)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.ellipse(0, -68, 42, 74, 0, 0, Math.PI * 2)
      ctx.stroke()
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)'
    ctx.beginPath()
    ctx.ellipse(0, 2, 34, 8, 0, 0, Math.PI * 2)
    ctx.fill()

    const hipX = 0
    const shoulderX = hipX + Math.sin(lean) * 52 * dir
    const shoulderY = hipY - Math.cos(lean) * 52
    const headX = shoulderX + Math.sin(lean) * 20 * dir
    const headY = shoulderY - Math.cos(lean) * 20

    const limb = (ox: number, oy: number, ang: number, len: number): [number, number] => [
      ox + Math.sin(ang) * len * dir,
      oy + Math.cos(ang) * len,
    ]

    const [lKneeX, lKneeY] = limb(hipX, hipY, lLegAng, 30)
    const [lFootX, lFootY] = limb(lKneeX, lKneeY, lLegAng - 0.25, 29)
    const [rKneeX, rKneeY] = limb(hipX, hipY, rLegAng, 30)
    const [rFootX, rFootY] = limb(rKneeX, rKneeY, rLegAng + rKneeExtra, 31)

    const [lElbX, lElbY] = limb(shoulderX, shoulderY, lArmAng, 25)
    const [lHandX, lHandY] = limb(lElbX, lElbY, lArmAng + 0.3, 24)
    const [rElbX, rElbY] = limb(shoulderX, shoulderY, rArmAng, 25)
    const [rHandX, rHandY] = limb(rElbX, rElbY, rArmAng + 0.25, 24)

    this.drawMatchStick(ctx, hipX, hipY, lKneeX, lKneeY, segMap.get('lThigh')!)
    this.drawMatchStick(ctx, lKneeX, lKneeY, lFootX, lFootY, segMap.get('lShin')!)
    this.drawMatchStick(ctx, shoulderX, shoulderY, lElbX, lElbY, segMap.get('lUpperArm')!)
    this.drawMatchStick(ctx, lElbX, lElbY, lHandX, lHandY, segMap.get('lForearm')!)

    this.drawMatchStick(ctx, hipX, hipY, shoulderX, shoulderY, segMap.get('torso')!, 9.5)

    this.drawMatchStick(ctx, hipX, hipY, rKneeX, rKneeY, segMap.get('rThigh')!)
    this.drawMatchStick(ctx, rKneeX, rKneeY, rFootX, rFootY, segMap.get('rShin')!)
    this.drawMatchStick(ctx, shoulderX, shoulderY, rElbX, rElbY, segMap.get('rUpperArm')!)
    this.drawMatchStick(ctx, rElbX, rElbY, rHandX, rHandY, segMap.get('rForearm')!)

    // Вогник на ступні під час удару ногою!
    if (f.action === 'kick' || f.action === 'jump_attack') {
      this.drawFlame(ctx, rFootX, rFootY, 0.85, f.flameHue)
    }

    // Палаючий сірник у руці
    if (f.action !== 'dead') {
      const bladeLen = f.action === 'super' ? 76 : 54
      const [tipX, tipY] = limb(rHandX, rHandY, swordAng + 0.9, bladeLen)
      ctx.strokeStyle = f.action === 'super' ? '#ffd166' : '#e7cfa0'
      ctx.lineWidth = f.action === 'super' ? 7 : 5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(rHandX, rHandY)
      ctx.lineTo(tipX, tipY)
      ctx.stroke()
      ctx.fillStyle = '#c92a2a'
      ctx.beginPath()
      ctx.arc(tipX, tipY, 5.5, 0, Math.PI * 2)
      ctx.fill()
      this.drawFlame(ctx, tipX, tipY - 3, f.action === 'super' ? 1.35 : 0.72, f.flameHue)
    }

    // Голова сірника
    ctx.save()
    ctx.translate(headX, headY)
    ctx.rotate(lean * dir)
    ctx.fillStyle = f.action === 'dead' ? '#2c2624' : '#b83227'
    ctx.strokeStyle = '#2b130e'
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.ellipse(0, 0, 10, 14, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    if (f.action !== 'dead') {
      this.drawFlame(ctx, 0, -14, f.action === 'super' ? 1.55 : 1.15, f.flameHue)
    }
    ctx.restore()

    ctx.fillStyle = '#4a2b1d'
    for (const [jx, jy] of [
      [hipX, hipY],
      [shoulderX, shoulderY],
      [lFootX, lFootY],
      [rFootX, rFootY],
    ] as const) {
      ctx.beginPath()
      ctx.arc(jx, jy, 4.5, 0, Math.PI * 2)
      ctx.fill()
    }

    ctx.restore()
  }

  private drawMatchStick(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    seg: MatchSegment,
    thickness = 7.5,
  ): void {
    ctx.save()
    ctx.lineCap = 'round'

    ctx.strokeStyle = '#1b120e'
    ctx.lineWidth = thickness + 3
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()

    if (seg.burn <= 0.01) {
      ctx.strokeStyle = '#ebd4a7'
      ctx.lineWidth = thickness
      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      ctx.stroke()
    } else if (seg.burn >= 0.99) {
      ctx.strokeStyle = '#26201f'
      ctx.lineWidth = thickness * 0.85
      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      ctx.stroke()
    } else {
      const grad = ctx.createLinearGradient(x1, y1, x2, y2)
      const edge = Math.max(0.05, Math.min(0.95, seg.burn))
      grad.addColorStop(0, '#221b19')
      grad.addColorStop(Math.max(0, edge - 0.1), '#2a1d17')
      grad.addColorStop(edge, '#ff6b1a')
      grad.addColorStop(Math.min(1, edge + 0.07), '#ffd166')
      grad.addColorStop(Math.min(1, edge + 0.14), '#ebd4a7')
      grad.addColorStop(1, '#ebd4a7')
      ctx.strokeStyle = grad
      ctx.lineWidth = thickness
      ctx.beginPath()
      ctx.moveTo(x1, y1)
      ctx.lineTo(x2, y2)
      ctx.stroke()

      if (seg.burning) {
        const ex = x1 + (x2 - x1) * edge
        const ey = y1 + (y2 - y1) * edge
        ctx.fillStyle = '#ff922b'
        ctx.beginPath()
        ctx.arc(ex, ey, 5 + Math.sin(this.worldTime * 22) * 1.5, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    ctx.restore()
  }

  private drawFlame(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, hue: number): void {
    const flick = Math.sin(this.worldTime * 18 + x * 0.1) * 3 * scale
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)

    ctx.fillStyle = `hsl(${hue}, 100%, 52%)`
    ctx.beginPath()
    ctx.moveTo(-11, 2)
    ctx.quadraticCurveTo(-13, -16, flick, -34)
    ctx.quadraticCurveTo(13, -16, 11, 2)
    ctx.closePath()
    ctx.fill()

    ctx.fillStyle = '#fff3bf'
    ctx.beginPath()
    ctx.moveTo(-5, 0)
    ctx.quadraticCurveTo(-6, -10, flick * 0.5, -20)
    ctx.quadraticCurveTo(6, -10, 5, 0)
    ctx.closePath()
    ctx.fill()

    ctx.restore()
  }
}
