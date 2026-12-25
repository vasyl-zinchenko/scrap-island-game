import {
  CAMERA_LERP,
  FOG_VISION_RADIUS,
  FORGE_RADIUS,
  GHOST_SPOOK_DURATION,
  INTERP_DELAY_MS,
  MAP_SIZE,
  MAX_HP,
  MAX_SHIELD,
  PALETTE,
  PLAYER_RADIUS,
  TICK_DT,
  VEHICLE_CONFIG,
  VISUAL_LERP,
  clamp,
  generateDecor,
  generateWorld,
  lerpAngle,
  stepPlayer,
  type EventMessage,
  type SnapshotMessage,
  type SnapshotPlayer,
  type WorldData,
} from '@scrap/shared'
import { Application, Container, Graphics, Text, Texture, TilingSprite } from 'pixi.js'
import { sound } from './audio'
import { input } from './input'

interface RemoteSample {
  time: number
  x: number
  y: number
  aim: number
}

interface PlayerVisual {
  root: Container
  body: Container
  gfx: Graphics
  hpBar: Graphics
  label: Text
  x: number
  y: number
  aim: number
  walkPhase: number
  lastBody: SnapshotPlayer | null
  samples: RemoteSample[]
  color: number
  nick: string
  self: boolean
  ready: boolean
}

interface Particle {
  active: boolean
  x: number
  y: number
  vx: number
  vy: number
  life: number
  maxLife: number
  r: number
  color: number
}

interface DamageNum {
  active: boolean
  text: Text
  x: number
  y: number
  vy: number
  life: number
  maxLife: number
}

interface HitArc {
  angle: number
  life: number
  maxLife: number
}

function groundTexture(): Texture {
  const size = 160
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return Texture.EMPTY
  ctx.fillStyle = '#2d2720'
  ctx.fillRect(0, 0, size, size)
  ctx.strokeStyle = 'rgba(255, 240, 210, 0.04)'
  ctx.lineWidth = 1
  ctx.strokeRect(0.5, 0.5, size - 1, size - 1)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.14)'
  for (let i = 0; i < 10; i++) {
    ctx.fillRect((i * 43) % size, (i * 29) % size, 6, 3)
  }
  ctx.fillStyle = 'rgba(255, 230, 190, 0.04)'
  for (let i = 0; i < 6; i++) {
    ctx.fillRect((i * 57 + 12) % size, (i * 31 + 19) % size, 4, 4)
  }
  return Texture.from(canvas)
}

function cameraAxis(center: number, view: number): number {
  if (MAP_SIZE <= view) return MAP_SIZE / 2
  const half = view / 2
  return clamp(center, half, MAP_SIZE - half)
}

const VEHICLE_LABELS: Record<string, string> = {
  car: 'МАШИНА [E]',
  plane: 'ЛІТАЧОК [E]',
  mech: 'РОБОТ [E]',
}

const TRAP_WORLD_LABELS: Record<string, string> = {
  mine: 'МІНА',
  bear: 'КАПКАН',
  bounce: 'БАТУТ',
  decoy: 'ФАЛЬШ-ЯЩИК',
  magnet: 'МАГНІТ',
}

export class GameView {
  readonly app = new Application()
  private readonly worldContainer = new Container()
  private readonly staticLayer = new Container()
  private readonly dynamicGfx = new Graphics()
  private readonly playersLayer = new Container()
  private readonly canopyLayer = new Graphics()
  private readonly effectsGfx = new Graphics()
  private readonly worldLabelsLayer = new Container()
  private readonly dmgLayer = new Container()
  private readonly screenOverlay = new Graphics()

  private readonly visuals = new Map<string, PlayerVisual>()
  private readonly particles: Particle[] = []
  private readonly dmgPool: DamageNum[] = []
  private readonly worldLabelPool: Text[] = []
  private readonly hitArcs: HitArc[] = []

  private world: WorldData | null = null
  private ready = false
  private dead = false
  private seed = 0
  private latest: SnapshotMessage | null = null
  private selfId = ''

  // Client-side prediction state
  private predX = MAP_SIZE / 2
  private predY = MAP_SIZE / 2
  private predInit = false

  // Camera & Juice
  private camX = MAP_SIZE / 2
  private camY = MAP_SIZE / 2
  private camReady = false
  private shake = 0
  private spookTimer = 0
  private animTime = 0

