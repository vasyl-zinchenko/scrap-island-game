import { MAP_SIZE, PORTAL_RADIUS } from './config'
import { clamp, mulberry32 } from './math'
import { SpatialHash, type SpatialItem } from './spatialHash'

export type BiomeKind = 'city' | 'forest' | 'desert' | 'swamp' | 'lake' | 'mountain'

export interface WallRect extends SpatialItem {
  w: number
  h: number
  kind: 'concrete' | 'ruin' | 'rock' | 'tree_trunk'
}

export interface ZoneCircle {
  x: number
  y: number
  r: number
  biome: BiomeKind
}

export interface BridgeRect {
  x: number
  y: number
  w: number
  h: number
}

export interface RunwayRect {
  id: string
  x: number
  y: number
  w: number
  h: number
  angle: number
}

export interface PortalDef {
  id: string
  pairId: string
  x: number
  y: number
  r: number
  color: number
}

export interface SpikePadDef {
  id: string
  x: number
  y: number
  w: number
  h: number
  phaseOffset: number
}

export interface LaserGateDef {
  id: string
  x1: number
  y1: number
  x2: number
  y2: number
  leverX: number
  leverY: number
}

export interface AATurretDef {
  id: string
  x: number
  y: number
}

export interface FirePitDef {
  id: string
  x: number
  y: number
  r: number
}

export interface FlameJetDef {
  id: string
  x: number
  y: number
  angle: number
  length: number
  width: number
  phaseOffset: number
}

export interface VehicleSpawnDef {
  id: string
  kind: 'car' | 'plane' | 'mech'
  x: number
  y: number
  angle: number
}

export interface PropSpawnDef {
  id: string
  kind: 'barrel' | 'crate'
  x: number
  y: number
}

export interface WorldData {
  seed: number
  forge: { x: number; y: number }
  lake: { x: number; y: number; rx: number; ry: number }
  mountain: { x: number; y: number; r: number }
  forestZones: ZoneCircle[]
  swampZones: ZoneCircle[]
  desertZones: ZoneCircle[]
  cityBounds: { x: number; y: number; w: number; h: number }
  bridges: BridgeRect[]
  runways: RunwayRect[]
  portals: PortalDef[]
  walls: WallRect[]
  wallHash: SpatialHash<WallRect>
  spikes: SpikePadDef[]
  laserGates: LaserGateDef[]
  aaTurrets: AATurretDef[]
  firePits: FirePitDef[]
  flameJets: FlameJetDef[]
  vehicleSpawns: VehicleSpawnDef[]
  propSpawns: PropSpawnDef[]
  spawnPoints: { x: number; y: number }[]
}

export function generateWorld(seed: number): WorldData {
  const rand = mulberry32(seed ^ 0x51a7c3)
  const walls: WallRect[] = []
  let wallId = 0

  const addWall = (x: number, y: number, w: number, h: number, kind: WallRect['kind']) => {
    walls.push({
      id: `w${wallId++}`,
      x,
      y,
      w,
      h,
      r: Math.hypot(w, h) * 0.5,
      kind,
    })
  }

  const forge = { x: MAP_SIZE / 2, y: MAP_SIZE / 2 }
  const mountain = { x: MAP_SIZE / 2, y: MAP_SIZE / 2, r: 580 }
  const lake = { x: 3000, y: 4720, rx: 820, ry: 520 }
  const cityBounds = { x: 380, y: 380, w: 2050, h: 1950 }

  // Мости через озеро (північ-південь і захід-схід)
  const bridges: BridgeRect[] = [
    { x: 2925, y: 4140, w: 150, h: 1160 },
    { x: 2100, y: 4650, w: 1800, h: 140 },
  ]

  // Злітні смуги для літачків
  const runways: RunwayRect[] = [
    { id: 'rw1', x: 760, y: 4460, w: 740, h: 130, angle: 0 },
    { id: 'rw2', x: 3650, y: 560, w: 740, h: 130, angle: 0 },
  ]

  // Зони біомів
  const forestZones: ZoneCircle[] = [
    { x: 4550, y: 1450, r: 620, biome: 'forest' },
    { x: 5150, y: 2050, r: 480, biome: 'forest' },
    { x: 3920, y: 1850, r: 360, biome: 'forest' },
  ]

  const desertZones: ZoneCircle[] = [
    { x: 1180, y: 4350, r: 860, biome: 'desert' },
    { x: 1550, y: 3450, r: 540, biome: 'desert' },
  ]

  const swampZones: ZoneCircle[] = [
    { x: 4820, y: 4350, r: 780, biome: 'swamp' },
    { x: 4380, y: 3680, r: 440, biome: 'swamp' },
  ]

  // Стіни гори навколо кузні (4 кутові дуги, залишаємо 4 широкі проходи N/S/E/W)
  const mDist = 390
  const mWallLen = 210
  const mThick = 46
  // NW, NE, SW, SE бастіони гори
  addWall(forge.x - mDist, forge.y - mDist, mWallLen, mThick, 'rock')
  addWall(forge.x - mDist, forge.y - mDist, mThick, mWallLen, 'rock')
  addWall(forge.x + mDist - mWallLen, forge.y - mDist, mWallLen, mThick, 'rock')
  addWall(forge.x + mDist - mThick, forge.y - mDist, mThick, mWallLen, 'rock')
  addWall(forge.x - mDist, forge.y + mDist - mThick, mWallLen, mThick, 'rock')
  addWall(forge.x - mDist, forge.y + mDist - mWallLen, mThick, mWallLen, 'rock')
  addWall(forge.x + mDist - mWallLen, forge.y + mDist - mThick, mWallLen, mThick, 'rock')
  addWall(forge.x + mDist - mThick, forge.y + mDist - mWallLen, mThick, mWallLen, 'rock')

  // Місто з руїнами (NW): 10 зруйнованих будівель із проходами
  for (let i = 0; i < 11; i++) {
    const bx = cityBounds.x + 120 + (i % 4) * 470 + Math.round((rand() - 0.5) * 90)
    const by = cityBounds.y + 120 + Math.floor(i / 4) * 560 + Math.round((rand() - 0.5) * 90)
    const bw = 210 + Math.round(rand() * 110)
    const bh = 180 + Math.round(rand() * 90)
    const t = 28
    // Верхня та нижня стіни з прорізом
    addWall(bx, by, bw * 0.42, t, 'ruin')
    addWall(bx + bw * 0.62, by, bw * 0.38, t, 'ruin')
    addWall(bx, by + bh - t, bw, t, 'concrete')
    // Бічні стіни з входом
    addWall(bx, by, t, bh * 0.45, 'concrete')
    addWall(bx + bw - t, by + bh * 0.45, t, bh * 0.55, 'ruin')
  }

  // Дерева в лісі (стовбури зупиняють кулі, але можна обходити)
  for (const fz of forestZones) {
    const count = Math.round(fz.r / 34)
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2
      const d = Math.sqrt(rand()) * (fz.r - 60)
      const tx = fz.x + Math.cos(a) * d
      const ty = fz.y + Math.sin(a) * d
      if (tx < 3600 && ty < 800) continue // не перекривати злітну смугу
      addWall(tx - 16, ty - 16, 32, 32, 'tree_trunk')
    }
  }

  // Камені та укриття в пустелі й болоті
  for (let i = 0; i < 14; i++) {
    const rx = 500 + rand() * 1650
    const ry = 2750 + rand() * 1300
    addWall(rx, ry, 70 + rand() * 80, 42 + rand() * 35, 'rock')
  }
  for (let i = 0; i < 12; i++) {
    const rx = 4050 + rand() * 1450
    const ry = 3100 + rand() * 1900
    addWall(rx, ry, 55 + rand() * 65, 55 + rand() * 55, 'rock')
  }

  // Парні портали
  const portals: PortalDef[] = [
    { id: 'pA', pairId: 'pB', x: 1080, y: 2680, r: PORTAL_RADIUS, color: 0x38d9ff },
    { id: 'pB', pairId: 'pA', x: 4920, y: 2850, r: PORTAL_RADIUS, color: 0xc77dff },
  ]

  // Шипи за ритмом
  const spikes: SpikePadDef[] = [
    { id: 'sp1', x: 2945, y: 2490, w: 110, h: 70, phaseOffset: 0 },
    { id: 'sp2', x: 2945, y: 3440, w: 110, h: 70, phaseOffset: 2.0 },
    { id: 'sp3', x: 2945, y: 4400, w: 110, h: 80, phaseOffset: 1.0 },
    { id: 'sp4', x: 1420, y: 1520, w: 96, h: 96, phaseOffset: 0.5 },
    { id: 'sp5', x: 4460, y: 3180, w: 96, h: 96, phaseOffset: 1.5 },
  ]

  // Лазерні ворота з важелем
  const laserGates: LaserGateDef[] = [
    { id: 'lg1', x1: 2560, y1: 2940, x2: 2560, y2: 3060, leverX: 2490, leverY: 2890 },
    { id: 'lg2', x1: 3440, y1: 2940, x2: 3440, y2: 3060, leverX: 3510, leverY: 3110 },
    { id: 'lg3', x1: 2930, y1: 4920, x2: 3070, y2: 4920, leverX: 2875, leverY: 4860 },
  ]

  // Зенітні вежі (стріляють по літачках)
  const aaTurrets: AATurretDef[] = [
    { id: 'aa1', x: 2480, y: 2480 },
    { id: 'aa2', x: 3560, y: 3560 },
    { id: 'aa3', x: 2150, y: 4320 },
  ]

  // Вогняні перешкоди: палаючі ями з лавою/брухтом
  const firePits: FirePitDef[] = [
    { id: 'fp1', x: 2740, y: 2740, r: 58 },
    { id: 'fp2', x: 3260, y: 3260, r: 58 },
    { id: 'fp3', x: 1750, y: 1750, r: 64 },
    { id: 'fp4', x: 1120, y: 3150, r: 62 },
    { id: 'fp5', x: 4250, y: 2620, r: 58 },
    { id: 'fp6', x: 3650, y: 4280, r: 54 },
  ]

  // Вогняні перешкоди: ритмічні газові вогнемети-форсунки
  const flameJets: FlameJetDef[] = [
    { id: 'fj1', x: 2620, y: 3000, angle: 0, length: 185, width: 42, phaseOffset: 0 },
    { id: 'fj2', x: 3380, y: 3000, angle: Math.PI, length: 185, width: 42, phaseOffset: 2.2 },
    { id: 'fj3', x: 1960, y: 1180, angle: Math.PI * 0.5, length: 175, width: 40, phaseOffset: 1.1 },
    { id: 'fj4', x: 3000, y: 4520, angle: 0, length: 165, width: 40, phaseOffset: 3.0 },
    { id: 'fj5', x: 4650, y: 3680, angle: -Math.PI * 0.5, length: 170, width: 40, phaseOffset: 0.7 },
  ]

  // Фіксовані точки появи техніки
  const vehicleSpawns: VehicleSpawnDef[] = [
    { id: 'v_car_1', kind: 'car', x: 1620, y: 3820, angle: 0 },
    { id: 'v_car_2', kind: 'car', x: 2320, y: 1680, angle: Math.PI * 0.5 },
    { id: 'v_car_3', kind: 'car', x: 3880, y: 3920, angle: Math.PI },
    { id: 'v_plane_1', kind: 'plane', x: 960, y: 4525, angle: 0 },
    { id: 'v_plane_2', kind: 'plane', x: 3850, y: 625, angle: 0 },
    { id: 'v_mech_1', kind: 'mech', x: 2180, y: 2980, angle: 0 },
    { id: 'v_mech_2', kind: 'mech', x: 3820, y: 2980, angle: Math.PI },
  ]

  // Побудова spatial hash для стін
  const wallHash = new SpatialHash<WallRect>()
  for (const wall of walls) wallHash.insertRect(wall)

  // Точки появи бочок і ящиків (перевіряємо, щоб не в стіні і не у воді)
  const propSpawns: PropSpawnDef[] = []
  let propId = 0
  const isClearProp = (x: number, y: number): boolean => {
    if (x < 260 || x > MAP_SIZE - 260 || y < 260 || y > MAP_SIZE - 260) return false
    if (Math.hypot(x - forge.x, y - forge.y) < 170) return false
    if (isWaterAt(lake, bridges, x, y)) return false
    for (const w of wallHash.query(x, y, 50)) {
      if (x + 28 > w.x && x - 28 < w.x + w.w && y + 28 > w.y && y - 28 < w.y + w.h) return false
    }
    return true
  }

  for (let i = 0; i < 160 && propSpawns.length < 56; i++) {
    const x = 350 + rand() * (MAP_SIZE - 700)
    const y = 350 + rand() * (MAP_SIZE - 700)
    if (!isClearProp(x, y)) continue
    propSpawns.push({
      id: `pr${propId++}`,
      kind: propSpawns.length % 2 === 0 ? 'barrel' : 'crate',
      x: Math.round(x),
      y: Math.round(y),
    })
  }

  // Точки відродження гравців по всій карті
  const spawnPoints: { x: number; y: number }[] = [
    { x: 2550, y: 2650 },
    { x: 3450, y: 2650 },
    { x: 2550, y: 3350 },
    { x: 3450, y: 3350 },
    { x: 1350, y: 1200 },
    { x: 1900, y: 2150 },
    { x: 4300, y: 1300 },
    { x: 4950, y: 2300 },
    { x: 1200, y: 3750 },
    { x: 1850, y: 4720 },
    { x: 4550, y: 4150 },
    { x: 3950, y: 4720 },
  ]

  return {
    seed,
    forge,
    lake,
    mountain,
    forestZones,
    swampZones,
    desertZones,
    cityBounds,
    bridges,
    runways,
    portals,
    walls,
    wallHash,
    spikes,
    laserGates,
    aaTurrets,
    firePits,
    flameJets,
    vehicleSpawns,
    propSpawns,
    spawnPoints,
  }
}