  constructor() {
    for (let i = 0; i < 280; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        maxLife: 0.4,
        r: 3,
        color: 0xffffff,
      })
    }
  }

  get canvas(): HTMLCanvasElement {
    return this.app.canvas
  }

  setSeed(seed: number): void {
    if (!seed || seed === this.seed) return
    this.seed = seed
    this.world = generateWorld(seed)
    if (this.ready) this.drawStaticWorld()
  }

  apply(snapshot: SnapshotMessage): void {
    this.latest = snapshot
    this.selfId = snapshot.self.id
    input.ack(snapshot.ack)

    const s = snapshot.self
    if (!this.predInit || !s.alive || s.vehicleId !== null) {
      this.predX = s.x
      this.predY = s.y
      this.predInit = true
    } else {
      let rx = s.x
      let ry = s.y
      for (let i = 0; i < input.pending.length; i++) {
        const p = input.pending[i]!
        const speedMult =
          s.mysteryEffect === 'turbo' ? 1.55 : s.mysteryEffect === 'tiny_slow' ? 0.5 : 1
        const next = stepPlayer({ x: rx, y: ry }, p.keys, TICK_DT, {
          world: this.world ?? undefined,
          slowed: s.slowed,
          rooted: s.rooted,
          ghost: s.ghost,
          mirror: s.mysteryEffect === 'mirror',
          speedMult,
        })
        rx = next.x
        ry = next.y
      }
      const err = Math.hypot(rx - this.predX, ry - this.predY)
      if (err > 140) {
        this.predX = rx
        this.predY = ry
      } else {
        this.predX += (rx - this.predX) * 0.35
        this.predY += (ry - this.predY) * 0.35
      }
    }

    if (this.ready) this.syncPlayers(snapshot)
  }

  handleEvent(ev: EventMessage): void {
    if (!this.ready) return
    if (ev.name === 'explosion') {
      sound.play('explosion', ev.x, ev.y)
      const dist = Math.hypot(ev.x - this.camX, ev.y - this.camY)
      if (dist < 1100) {
        this.shake = Math.min(22, this.shake + (1 - dist / 1100) * 16)
      }
      this.spawnBurst(ev.x, ev.y, 28, ev.kind === 'meteor' ? 0xff4d2a : 0xffaa33, 290)
    } else if (ev.name === 'hit') {
      sound.play('hit', ev.x, ev.y)
      this.spawnBurst(ev.x, ev.y, 8, 0xff595e, 150)
      this.spawnDamageNumber(ev.x, ev.y - 26, `-${ev.damage}`, ev.targetId === this.selfId ? '#ff595e' : '#ffe66d')
      if (ev.targetId === this.selfId) {
        this.shake = Math.min(14, this.shake + 5)
        const ang = Math.atan2(ev.fromY - ev.y, ev.fromX - ev.x)
        this.hitArcs.push({ angle: ang, life: 0.65, maxLife: 0.65 })
      }
    } else if (ev.name === 'sound') {
      sound.play(ev.kind, ev.x, ev.y)
      if (ev.kind === 'deflect') this.spawnBurst(ev.x, ev.y, 12, 0x90e0ef, 210)
      if (ev.kind === 'portal') this.spawnBurst(ev.x, ev.y, 18, 0x38d9ff, 190)
      if (ev.kind === 'shock') this.spawnBurst(ev.x, ev.y, 14, 0xffe047, 170)
    } else if (ev.name === 'ghost_spook') {
      if (ev.targetId === this.selfId) {
        this.spookTimer = GHOST_SPOOK_DURATION
        this.shake = Math.min(18, this.shake + 12)
        sound.play('spook')
      }
    }
  }

  async mount(host: HTMLElement): Promise<void> {
    await this.app.init({
      resizeTo: host,
      antialias: true,
      background: 0x14110e,
      autoDensity: true,
      resolution: Math.min(window.devicePixelRatio || 1, 2),
    })
    if (this.dead) {
      this.app.destroy(true, { children: true })
      return
    }
    this.app.canvas.style.display = 'block'
    this.app.canvas.style.cursor = 'crosshair'
    host.appendChild(this.app.canvas)

    this.playersLayer.sortableChildren = true
    this.worldContainer.addChild(
      this.staticLayer,
      this.dynamicGfx,
      this.playersLayer,
      this.canopyLayer,
      this.effectsGfx,
      this.worldLabelsLayer,
      this.dmgLayer,
    )
    this.app.stage.addChild(this.worldContainer, this.screenOverlay)

    // Пул підписів для предметів, техніки, пасток і порталів (без алокацій у кадрі)
    for (let i = 0; i < 48; i++) {
      const label = new Text({
        text: '',
        style: {
          fill: '#fff6e6',
          fontSize: 12,
          fontWeight: 'bold',
          fontFamily: 'Segoe UI, sans-serif',
          stroke: { color: 0x111111, width: 3 },
        },
      })
      label.anchor.set(0.5, 1)
      label.visible = false
      this.worldLabelsLayer.addChild(label)
      this.worldLabelPool.push(label)
    }

    // Пул цифр шкоди
    for (let i = 0; i < 36; i++) {
      const text = new Text({
        text: '',
        style: {
          fill: '#ffe66d',
          fontSize: 17,
          fontWeight: 'bold',
          fontFamily: 'Segoe UI, sans-serif',
          stroke: { color: 0x111111, width: 3 },
        },
      })
      text.anchor.set(0.5)
      text.visible = false
      this.dmgLayer.addChild(text)
      this.dmgPool.push({ active: false, text, x: 0, y: 0, vy: -48, life: 0, maxLife: 0.75 })
    }

    this.ready = true
    if (this.world) this.drawStaticWorld()
    if (this.latest) this.syncPlayers(this.latest)
    this.app.ticker.add(() => this.frame())
  }

  destroy(): void {
    if (this.dead) return
    this.dead = true
    this.ready = false
    this.visuals.clear()
    if (this.app.renderer) this.app.destroy(true, { children: true })
  }

  private addZoneSign(text: string, sub: string, x: number, y: number, color: string): void {
    const t = new Text({
      text: sub ? `${text}\n${sub}` : text,
      style: {
        fill: color,
        fontSize: 28,
        fontWeight: '800',
        letterSpacing: 3,
        align: 'center',
        fontFamily: 'Segoe UI, sans-serif',
        stroke: { color: 0x12100e, width: 5 },
      },
    })
    t.anchor.set(0.5)
    t.alpha = 0.48
    t.position.set(x, y)
    this.staticLayer.addChild(t)
  }

  private drawStaticWorld(): void {
    const world = this.world
    if (!world) return
    for (const child of [...this.staticLayer.children]) child.destroy({ children: true })
    this.canopyLayer.clear()

    const ground = new TilingSprite({
      texture: groundTexture(),
      width: MAP_SIZE,
      height: MAP_SIZE,
    })
    this.staticLayer.addChild(ground)

    const g = new Graphics()

    // --- Біом: Пустеля (SW) ---
    for (const z of world.desertZones) {
      g.circle(z.x, z.y, z.r).fill({ color: 0xc99c52, alpha: 0.62 })
      g.circle(z.x, z.y, z.r * 0.76).fill({ color: 0xdead62, alpha: 0.35 })
      g.circle(z.x, z.y, z.r).stroke({ width: 6, color: 0xe6be78, alpha: 0.25 })
      // Хвилі дюн
      for (let d = -3; d <= 3; d++) {
        const dy = z.y + d * 120
        g.moveTo(z.x - z.r * 0.5, dy)
          .quadraticCurveTo(z.x, dy - 26, z.x + z.r * 0.5, dy)
          .stroke({ width: 4, color: 0x9c7232, alpha: 0.28 })
      }
    }

    // --- Біом: Болото (SE) ---
    for (const z of world.swampZones) {
      g.circle(z.x, z.y, z.r).fill({ color: 0x243b24, alpha: 0.85 })
      g.circle(z.x, z.y, z.r * 0.68).fill({ color: 0x314f29, alpha: 0.55 })
      g.circle(z.x, z.y, z.r).stroke({ width: 6, color: 0x4b7038, alpha: 0.35 })
      // Болотні калюжі
      for (let i = 0; i < 7; i++) {
        const a = i * 1.1
        const px = z.x + Math.cos(a) * z.r * 0.45
        const py = z.y + Math.sin(a) * z.r * 0.45
        g.ellipse(px, py, 65, 42).fill({ color: 0x1a2e1d, alpha: 0.7 })
        g.ellipse(px, py, 45, 28).stroke({ width: 2, color: 0x628c45, alpha: 0.35 })
      }
    }

    // --- Біом: Ліс (NE) ---
    for (const z of world.forestZones) {
      g.circle(z.x, z.y, z.r).fill({ color: 0x1d3d22, alpha: 0.78 })
      g.circle(z.x, z.y, z.r).stroke({ width: 6, color: 0x3b7a42, alpha: 0.35 })
    }

    // --- Біом: Місто (NW) ---
    g.rect(world.cityBounds.x, world.cityBounds.y, world.cityBounds.w, world.cityBounds.h).fill({
      color: 0x34383e,
      alpha: 0.62,
    })
    g.rect(world.cityBounds.x, world.cityBounds.y, world.cityBounds.w, world.cityBounds.h).stroke({
      width: 6,
      color: 0x5c636e,
      alpha: 0.5,
    })
    // Дорожня розмітка міста
    for (let x = world.cityBounds.x + 360; x < world.cityBounds.x + world.cityBounds.w; x += 470) {
      g.moveTo(x, world.cityBounds.y + 20)
        .lineTo(x, world.cityBounds.y + world.cityBounds.h - 20)
        .stroke({ width: 28, color: 0x26292e, alpha: 0.7 })
    }
    for (let y = world.cityBounds.y + 390; y < world.cityBounds.y + world.cityBounds.h; y += 560) {
      g.moveTo(world.cityBounds.x + 20, y)
        .lineTo(world.cityBounds.x + world.cityBounds.w - 20, y)
        .stroke({ width: 28, color: 0x26292e, alpha: 0.7 })
    }

    // --- Біом: Озеро ---
    g.ellipse(world.lake.x, world.lake.y, world.lake.rx + 14, world.lake.ry + 12).fill({ color: 0x8f7e5e, alpha: 0.5 })
    g.ellipse(world.lake.x, world.lake.y, world.lake.rx, world.lake.ry).fill({ color: 0x1a6585, alpha: 0.96 })
    g.ellipse(world.lake.x, world.lake.y, world.lake.rx * 0.86, world.lake.ry * 0.84).fill({
      color: 0x134e69,
      alpha: 0.7,
    })
    g.ellipse(world.lake.x, world.lake.y, world.lake.rx - 14, world.lake.ry - 10).stroke({
      width: 4,
      color: 0x7bd3f0,
      alpha: 0.45,
    })

    // --- Мости через озеро ---
    for (const b of world.bridges) {
      g.rect(b.x, b.y, b.w, b.h).fill(0x6e543c)
      g.rect(b.x, b.y, b.w, b.h).stroke({ width: 6, color: 0x9c7b58 })
      // Дошки на мосту
      if (b.w < b.h) {
        for (let y = b.y + 20; y < b.y + b.h - 10; y += 28) {
          g.moveTo(b.x + 6, y).lineTo(b.x + b.w - 6, y).stroke({ width: 2, color: 0x4a3726, alpha: 0.7 })
        }
      } else {
        for (let x = b.x + 20; x < b.x + b.w - 10; x += 28) {
          g.moveTo(x, b.y + 6).lineTo(x, b.y + b.h - 6).stroke({ width: 2, color: 0x4a3726, alpha: 0.7 })
        }
      }
    }

    // --- Злітні смуги ---
    for (const rw of world.runways) {
      g.rect(rw.x, rw.y, rw.w, rw.h).fill(0x2f3338)
      g.rect(rw.x, rw.y, rw.w, rw.h).stroke({ width: 4, color: 0xf4c430, alpha: 0.85 })
      for (let x = rw.x + 36; x < rw.x + rw.w - 36; x += 64) {
        g.rect(x, rw.y + rw.h / 2 - 4, 34, 8).fill({ color: 0xf4f1ea, alpha: 0.9 })
      }
    }

    // --- Біом: Гора з кузнею в центрі ---
    g.circle(world.mountain.x, world.mountain.y, world.mountain.r).fill({ color: 0x544d47, alpha: 0.9 })
    g.circle(world.mountain.x, world.mountain.y, world.mountain.r * 0.82).stroke({
      width: 5,
      color: 0x786e65,
      alpha: 0.7,
    })
    g.circle(world.mountain.x, world.mountain.y, world.mountain.r * 0.55).fill({ color: 0x615952, alpha: 0.7 })
    // Кузня в центрі
    g.circle(world.forge.x, world.forge.y, FORGE_RADIUS).fill({ color: 0xff6b2b, alpha: 0.16 })
    g.circle(world.forge.x, world.forge.y, FORGE_RADIUS).stroke({ width: 4, color: 0xff9f1c, alpha: 0.95 })
    // Ковадло + горн
    g.circle(world.forge.x, world.forge.y, 38).fill(0x2b282b)
    g.circle(world.forge.x, world.forge.y, 38).stroke({ width: 4, color: 0xff6b2b })
    g.rect(world.forge.x - 22, world.forge.y - 12, 44, 24).fill(0x45474f)
    g.circle(world.forge.x, world.forge.y, 12).fill(0xffb703)

    // Декор брухту (дрібний, щоб не плутати з лутом)
    for (const item of generateDecor(this.seed)) {
      if (item.kind === 'marker') continue
      g.circle(item.x, item.y, item.r * 0.45).fill({ color: 0x4f4338, alpha: 0.25 })
    }

    // Стіни, скелі, руїни, дерева
    for (const w of world.walls) {
      if (w.kind === 'tree_trunk') {
        const cx = w.x + w.w / 2
        const cy = w.y + w.h / 2
        g.circle(cx, cy, w.w * 0.42).fill(0x523620)
        g.circle(cx, cy, w.w * 0.42).stroke({ width: 2, color: 0x2e1e11 })
        // Пишна крона у верхньому шарі (ховає гравця візуально)
        this.canopyLayer.circle(cx, cy, 52).fill({ color: 0x245229, alpha: 0.68 })
        this.canopyLayer.circle(cx - 12, cy - 10, 32).fill({ color: 0x35753b, alpha: 0.52 })
      } else {
        const fill = w.kind === 'rock' ? 0x70685f : w.kind === 'concrete' ? 0x626973 : 0x826048
        const top = w.kind === 'rock' ? 0x877e74 : w.kind === 'concrete' ? 0x7b838f : 0x9c765a
        // Тінь стіни
        g.rect(w.x + 6, w.y + 6, w.w, w.h).fill({ color: 0x000000, alpha: 0.28 })
        g.rect(w.x, w.y, w.w, w.h).fill(fill)
        g.rect(w.x + 4, w.y + 4, Math.max(4, w.w - 8), Math.max(4, w.h - 8)).fill(top)
        g.rect(w.x, w.y, w.w, w.h).stroke({ width: 3, color: 0x1e1a17 })
      }
    }

    // Зенітні вежі (ППО)
    for (const aa of world.aaTurrets) {
      g.circle(aa.x, aa.y, 26).fill(0x3f444d)
      g.circle(aa.x, aa.y, 26).stroke({ width: 3, color: 0xff4d6d })
      g.rect(aa.x - 6, aa.y - 24, 5, 22).fill(0xd9dde6)
      g.rect(aa.x + 2, aa.y - 24, 5, 22).fill(0xd9dde6)
      g.circle(aa.x, aa.y, 10).fill(0xff4d6d)
    }

    // Межа острова
    g.rect(0, 0, MAP_SIZE, MAP_SIZE).stroke({ width: 16, color: 0xb5672c })

    this.staticLayer.addChild(g)

    // Великі зрозумілі підписи зон на карті
    this.addZoneSign('МІСТО', 'Укриття і руїни', 1350, 1280, '#d8dee9')
    this.addZoneSign('ЛІС', 'Схованка від ворогів', 4550, 1450, '#8ce99a')
    this.addZoneSign('ПУСТЕЛЯ', 'Авто їде швидше', 1180, 4150, '#ffe08a')
    this.addZoneSign('БОЛОТО', 'Сповільнює рух', 4820, 4350, '#a3d977')
    this.addZoneSign('ОЗЕРО', 'Перехід по мостах', 3000, 4880, '#90e0ef')
    this.addZoneSign('ГОРА · КУЗНЯ', 'Сплав 2 зброй [E]', world.forge.x, world.forge.y - 165, '#ffb703')
    for (const rw of world.runways) {
      this.addZoneSign('ЗЛІТНА СМУГА', 'Для літачків', rw.x + rw.w / 2, rw.y - 26, '#ffe066')
    }
    for (const aa of world.aaTurrets) {
      this.addZoneSign('ППО', '', aa.x, aa.y + 42, '#ff6b81')
    }
  }

  private syncPlayers(snapshot: SnapshotMessage): void {
    const now = performance.now()
    const list: SnapshotPlayer[] = [
      snapshot.self,
      ...snapshot.players.filter((p) => p.id !== snapshot.self.id),
    ]
    const seen = new Set<string>()

    for (const body of list) {
      seen.add(body.id)
      const isSelf = body.id === snapshot.self.id
      let vis = this.visuals.get(body.id)
      if (!vis) {
        vis = this.createPlayerVisual(body, isSelf)
        this.visuals.set(body.id, vis)
        this.playersLayer.addChild(vis.root)
      }
      if (!isSelf) {
        vis.samples.push({ time: now, x: body.x, y: body.y, aim: body.aim })
        if (vis.samples.length > 8) vis.samples.shift()
      }
      if (!vis.ready) {
        vis.x = body.x
        vis.y = body.y
        vis.aim = body.aim
        vis.ready = true
      }
      vis.root.visible = (body.alive || body.ghost) && body.vehicleId === null
      vis.root.alpha = !body.connected ? 0.4 : body.ghost ? 0.6 : body.invuln ? 0.8 : 1
      vis.root.zIndex = isSelf ? 3 : body.bounty ? 2 : 1
      if (vis.nick !== body.nick) {
        vis.label.text = body.nick
        vis.nick = body.nick
      }
      vis.lastBody = body
      this.redrawPlayerBody(vis, body, isSelf)
    }

    for (const [id, vis] of this.visuals) {
      if (seen.has(id)) continue
      vis.root.destroy({ children: true })
      this.visuals.delete(id)
    }
  }

  private createPlayerVisual(body: SnapshotPlayer, self: boolean): PlayerVisual {
    const root = new Container()
    const bodyContainer = new Container()
    const gfx = new Graphics()
    bodyContainer.addChild(gfx)
    const hpBar = new Graphics()
    const label = new Text({
      text: body.nick,
      style: {
        fill: self ? '#ffe699' : '#fff8ee',
        fontSize: 13,
        fontWeight: self ? 'bold' : 'normal',
        fontFamily: 'Segoe UI, sans-serif',
        stroke: { color: 0x111111, width: 3 },
      },
    })
    label.anchor.set(0.5, 1)
    label.position.y = -36
    root.addChild(bodyContainer, hpBar, label)
    return {
      root,
      body: bodyContainer,
      gfx,
      hpBar,
      label,
      x: body.x,
      y: body.y,
      aim: body.aim,
      walkPhase: 0,
      lastBody: body,
      samples: [],
      color: body.color,
      nick: body.nick,
      self,
      ready: false,
    }
  }

  private redrawPlayerBody(vis: PlayerVisual, body: SnapshotPlayer, self: boolean): void {
    const g = vis.gfx
    g.clear()

    if (body.ghost) {
      g.circle(0, 0, PLAYER_RADIUS + 3).fill({ color: 0x72efdd, alpha: 0.65 })
      g.circle(0, 0, PLAYER_RADIUS + 7).stroke({ width: 2, color: 0xffffff, alpha: 0.7 })
      g.circle(5, -5, 3).fill(0x0b252a)
      g.circle(5, 5, 3).fill(0x0b252a)
      vis.hpBar.clear()
      return
    }

    const baseColor = PALETTE[body.color] ?? 0xffffff
    const stride = Math.sin(vis.walkPhase) * 7

    // М'яка тінь під чоловічком
    g.ellipse(0, 14, 17, 8).fill({ color: 0x000000, alpha: 0.34 })

    // Аури (лідер, невразливість, бафи/прокляття)
    if (body.bounty) {
      g.circle(0, 0, PLAYER_RADIUS + 13).stroke({ width: 3.5, color: 0xffd700, alpha: 0.95 })
    }
    if (body.invuln) {
      g.circle(0, 0, PLAYER_RADIUS + 9).stroke({ width: 2.5, color: 0x90e0ef, alpha: 0.9 })
    }

    // Анімовані ноги / черевики (крокують при русі!)
    g.roundRect(-5 + stride, -14, 11, 7, 3).fill(0x262322)
    g.roundRect(-5 + stride, -14, 11, 7, 3).stroke({ width: 1.5, color: 0x111111 })
    g.roundRect(-5 - stride, 7, 11, 7, 3).fill(0x262322)
    g.roundRect(-5 - stride, 7, 11, 7, 3).stroke({ width: 1.5, color: 0x111111 })

    // Рюкзак за спиною
    g.roundRect(-17, -11, 9, 22, 4).fill(0x3b322a)
    g.roundRect(-17, -11, 9, 22, 4).stroke({ width: 1.5, color: 0x1a1511 })

    // Тулуб / куртка чоловічка + наплічники
    g.roundRect(-10, -16, 18, 32, 8).fill(baseColor)
    g.roundRect(-10, -16, 18, 32, 8).stroke({ width: 2.5, color: self ? 0xffe699 : 0x1a120c })
    // Наплічники
    g.circle(-2, -14, 6).fill(0x2f2b28)
    g.circle(-2, 14, 6).fill(0x2f2b28)

    // Руки, що тримають зброю
    g.roundRect(4, -14, 14, 6, 3).fill(baseColor)
    g.roundRect(4, 8, 14, 6, 3).fill(baseColor)
    g.circle(18, -10, 4).fill(0xf1c27d) // ліва кисть
    g.circle(18, 10, 4).fill(0xf1c27d) // права кисть

    // Голова в шоломі + візор/очі (чіткий чоловічок!)
    g.circle(1, 0, 11.5).fill(0xf1c27d)
    g.circle(1, 0, 11.5).stroke({ width: 2, color: 0x2b1e16 })
    // Шолом / зачіска в колір гравця
    g.arc(0, 0, 11.5, Math.PI * 0.55, Math.PI * 1.45).fill(baseColor)
    g.arc(0, 0, 11.5, Math.PI * 0.55, Math.PI * 1.45).stroke({ width: 2, color: 0x1a120c })
    // Тактичні окуляри / візор
    g.roundRect(6, -7, 6, 14, 2.5).fill(0x1b263b)
    g.roundRect(8, -5.5, 3, 11, 1.5).fill(0x72efdd)

    // Статус-ефекти
    if (body.burning) g.circle(0, 0, PLAYER_RADIUS + 4).stroke({ width: 3, color: 0xff6b2b })
    if (body.poisoned) g.circle(0, 0, PLAYER_RADIUS + 4).stroke({ width: 3, color: 0x52d65c })
    if (body.slowed) g.circle(0, 0, PLAYER_RADIUS + 2).fill({ color: 0x4cc9f0, alpha: 0.3 })
    if (body.rooted) g.rect(-15, 11, 30, 8).fill(0xb0b8c1)
    if (body.mysteryEffect === 'berserk') {
      g.circle(0, 0, PLAYER_RADIUS + 9).stroke({ width: 3.5, color: 0xff595e })
    } else if (body.mysteryEffect === 'turbo') {
      g.circle(0, 0, PLAYER_RADIUS + 9).stroke({ width: 3, color: 0x52e06e })
    } else if (body.mysteryEffect === 'vampire') {
      g.circle(0, 0, PLAYER_RADIUS + 9).stroke({ width: 3, color: 0xd90429 })
    } else if (body.mysteryEffect === 'drunk' || body.mysteryEffect === 'mirror' || body.mysteryEffect === 'jammed') {
      g.circle(0, 0, PLAYER_RADIUS + 9).stroke({ width: 2.5, color: 0xff3df0 })
    }

    // Зброя в руках чоловічка
    if (body.weaponMelee) {
      const isGolden = body.weaponColor === 0xffd700
      g.rect(14, -2.5, isGolden ? 34 : 28, 5).fill(body.weaponColor)
      g.rect(12, -8, 4, 16).fill(0xffc145)
      if (body.swordSwing > 0) {
        g.arc(4, 0, isGolden ? 72 : 58, -1.15, 1.15).stroke({
          width: isGolden ? 9 : 7,
          color: isGolden ? 0xffd700 : 0xffffff,
          alpha: 0.9,
        })
      }
    } else {
      // Корпус + ствол зброї
      g.roundRect(12, -4.5, 24, 9, 2).fill(body.weaponColor)
      g.roundRect(12, -4.5, 24, 9, 2).stroke({ width: 1.5, color: 0x151515 })
      g.rect(32, -2.5, 8, 5).fill(0x222222)
      g.rect(18, -2, 6, 4).fill({ color: 0xffffff, alpha: 0.45 })
    }

    // Парашут
    if (body.parachuting) {
      g.arc(0, -18, 30, Math.PI, 0).fill({ color: 0xf4f1ea, alpha: 0.9 })
      g.moveTo(-26, -18).lineTo(-6, 0).moveTo(26, -18).lineTo(6, 0).stroke({ width: 2, color: 0xffffff })
    }

    // Смужки HP та Щита над головою
    const bar = vis.hpBar
    bar.clear()
    const w = 44
    bar.rect(-w / 2 - 1, -31, w + 2, 7).fill(0x11100e)
    bar.rect(-w / 2, -30, w * clamp(body.hp / MAX_HP, 0, 1), 5).fill(body.hp > 35 ? 0x52e06e : 0xff4d4d)
    if (body.shield > 0) {
      bar.rect(-w / 2, -36, w * clamp(body.shield / MAX_SHIELD, 0, 1), 3.5).fill(0x4cc9f0)
    }
    if (body.forging > 0) {
      bar.rect(-w / 2, 24, w, 6).fill(0x1a1511)
      bar.rect(-w / 2, 24, w * body.forging, 6).fill(0xff9f1c)
    }
  }

  private spawnBurst(x: number, y: number, count: number, color: number, speed: number): void {
    let spawned = 0
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i]!
      if (p.active) continue
      const ang = Math.random() * Math.PI * 2
      const spd = (0.3 + Math.random() * 0.7) * speed
      p.active = true
      p.x = x
      p.y = y
      p.vx = Math.cos(ang) * spd
      p.vy = Math.sin(ang) * spd
      p.maxLife = 0.25 + Math.random() * 0.35
      p.life = p.maxLife
      p.r = 2 + Math.random() * 4.5
      p.color = color
      spawned++
    }
  }

  private spawnDamageNumber(x: number, y: number, label: string, fill: string): void {
    for (let i = 0; i < this.dmgPool.length; i++) {
      const d = this.dmgPool[i]!
      if (d.active) continue
      d.active = true
      d.x = x + (Math.random() - 0.5) * 16
      d.y = y
      d.vy = -50
      d.maxLife = 0.72
      d.life = d.maxLife
      d.text.text = label
      d.text.style.fill = fill
      d.text.position.set(d.x, d.y)
      d.text.alpha = 1
      d.text.visible = true
      return
    }
  }

  private frame(): void {
    const dt = Math.min(0.05, this.app.ticker.deltaMS / 1000)
    this.animTime += dt
    const snap = this.latest
    if (!snap || !this.world) return

    const s = snap.self
    if ((s.alive || s.ghost) && s.vehicleId === null) {
      const speedMult =
        s.mysteryEffect === 'turbo' ? 1.55 : s.mysteryEffect === 'tiny_slow' ? 0.5 : 1
      const next = stepPlayer({ x: this.predX, y: this.predY }, input.keys, dt, {
        world: this.world,
        slowed: s.slowed,
        rooted: s.rooted,
        ghost: s.ghost,
        mirror: s.mysteryEffect === 'mirror',
        speedMult,
      })
      this.predX = next.x
      this.predY = next.y
    } else if (s.vehicleId) {
      const v = snap.vehicles.find((veh) => veh.id === s.vehicleId)
      if (v) {
        const follow = 1 - Math.exp(-VISUAL_LERP * dt)
        this.predX += (v.x - this.predX) * follow
        this.predY += (v.y - this.predY) * follow
      }
    }

    const renderTime = performance.now() - INTERP_DELAY_MS
    for (const [id, vis] of this.visuals) {
      if (!vis.ready) continue
      const oldX = vis.x
      const oldY = vis.y
      if (id === this.selfId) {
        vis.x = this.predX
        vis.y = this.predY
        vis.aim = input.aim
      } else if (vis.samples.length >= 2) {
        const samples = vis.samples
        let a = samples[0]!
        let b = samples[samples.length - 1]!
        for (let i = 0; i < samples.length - 1; i++) {
          if (samples[i]!.time <= renderTime && samples[i + 1]!.time >= renderTime) {
            a = samples[i]!
            b = samples[i + 1]!
            break
          }
        }
        const span = Math.max(1, b.time - a.time)
        const t = clamp((renderTime - a.time) / span, 0, 1)
        vis.x = a.x + (b.x - a.x) * t
        vis.y = a.y + (b.y - a.y) * t
        vis.aim = lerpAngle(a.aim, b.aim, t)
      }
      const movedDist = Math.hypot(vis.x - oldX, vis.y - oldY)
      if (movedDist > 0.35 && vis.lastBody && vis.lastBody.alive && !vis.lastBody.ghost) {
        vis.walkPhase += movedDist * 0.16
        this.redrawPlayerBody(vis, vis.lastBody, id === this.selfId)
      }
      vis.root.position.set(vis.x, vis.y)
      vis.body.rotation = vis.aim
    }

    this.drawDynamic(snap)
    this.updateEffects(dt)

    const viewW = this.app.screen.width
    const viewH = this.app.screen.height
    const targetX = cameraAxis(this.predX, viewW)
    const targetY = cameraAxis(this.predY, viewH)
    if (!this.camReady) {
      this.camX = targetX
      this.camY = targetY
      this.camReady = true
    } else {
      const look = 1 - Math.exp(-CAMERA_LERP * dt)
      this.camX += (targetX - this.camX) * look
      this.camY += (targetY - this.camY) * look
    }

    let sx = 0
    let sy = 0
    if (this.shake > 0.2) {
      sx = (Math.random() - 0.5) * this.shake * 2
      sy = (Math.random() - 0.5) * this.shake * 2
      this.shake *= Math.exp(-10 * dt)
    } else {
      this.shake = 0
    }

    // П'яне хитання камери
    const isDrunk = snap.self.alive && snap.self.mysteryEffect === 'drunk'
    const drunkSwayX = isDrunk ? Math.sin(this.animTime * 2.7) * 24 : 0
    const drunkSwayY = isDrunk ? Math.cos(this.animTime * 2.1) * 18 : 0
    const targetRot = isDrunk ? Math.sin(this.animTime * 1.9) * 0.085 : 0
    this.worldContainer.rotation += (targetRot - this.worldContainer.rotation) * Math.min(1, dt * 8)

    this.worldContainer.pivot.set(this.camX + drunkSwayX, this.camY + drunkSwayY)
    this.worldContainer.position.set(viewW / 2 + sx, viewH / 2 + sy)
    input.setView(viewW / 2 - (this.camX + drunkSwayX) + sx, viewH / 2 - (this.camY + drunkSwayY) + sy, this.predX, this.predY)
    sound.setListener(this.predX, this.predY)
    this.drawScreenOverlay(snap, dt, viewW, viewH)
  }

  private drawDynamic(snap: SnapshotMessage): void {
    const g = this.dynamicGfx
    const world = this.world!
    g.clear()

    // Підготовка пулу підписів у світі
    let labelIdx = 0
    const placeLabel = (x: number, y: number, text: string, color = '#fff6e6') => {
      if (labelIdx >= this.worldLabelPool.length) return
      const l = this.worldLabelPool[labelIdx++]!
      l.text = text
      l.style.fill = color
      l.position.set(x, y)
      l.visible = true
    }

    // Лінія прицілу від гравця (тонкий орієнтир куди полетить куля)
    if (snap.self.alive && !snap.self.ghost) {
      const len = 115
      g.moveTo(this.predX + Math.cos(input.aim) * 26, this.predY + Math.sin(input.aim) * 26)
        .lineTo(this.predX + Math.cos(input.aim) * len, this.predY + Math.sin(input.aim) * len)
        .stroke({ width: 1.5, color: 0xffe699, alpha: 0.28 })
    }

    // Портали
    const pulse = 0.86 + Math.sin(this.animTime * 5) * 0.14
    for (const p of world.portals) {
      g.circle(p.x, p.y, p.r * pulse).fill({ color: p.color, alpha: 0.26 })
      g.circle(p.x, p.y, p.r).stroke({ width: 4, color: p.color, alpha: 0.95 })
      g.circle(p.x, p.y, p.r * 0.58).stroke({ width: 2.5, color: 0xffffff, alpha: 0.75 })
      if (Math.hypot(p.x - this.predX, p.y - this.predY) < 620) {
        placeLabel(p.x, p.y - p.r - 6, 'ПОРТАЛ', '#90e0ef')
      }
    }

    // Шипи
    for (let i = 0; i < world.spikes.length; i++) {
      const sp = world.spikes[i]!
      const active = snap.hazards.spikesActive[i] ?? false
      g.rect(sp.x, sp.y, sp.w, sp.h).fill({ color: active ? 0x6e1414 : 0x2d2a28, alpha: 0.9 })
      g.rect(sp.x, sp.y, sp.w, sp.h).stroke({ width: 2.5, color: active ? 0xff4d4d : 0x7a726b })
      for (let sx = sp.x + 16; sx < sp.x + sp.w - 8; sx += 24) {
        for (let sy = sp.y + 16; sy < sp.y + sp.h - 8; sy += 24) {
          if (active) {
            g.poly([sx, sy - 7, sx + 6, sy + 5, sx - 6, sy + 5]).fill(0xffe5e5)
          } else {
            g.circle(sx, sy, 3).fill(0x1a1816)
          }
        }
      }
    }

    // Лазерні ворота + важелі
    for (let i = 0; i < world.laserGates.length; i++) {
      const gate = world.laserGates[i]!
      const active = snap.hazards.lasersActive[i] ?? true
      g.circle(gate.x1, gate.y1, 10).fill(0x4a4d57)
      g.circle(gate.x2, gate.y2, 10).fill(0x4a4d57)
      if (active) {
        g.moveTo(gate.x1, gate.y1).lineTo(gate.x2, gate.y2).stroke({ width: 10, color: 0xff2a55, alpha: 0.3 })
        g.moveTo(gate.x1, gate.y1).lineTo(gate.x2, gate.y2).stroke({ width: 4, color: 0xff6b81, alpha: 0.95 })
      }
      g.circle(gate.leverX, gate.leverY, 13).fill(active ? 0xff4d6d : 0x52e06e)
      g.circle(gate.leverX, gate.leverY, 13).stroke({ width: 2.5, color: 0xffffff })
      if (Math.hypot(gate.leverX - this.predX, gate.leverY - this.predY) < 380) {
        placeLabel(gate.leverX, gate.leverY - 16, active ? 'ЛАЗЕР: УВІМК [E]' : 'ЛАЗЕР: ВИМК [E]', active ? '#ff8fa3' : '#8ce99a')
      }
    }

    // Вогняні перешкоди: палаючі ями
    const flicker = Math.sin(this.animTime * 14) * 4
    for (const pit of world.firePits) {
      g.circle(pit.x, pit.y, pit.r + 5).fill({ color: 0x24140e, alpha: 0.9 })
      g.circle(pit.x, pit.y, pit.r).fill({ color: 0xd9381e, alpha: 0.85 })
      g.circle(pit.x, pit.y, pit.r * 0.72 + flicker * 0.5).fill({ color: 0xff7b00, alpha: 0.9 })
      g.circle(pit.x, pit.y, pit.r * 0.42 - flicker * 0.4).fill({ color: 0xffe066, alpha: 0.95 })
      g.circle(pit.x, pit.y, pit.r + 5).stroke({ width: 3, color: 0xff922b, alpha: 0.7 })
      if (Math.hypot(pit.x - this.predX, pit.y - this.predY) < 420) {
        placeLabel(pit.x, pit.y - pit.r - 6, 'ВОГНЯНА ЯМА', '#ff922b')
      }
    }

    // Вогняні перешкоди: ритмічні газові вогнемети
    for (let i = 0; i < world.flameJets.length; i++) {
      const jet = world.flameJets[i]!
      const phase = snap.hazards.flameJetsPhase?.[i] ?? 0
      const cos = Math.cos(jet.angle)
      const sin = Math.sin(jet.angle)
      // Корпус форсунки
      g.circle(jet.x, jet.y, 16).fill(0x3a3d45)
      g.circle(jet.x, jet.y, 16).stroke({ width: 3, color: phase === 2 ? 0xff595e : phase === 1 ? 0xffd166 : 0x7a7f8a })
      g.moveTo(jet.x, jet.y)
        .lineTo(jet.x + cos * 22, jet.y + sin * 22)
        .stroke({ width: 10, color: 0x22242a })
      if (phase === 1) {
        // Попередження перед спалахом
        g.moveTo(jet.x + cos * 18, jet.y + sin * 18)
          .lineTo(jet.x + cos * jet.length, jet.y + sin * jet.length)
          .stroke({ width: 4, color: 0xffd166, alpha: 0.55 })
      } else if (phase === 2) {
        // Палаючий струмінь вогню!
        const endX = jet.x + cos * (jet.length + flicker * 2)
        const endY = jet.y + sin * (jet.length + flicker * 2)
        g.moveTo(jet.x + cos * 16, jet.y + sin * 16)
          .lineTo(endX, endY)
          .stroke({ width: jet.width, color: 0xe63946, alpha: 0.55 })
        g.moveTo(jet.x + cos * 16, jet.y + sin * 16)
          .lineTo(endX, endY)
          .stroke({ width: jet.width * 0.62, color: 0xff7b00, alpha: 0.85 })
        g.moveTo(jet.x + cos * 16, jet.y + sin * 16)
          .lineTo(jet.x + cos * (jet.length * 0.78), jet.y + sin * (jet.length * 0.78))
          .stroke({ width: jet.width * 0.28, color: 0xfff3bf, alpha: 0.95 })
      }
    }

    // Пастки
    for (const tr of snap.traps) {
      if (tr.kind === 'decoy' && !tr.mine) {
        this.drawCrate(g, tr.x, tr.y)
      } else if (tr.kind === 'mine') {
        g.circle(tr.x, tr.y, 13).fill(0x3a3a3a)
        g.circle(tr.x, tr.y, 13).stroke({ width: 2, color: 0x1a1a1a })
        g.circle(tr.x, tr.y, 5).fill(0xff3b30)
      } else if (tr.kind === 'bear') {
        g.circle(tr.x, tr.y, 15).fill({ color: 0x40444a, alpha: 0.7 })
        g.circle(tr.x, tr.y, 15).stroke({ width: 3, color: 0xd0d6de })
        g.circle(tr.x, tr.y, 5).fill(0xff9f1c)
      } else if (tr.kind === 'bounce') {
        g.circle(tr.x, tr.y, 19).fill({ color: 0x00bbf9, alpha: 0.45 })
        g.circle(tr.x, tr.y, 19).stroke({ width: 3, color: 0x90e0ef })
        g.poly([tr.x, tr.y - 9, tr.x + 8, tr.y + 5, tr.x - 8, tr.y + 5]).fill(0xffffff)
      } else if (tr.kind === 'magnet') {
        g.circle(tr.x, tr.y, 19).fill({ color: 0x9b5de5, alpha: 0.35 })
        g.circle(tr.x, tr.y, 19).stroke({ width: 3, color: 0xe0b3ff })
        g.circle(tr.x, tr.y, 7).stroke({ width: 2.5, color: 0xffffff })
      } else if (tr.kind === 'decoy') {
        this.drawCrate(g, tr.x, tr.y)
        g.rect(tr.x - 19, tr.y - 19, 38, 38).stroke({ width: 3, color: 0xff3b30 })
      }
      if (tr.mine) {
        g.circle(tr.x, tr.y, 23).stroke({ width: 1.5, color: 0x52e06e, alpha: 0.7 })
        if (Math.hypot(tr.x - this.predX, tr.y - this.predY) < 420) {
          placeLabel(tr.x, tr.y - 24, TRAP_WORLD_LABELS[tr.kind] ?? 'ПАСТКА', '#b8ff9e')
        }
      }
    }

    // Бочки та ящики з лутом
    for (const pr of snap.props) {
      if (pr.kind === 'barrel') {
        g.circle(pr.x + 3, pr.y + 4, 18).fill({ color: 0x000000, alpha: 0.25 })
        g.circle(pr.x, pr.y, 18).fill(0xc92a2a)
        g.circle(pr.x, pr.y, 18).stroke({ width: 3, color: 0x2b1212 })
        g.circle(pr.x, pr.y, 12).stroke({ width: 2, color: 0xffd43b, alpha: 0.8 })
        g.poly([pr.x, pr.y - 7, pr.x + 6, pr.y + 5, pr.x - 6, pr.y + 5]).fill(0xffd43b)
      } else {
        this.drawCrate(g, pr.x, pr.y)
      }
      if (pr.hp < pr.maxHp) {
        g.rect(pr.x - 18, pr.y - 28, 36, 4).fill(0x1a1a1a)
        g.rect(pr.x - 18, pr.y - 28, 36 * (pr.hp / pr.maxHp), 4).fill(0xffaa33)
      }
    }

    // Лут / підбори з виразними іконками та підписами поруч
    for (const pk of snap.pickups) {
      const glow = 18 + Math.sin(this.animTime * 4 + pk.x) * 3
      g.circle(pk.x, pk.y, glow).fill({ color: pk.color, alpha: 0.22 })
      if (pk.kind === 'golden_weapon') {
        g.circle(pk.x, pk.y, 30).stroke({ width: 3.5, color: 0xffd700, alpha: 0.95 })
      }

      if (pk.kind === 'medkit') {
        g.roundRect(pk.x - 13, pk.y - 12, 26, 24, 4).fill(0xf8f9fa)
        g.roundRect(pk.x - 13, pk.y - 12, 26, 24, 4).stroke({ width: 2, color: 0x2b2b2b })
        g.rect(pk.x - 8, pk.y - 2.5, 16, 5).fill(0xe63946)
        g.rect(pk.x - 2.5, pk.y - 8, 5, 16).fill(0xe63946)
      } else if (pk.kind === 'battery') {
        g.roundRect(pk.x - 10, pk.y - 12, 20, 24, 3).fill(0x00b4d8)
        g.roundRect(pk.x - 10, pk.y - 12, 20, 24, 3).stroke({ width: 2, color: 0x0b2538 })
        g.rect(pk.x - 5, pk.y - 16, 10, 4).fill(0xe0fbfc)
        g.rect(pk.x - 6, pk.y - 2, 12, 4).fill(0xffffff)
      } else if (pk.kind === 'repair') {
        g.roundRect(pk.x - 13, pk.y - 10, 26, 20, 4).fill(0xf4a261)
        g.roundRect(pk.x - 13, pk.y - 10, 26, 20, 4).stroke({ width: 2, color: 0x2b1d12 })
        g.rect(pk.x - 6, pk.y - 14, 12, 4).fill(0x2b1d12)
        g.rect(pk.x - 8, pk.y - 2, 16, 4).fill(0x2b1d12)
      } else if (pk.kind === 'fuel') {
        g.roundRect(pk.x - 10, pk.y - 12, 20, 24, 3).fill(0xe76f51)
        g.roundRect(pk.x - 10, pk.y - 12, 20, 24, 3).stroke({ width: 2, color: 0x2b120e })
        g.rect(pk.x - 6, pk.y - 2, 12, 5).fill(0xffd166)
      } else if (pk.kind === 'trap') {
        g.poly([pk.x, pk.y - 13, pk.x + 13, pk.y, pk.x, pk.y + 13, pk.x - 13, pk.y]).fill(0x9b5de5)
        g.poly([pk.x, pk.y - 13, pk.x + 13, pk.y, pk.x, pk.y + 13, pk.x - 13, pk.y]).stroke({ width: 2, color: 0xffffff })
      } else if (pk.kind === 'mystery') {
        // Ящик-Сюрприз: неоновий фіолетово-золотий ящик із пульсуючою аурою
        const pulseBox = 20 + Math.sin(this.animTime * 6 + pk.x) * 4
        g.circle(pk.x, pk.y, pulseBox).fill({ color: 0xff3df0, alpha: 0.25 })
        g.roundRect(pk.x - 16, pk.y - 16, 32, 32, 6).fill(0x4a154b)
        g.roundRect(pk.x - 16, pk.y - 16, 32, 32, 6).stroke({ width: 3, color: 0xffd700 })
        g.circle(pk.x, pk.y - 4, 6).stroke({ width: 2.5, color: 0xffe66d })
        g.circle(pk.x, pk.y + 8, 2.5).fill(0xffe66d)
      } else {
        // Силует зброї всередині кільця рідкості (звичайна / рідкісна / легендарна / золота)
        const ringColor =
          pk.rarity === 'golden'
            ? 0xffd700
            : pk.rarity === 'legendary'
              ? 0xff922b
              : pk.rarity === 'rare'
                ? 0x4dabf7
                : 0xdee2e6
        if (pk.rarity === 'golden') {
          g.circle(pk.x, pk.y, 24 + Math.sin(this.animTime * 7) * 3).fill({ color: 0xffd700, alpha: 0.28 })
        }
        g.circle(pk.x, pk.y, 16).fill({ color: 0x1a1511, alpha: 0.88 })
        g.circle(pk.x, pk.y, 16).stroke({ width: pk.rarity === 'golden' ? 3.5 : 2.5, color: ringColor })
        g.rect(pk.x - 10, pk.y - 3, 20, 6).fill(pk.color)
        g.rect(pk.x - 6, pk.y + 2, 5, 6).fill(0x8a7968)
      }

      if (Math.hypot(pk.x - this.predX, pk.y - this.predY) < (pk.kind === 'mystery' || pk.rarity === 'golden' ? 620 : 420)) {
        const labelColor =
          pk.kind === 'mystery'
            ? '#ff70f8'
            : pk.kind === 'golden_weapon' || pk.rarity === 'golden'
              ? '#ffd700'
              : pk.rarity === 'legendary'
                ? '#ffa94d'
                : pk.rarity === 'rare'
                  ? '#74c0fc'
                  : pk.kind === 'medkit'
                    ? '#8ce99a'
                    : pk.kind === 'battery'
                      ? '#72efdd'
                      : '#fff6e6'
        const suffix = pk.kind === 'weapon' || pk.kind === 'golden_weapon' ? ' [E]' : ''
        placeLabel(pk.x, pk.y - 20, `${pk.label}${suffix}`, labelColor)
      }
    }

    // Техніка (деталізована + підписи)
    for (const v of snap.vehicles) {
      const r = VEHICLE_CONFIG[v.kind].radius
      const cos = Math.cos(v.angle)
      const sin = Math.sin(v.angle)
      const pt = (lx: number, ly: number): [number, number] => [
        v.x + lx * cos - ly * sin,
        v.y + lx * sin + ly * cos,
      ]
      const poly = (pts: [number, number][]) => pts.flatMap(([lx, ly]) => pt(lx, ly))

      if (v.kind === 'car') {
        // 4 колеса
        for (const [wx, wy] of [
          [-18, -22],
          [18, -22],
          [-18, 22],
          [18, 22],
        ] as [number, number][]) {
          const [px, py] = pt(wx, wy)
          g.circle(px, py, 6).fill(0x181818)
        }
        // Кузов баггі/машини
        g.poly(poly([[-30, -18], [32, -16], [32, 16], [-30, 18]])).fill(0xd97736)
        g.poly(poly([[-30, -18], [32, -16], [32, 16], [-30, 18]])).stroke({ width: 3, color: 0x231a14 })
        // Лобове скло
        g.poly(poly([[4, -12], [18, -11], [18, 11], [4, 12]])).fill(0x74c0fc)
        // Фари
        const [flx, fly] = pt(31, -10)
        const [frx, fry] = pt(31, 10)
        g.circle(flx, fly, 3.5).fill(0xfff3bf)
        g.circle(frx, fry, 3.5).fill(0xfff3bf)
        // Турель на даху
        g.circle(v.x, v.y, 10).fill(0x3a3a40)
        g.moveTo(v.x, v.y)
          .lineTo(v.x + Math.cos(v.turretAngle) * 28, v.y + Math.sin(v.turretAngle) * 28)
          .stroke({ width: 5, color: 0xeaeaea })
      } else if (v.kind === 'plane') {
        const sc = v.airborne ? 1.18 : 1.0
        if (v.airborne) {
          g.ellipse(v.x + 22, v.y + 28, 34, 16).fill({ color: 0x000000, alpha: 0.28 })
        }
        // Крила
        g.poly(poly([[6 * sc, -44 * sc], [16 * sc, -40 * sc], [8 * sc, 44 * sc], [-6 * sc, 44 * sc], [-6 * sc, -44 * sc]])).fill(0x4ea8de)
        g.poly(poly([[6 * sc, -44 * sc], [16 * sc, -40 * sc], [8 * sc, 44 * sc], [-6 * sc, 44 * sc], [-6 * sc, -44 * sc]])).stroke({ width: 2.5, color: 0x162635 })
        // Хвіст
        g.poly(poly([[-30 * sc, -18 * sc], [-22 * sc, -18 * sc], [-22 * sc, 18 * sc], [-30 * sc, 18 * sc]])).fill(0x339af0)
        // Фюзеляж
        g.poly(poly([[-32 * sc, -7 * sc], [34 * sc, -5 * sc], [40 * sc, 0], [34 * sc, 5 * sc], [-32 * sc, 7 * sc]])).fill(0x90e0ef)
        g.poly(poly([[-32 * sc, -7 * sc], [34 * sc, -5 * sc], [40 * sc, 0], [34 * sc, 5 * sc], [-32 * sc, 7 * sc]])).stroke({ width: 2, color: 0x162635 })
        // Кабіна
        const [cx, cy] = pt(8 * sc, 0)
        g.circle(cx, cy, 7 * sc).fill(0x1b263b)
      } else {
        // Робот (Мех)
        const [lx, ly] = pt(-6, -24)
        const [rx, ry] = pt(-6, 24)
        g.circle(lx, ly, 13).fill(0x495057)
        g.circle(rx, ry, 13).fill(0x495057)
        g.circle(v.x, v.y, r - 2).fill(0x5c677d)
        g.circle(v.x, v.y, r - 2).stroke({ width: 4, color: 0x232730 })
        g.circle(v.x, v.y, 16).fill(0x979dac)
        // Світиться візор кабіни
        const [vx, vy] = pt(12, 0)
        g.circle(vx, vy, 6).fill(0xff9f1c)
        // Ракетні стволи
        g.moveTo(v.x, v.y)
          .lineTo(v.x + Math.cos(v.turretAngle) * (r + 16), v.y + Math.sin(v.turretAngle) * (r + 16))
          .stroke({ width: 9, color: 0xff6b35 })
      }

      if (v.disabled > 0) {
        g.circle(v.x, v.y, r + 7).stroke({ width: 3.5, color: 0xffe047 })
      }
      // Смужка броні
      g.rect(v.x - 30, v.y - r - 15, 60, 6).fill(0x1a1a1a)
      g.rect(v.x - 30, v.y - r - 15, 60 * clamp(v.armor / v.maxArmor, 0, 1), 6).fill(0xf4a261)

      if (!v.driverId && Math.hypot(v.x - this.predX, v.y - this.predY) < 650) {
        placeLabel(v.x, v.y - r - 18, VEHICLE_LABELS[v.kind] ?? 'ТЕХНІКА [E]', '#ffd166')
      }
    }

    // Метеорити
    for (const m of snap.meteors) {
      g.circle(m.x, m.y, m.r).fill({ color: 0xff3b30, alpha: 0.2 })
      g.circle(m.x, m.y, m.r).stroke({ width: 3.5, color: 0xff3b30, alpha: 0.9 })
      g.circle(m.x, m.y, m.r * m.progress).fill({ color: 0xff7b00, alpha: 0.4 })
    }

    // Кулі
    for (const b of snap.bullets) {
      g.circle(b.x, b.y, b.r + 1).fill({ color: b.color, alpha: 0.35 })
      g.circle(b.x, b.y, b.r).fill(b.color)
      g.moveTo(b.x, b.y)
        .lineTo(b.x - b.vx * 0.028, b.y - b.vy * 0.028)
        .stroke({ width: Math.max(2, b.r * 0.85), color: b.color, alpha: 0.7 })
    }

    // Ховаємо невикористані підписи з пулу
    for (let i = labelIdx; i < this.worldLabelPool.length; i++) {
      this.worldLabelPool[i]!.visible = false
    }
  }

  private drawCrate(g: Graphics, x: number, y: number): void {
    g.rect(x - 17, y - 16, 38, 38).fill({ color: 0x000000, alpha: 0.22 })
    g.rect(x - 19, y - 19, 38, 38).fill(0xa47148)
    g.rect(x - 19, y - 19, 38, 38).stroke({ width: 3, color: 0x4a2e1b })
    g.moveTo(x - 18, y - 18).lineTo(x + 18, y + 18).stroke({ width: 2.5, color: 0x6f4518 })
    g.moveTo(x + 18, y - 18).lineTo(x - 18, y + 18).stroke({ width: 2.5, color: 0x6f4518 })
    g.rect(x - 6, y - 6, 12, 12).fill(0xffd166)
  }

  private updateEffects(dt: number): void {
    const g = this.effectsGfx
    g.clear()

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i]!
      if (!p.active) continue
      p.life -= dt
      if (p.life <= 0) {
        p.active = false
        continue
      }
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vx *= Math.exp(-4 * dt)
      p.vy *= Math.exp(-4 * dt)
      const alpha = p.life / p.maxLife
      g.circle(p.x, p.y, p.r * alpha).fill({ color: p.color, alpha })
    }

    for (let i = 0; i < this.dmgPool.length; i++) {
      const d = this.dmgPool[i]!
      if (!d.active) continue
      d.life -= dt
      if (d.life <= 0) {
        d.active = false
        d.text.visible = false
        continue
      }
      d.y += d.vy * dt
      d.text.position.set(d.x, d.y)
      d.text.alpha = d.life / d.maxLife
    }
  }

  private drawScreenOverlay(snap: SnapshotMessage, dt: number, viewW: number, viewH: number): void {
    const o = this.screenOverlay
    o.clear()

    const cx = viewW / 2
    const cy = viewH / 2
    for (let i = this.hitArcs.length - 1; i >= 0; i--) {
      const arc = this.hitArcs[i]!
      arc.life -= dt
      if (arc.life <= 0) {
        this.hitArcs.splice(i, 1)
        continue
      }
      const alpha = (arc.life / arc.maxLife) * 0.85
      o.arc(cx, cy, 92, arc.angle - 0.35, arc.angle + 0.35).stroke({ width: 9, color: 0xff3b30, alpha })
    }

    if (snap.weather === 'fog') {
      o.rect(0, 0, viewW, viewH).fill({ color: 0x1e292b, alpha: 0.42 })
      o.circle(cx, cy, Math.min(FOG_VISION_RADIUS * 0.72, Math.min(viewW, viewH) * 0.45)).stroke({
        width: 80,
        color: 0x162022,
        alpha: 0.38,
      })
    }

    // Особистий туман від ящика-сюрпризу
    if (snap.self.alive && snap.self.mysteryEffect === 'blind_fog') {
      const clearR = 175
      const outerR = Math.hypot(viewW, viewH) * 0.65
      o.circle(cx, cy, clearR + outerR * 0.5).stroke({
        width: outerR,
        color: 0x0d1514,
        alpha: 0.93,
      })
    }

    // П'яний ефект — легка рожево-бурштинова димка по краях
    if (snap.self.alive && snap.self.mysteryEffect === 'drunk') {
      const pulseAlpha = 0.14 + Math.sin(this.animTime * 4.5) * 0.06
      o.rect(0, 0, viewW, viewH).fill({ color: 0xb5179e, alpha: pulseAlpha })
    }

    // Дзеркальне керування — неонова рамка нагадування
    if (snap.self.alive && snap.self.mysteryEffect === 'mirror') {
      o.rect(4, 4, viewW - 8, viewH - 8).stroke({ width: 6, color: 0x00f5d4, alpha: 0.65 })
    }

    if (this.spookTimer > 0) {
      this.spookTimer = Math.max(0, this.spookTimer - dt)
      const alpha = Math.min(0.88, (this.spookTimer / GHOST_SPOOK_DURATION) * 1.1)
      o.rect(0, 0, viewW, viewH).fill({ color: 0x05080a, alpha })
    }
  }
}