export function isOnBridge(bridges: BridgeRect[], x: number, y: number): boolean {
  for (let i = 0; i < bridges.length; i++) {
    const b = bridges[i]!
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return true
  }
  return false
}

export function isWaterAt(
  lake: { x: number; y: number; rx: number; ry: number },
  bridges: BridgeRect[],
  x: number,
  y: number,
): boolean {
  if (isOnBridge(bridges, x, y)) return false
  const dx = (x - lake.x) / lake.rx
  const dy = (y - lake.y) / lake.ry
  return dx * dx + dy * dy < 1
}

export function isOnRunway(world: WorldData, x: number, y: number): boolean {
  for (const rw of world.runways) {
    if (x >= rw.x && x <= rw.x + rw.w && y >= rw.y && y <= rw.y + rw.h) return true
  }
  return false
}

export function getBiomeAt(world: WorldData, x: number, y: number): BiomeKind {
  if (Math.hypot(x - world.mountain.x, y - world.mountain.y) <= world.mountain.r) return 'mountain'
  if (isWaterAt(world.lake, world.bridges, x, y)) return 'lake'
  for (const z of world.forestZones) {
    if (Math.hypot(x - z.x, y - z.y) <= z.r) return 'forest'
  }
  for (const z of world.swampZones) {
    if (Math.hypot(x - z.x, y - z.y) <= z.r) return 'swamp'
  }
  for (const z of world.desertZones) {
    if (Math.hypot(x - z.x, y - z.y) <= z.r) return 'desert'
  }
  return 'city'
}

export function circleIntersectsRect(
  cx: number,
  cy: number,
  cr: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): boolean {
  const nearestX = clamp(cx, rx, rx + rw)
  const nearestY = clamp(cy, ry, ry + rh)
  const dx = cx - nearestX
  const dy = cy - nearestY
  return dx * dx + dy * dy < cr * cr
}

/** Виштовхує коло за межі стін, води (якщо не літає) та лісу (для машини). */
export function resolveWorldCollision(
  world: WorldData,
  x: number,
  y: number,
  radius: number,
  opts: { flying?: boolean; blockedByForest?: boolean } = {},
): { x: number; y: number; hitWall: boolean } {
  let nx = clamp(x, radius, MAP_SIZE - radius)
  let ny = clamp(y, radius, MAP_SIZE - radius)
  let hitWall = false

  if (opts.flying) return { x: nx, y: ny, hitWall }

  const nearby = world.wallHash.query(nx, ny, radius + 220)
  for (let i = 0; i < nearby.length; i++) {
    const w = nearby[i]!
    const nearestX = clamp(nx, w.x, w.x + w.w)
    const nearestY = clamp(ny, w.y, w.y + w.h)
    const dx = nx - nearestX
    const dy = ny - nearestY
    const d2 = dx * dx + dy * dy
    if (d2 < radius * radius) {
      hitWall = true
      const d = Math.sqrt(d2)
      if (d > 0.0001) {
        const push = radius - d
        nx += (dx / d) * push
        ny += (dy / d) * push
      } else {
        // Центр всередині прямокутника — виштовхуємо до найближчої грані
        const left = nx - w.x
        const right = w.x + w.w - nx
        const top = ny - w.y
        const bottom = w.y + w.h - ny
        const m = Math.min(left, right, top, bottom)
        if (m === left) nx = w.x - radius
        else if (m === right) nx = w.x + w.w + radius
        else if (m === top) ny = w.y - radius
        else ny = w.y + w.h + radius
      }
    }
  }

  // Вода (озеро) не пускає пішоходів, машини й роботів, крім мостів
  if (isWaterAt(world.lake, world.bridges, nx, ny)) {
    const dx = (nx - world.lake.x) / world.lake.rx
    const dy = (ny - world.lake.y) / world.lake.ry
    const len = Math.hypot(dx, dy) || 1
    nx = world.lake.x + (dx / len) * (world.lake.rx + radius * 0.5)
    ny = world.lake.y + (dy / len) * (world.lake.ry + radius * 0.5)
    hitWall = true
  }

  // Машина не заїжджає в густий ліс
  if (opts.blockedByForest) {
    for (const fz of world.forestZones) {
      const dx = nx - fz.x
      const dy = ny - fz.y
      const dist = Math.hypot(dx, dy)
      const minDist = fz.r + radius * 0.4
      if (dist < minDist) {
        const len = dist || 1
        nx = fz.x + (dx / len) * minDist
        ny = fz.y + (dy / len) * minDist
        hitWall = true
      }
    }
  }

  return {
    x: clamp(nx, radius, MAP_SIZE - radius),
    y: clamp(ny, radius, MAP_SIZE - radius),
    hitWall,
  }
}

export function pointHitsWall(world: WorldData, x: number, y: number, r = 4): WallRect | null {
  const nearby = world.wallHash.query(x, y, r + 200)
  for (let i = 0; i < nearby.length; i++) {
    const w = nearby[i]!
    if (circleIntersectsRect(x, y, r, w.x, w.y, w.w, w.h)) return w
  }
  return null
}
