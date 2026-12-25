import { mulberry32 } from './math'

export type BasicWeaponKind =
  | 'pistol'
  | 'shotgun'
  | 'rifle'
  | 'smg'
  | 'sword'
  | 'sniper'
  | 'rocket'
  | 'cryo_carbine'
  | 'flame_shotgun'
  | 'acid_crossbow'
  | 'tesla_gun'
  | 'gravity_cannon'
  | 'ricochet_disc'
  | 'homing_pod'
  | 'phantom_piercer'
  | 'golden_minigun'
  | 'sunbreaker'
  | 'zeus_bolt'
  | 'royal_boomerang'
  | 'golden_katana'

export type UniqueBody = 'pistol' | 'carbine' | 'cannon' | 'bow' | 'disc'
export type WeaponCore = 'fire' | 'ice' | 'shock' | 'gravity' | 'poison'
export type WeaponMutation = 'ricochet' | 'homing' | 'split' | 'boomerang' | 'pierce'
export type WeaponFlaw = 'recoil' | 'overheat' | 'teleport_back' | 'loud'
export type WeaponRarity = 'common' | 'rare' | 'legendary' | 'golden'

export interface WeaponData {
  id: string
  name: string
  kind: 'basic' | 'unique'
  basicKind?: BasicWeaponKind
  rarity: WeaponRarity
  body?: UniqueBody
  core?: WeaponCore
  mutation?: WeaponMutation
  flaw?: WeaponFlaw
  damage: number
  fireRate: number // пострілів/с
  bulletSpeed: number
  range: number
  pellets: number
  spread: number // радіани
  magSize: number // 0 = безліміт / ближній бій
  reloadTime: number
  splashRadius: number
  melee: boolean
  color: number
  accentColor: number
  frags: number
  firstVictim?: string
  evolved?: boolean
  evolvedBonus?: string
  description: string
}

/** 20 продуманих видів зброї: 5 звичайної, 5 рідкісної, 5 легендарної, 5 золотої. */
export const BASIC_WEAPONS: Record<BasicWeaponKind, Omit<WeaponData, 'id' | 'frags'>> = {
  // === 5 ЗВИЧАЙНОЇ (common) ===
  pistol: {
    name: 'Пістолет',
    kind: 'basic',
    basicKind: 'pistol',
    rarity: 'common',
    damage: 18,
    fireRate: 3.4,
    bulletSpeed: 980,
    range: 760,
    pellets: 1,
    spread: 0.04,
    magSize: 0,
    reloadTime: 0,
    splashRadius: 0,
    melee: false,
    color: 0xb9b1a4,
    accentColor: 0xe3d6c0,
    description: 'Надійний пістолет без обмеження набоїв',
  },
  shotgun: {
    name: 'Дробовик',
    kind: 'basic',
    basicKind: 'shotgun',
    rarity: 'common',
    damage: 14,
    fireRate: 1.15,
    bulletSpeed: 840,
    range: 460,
    pellets: 6,
    spread: 0.28,
    magSize: 6,
    reloadTime: 1.7,
    splashRadius: 0,
    melee: false,
    color: 0x8f5b3a,
    accentColor: 0xd99b52,
    description: '6 дробин за постріл, нищівний зблизька',
  },
  rifle: {
    name: 'Автомат',
    kind: 'basic',
    basicKind: 'rifle',
    rarity: 'common',
    damage: 15,
    fireRate: 7.8,
    bulletSpeed: 1080,
    range: 860,
    pellets: 1,
    spread: 0.08,
    magSize: 28,
    reloadTime: 1.6,
    splashRadius: 0,
    melee: false,
    color: 0x5f6b64,
    accentColor: 0x99b0a0,
    description: 'Швидкострільний автомат середньої дистанції',
  },
  smg: {
    name: 'Пістолет-кулемет',
    kind: 'basic',
    basicKind: 'smg',
    rarity: 'common',
    damage: 11,
    fireRate: 11.5,
    bulletSpeed: 980,
    range: 680,
    pellets: 1,
    spread: 0.13,
    magSize: 34,
    reloadTime: 1.35,
    splashRadius: 0,
    melee: false,
    color: 0x7a8288,
    accentColor: 0xc2cbd1,
    description: 'Надшвидкий ПП для агресивного бою',
  },
  sword: {
    name: 'Меч',
    kind: 'basic',
    basicKind: 'sword',
    rarity: 'common',
    damage: 46,
    fireRate: 2.1,
    bulletSpeed: 0,
    range: 76,
    pellets: 1,
    spread: 0,
    magSize: 0,
    reloadTime: 0,
    splashRadius: 0,
    melee: true,
    color: 0x9fd8ff,
    accentColor: 0xffffff,
    description: 'Ближній бій, відбиває кулі при вчасному ударі',
  },

  // === 5 РІДКІСНОЇ (rare) ===
  sniper: {
    name: 'Снайперка',
    kind: 'basic',
    basicKind: 'sniper',
    rarity: 'rare',
    damage: 74,
    fireRate: 0.8,
    bulletSpeed: 1720,
    range: 1500,
    pellets: 1,
    spread: 0.005,
    magSize: 5,
    reloadTime: 2.0,
    splashRadius: 0,
    melee: false,
    color: 0x4b6a88,
    accentColor: 0x9ad1ff,
    description: 'Велика шкода і дальність, снайперська точність',
  },
  rocket: {
    name: 'Ракетниця',
    kind: 'basic',
    basicKind: 'rocket',
    rarity: 'rare',
    damage: 80,
    fireRate: 0.65,
    bulletSpeed: 660,
    range: 1000,
    pellets: 1,
    spread: 0.02,
    magSize: 3,
    reloadTime: 2.3,
    splashRadius: 140,
    melee: false,
    color: 0xa64438,
    accentColor: 0xffa64d,
    description: 'Вибухові ракети, сильні проти техніки й укриттів',
  },
  cryo_carbine: {
    name: 'Кріо-Карабін',
    kind: 'basic',
    basicKind: 'cryo_carbine',
    rarity: 'rare',
    core: 'ice',
    damage: 21,
    fireRate: 5.5,
    bulletSpeed: 1120,
    range: 920,
    pellets: 1,
    spread: 0.05,
    magSize: 22,
    reloadTime: 1.5,
    splashRadius: 0,
    melee: false,
    color: 0x4cc9f0,
    accentColor: 0xd0f4ff,
    description: 'Крижані заряди сповільнюють ворога при влучанні',
  },
  flame_shotgun: {
    name: 'Вогняний Обріз',
    kind: 'basic',
    basicKind: 'flame_shotgun',
    rarity: 'rare',
    core: 'fire',
    damage: 16,
    fireRate: 1.25,
    bulletSpeed: 860,
    range: 520,
    pellets: 6,
    spread: 0.25,
    magSize: 6,
    reloadTime: 1.7,
    splashRadius: 0,
    melee: false,
    color: 0xf25c2a,
    accentColor: 0xffc15e,
    description: 'Запалювальний дріб підпалює ворогів на 3 с',
  },
  acid_crossbow: {
    name: 'Кислотний Арбалет',
    kind: 'basic',
    basicKind: 'acid_crossbow',
    rarity: 'rare',
    body: 'bow',
    core: 'poison',
    damage: 54,
    fireRate: 1.45,
    bulletSpeed: 1380,
    range: 1200,
    pellets: 1,
    spread: 0.015,
    magSize: 7,
    reloadTime: 1.5,
    splashRadius: 0,
    melee: false,
    color: 0x52d65c,
    accentColor: 0xb8ff9e,
    description: 'Отруйні болти наносять тривалу шкоду отрутою',
  },

  // === 5 ЛЕГЕНДАРНОЇ (legendary) ===
  tesla_gun: {
    name: 'Грозовий Тесла-Ган',
    kind: 'basic',
    basicKind: 'tesla_gun',
    rarity: 'legendary',
    core: 'shock',
    damage: 34,
    fireRate: 3.1,
    bulletSpeed: 1260,
    range: 980,
    pellets: 1,
    spread: 0.03,
    magSize: 16,
    reloadTime: 1.6,
    splashRadius: 0,
    melee: false,
    color: 0xffe047,
    accentColor: 0xfff8b8,
    description: 'Б’є ланцюгом струму по сусідніх ворогах і глушить техніку',
  },
  gravity_cannon: {
    name: 'Граві-Гармата',
    kind: 'basic',
    basicKind: 'gravity_cannon',
    rarity: 'legendary',
    body: 'cannon',
    core: 'gravity',
    damage: 68,
    fireRate: 0.95,
    bulletSpeed: 780,
    range: 980,
    pellets: 1,
    spread: 0.02,
    magSize: 5,
    reloadTime: 1.9,
    splashRadius: 130,
    melee: false,
    color: 0x9b5de5,
    accentColor: 0xe0b3ff,
    description: 'Стягує ворогів гравітацією та підриває по площі',
  },
  ricochet_disc: {
    name: 'Рикошетний Дискомет',
    kind: 'basic',
    basicKind: 'ricochet_disc',
    rarity: 'legendary',
    body: 'disc',
    mutation: 'ricochet',
    damage: 40,
    fireRate: 2.8,
    bulletSpeed: 1080,
    range: 1150,
    pellets: 1,
    spread: 0.02,
    magSize: 12,
    reloadTime: 1.4,
    splashRadius: 0,
    melee: false,
    color: 0x00f5d4,
    accentColor: 0xffffff,
    description: 'Гострі диски рикошетять від стін до 3 разів',
  },
  homing_pod: {
    name: 'Ракетний Шукач',
    kind: 'basic',
    basicKind: 'homing_pod',
    rarity: 'legendary',
    body: 'cannon',
    mutation: 'homing',
    damage: 58,
    fireRate: 1.15,
    bulletSpeed: 740,
    range: 1100,
    pellets: 1,
    spread: 0.04,
    magSize: 5,
    reloadTime: 2.0,
    splashRadius: 115,
    melee: false,
    color: 0xff922b,
    accentColor: 0xffe066,
    description: 'Самонавідні ракети переслідують піхоту й літачки',
  },
  phantom_piercer: {
    name: 'Фантомний Пробійник',
    kind: 'basic',
    basicKind: 'phantom_piercer',
    rarity: 'legendary',
    mutation: 'pierce',
    damage: 78,
    fireRate: 1.0,
    bulletSpeed: 1850,
    range: 1550,
    pellets: 1,
    spread: 0.004,
    magSize: 6,
    reloadTime: 1.9,
    splashRadius: 0,
    melee: false,
    color: 0xb197fc,
    accentColor: 0xf3d9fa,
    description: 'Пробиває стіни та укриття наскрізь',
  },

  // === 5 ЗОЛОТОЇ (golden) ===
  golden_minigun: {
    name: 'Золотий Мініган Барона',
    kind: 'basic',
    basicKind: 'golden_minigun',
    rarity: 'golden',
    core: 'fire',
    mutation: 'ricochet',
    damage: 19,
    fireRate: 13.0,
    bulletSpeed: 1220,
    range: 980,
    pellets: 1,
    spread: 0.09,
    magSize: 55,
    reloadTime: 2.1,
    splashRadius: 0,
    melee: false,
    color: 0xffd700,
    accentColor: 0xfff3bf,
    description: 'Золотий шквал вогняних рикошетних куль',
  },
  sunbreaker: {
    name: 'Сонцелом',
    kind: 'basic',
    basicKind: 'sunbreaker',
    rarity: 'golden',
    body: 'cannon',
    core: 'fire',
    mutation: 'split',
    damage: 76,
    fireRate: 1.05,
    bulletSpeed: 840,
    range: 1120,
    pellets: 1,
    spread: 0.015,
    magSize: 5,
    reloadTime: 1.9,
    splashRadius: 150,
    melee: false,
    color: 0xffcc00,
    accentColor: 0xff6b2b,
    description: 'Сонячний снаряд ділиться в польоті й спалює все навколо',
  },
  zeus_bolt: {
    name: 'Блискавка Зевса',
    kind: 'basic',
    basicKind: 'zeus_bolt',
    rarity: 'golden',
    core: 'shock',
    mutation: 'pierce',
    damage: 82,
    fireRate: 1.35,
    bulletSpeed: 1950,
    range: 1600,
    pellets: 1,
    spread: 0.003,
    magSize: 8,
    reloadTime: 1.6,
    splashRadius: 0,
    melee: false,
    color: 0xffe066,
    accentColor: 0xffffff,
    description: 'Золота блискавка пробиває стіни, б’є ланцюгом і глушить техніку',
  },
  royal_boomerang: {
    name: 'Королівський Шторм-Диск',
    kind: 'basic',
    basicKind: 'royal_boomerang',
    rarity: 'golden',
    body: 'disc',
    core: 'ice',
    mutation: 'boomerang',
    damage: 46,
    fireRate: 2.6,
    bulletSpeed: 1150,
    range: 1150,
    pellets: 3,
    spread: 0.22,
    magSize: 12,
    reloadTime: 1.4,
    splashRadius: 0,
    melee: false,
    color: 0xffd43b,
    accentColor: 0x74c0fc,
    description: 'Залп із 3 крижаних золотих дисків, що повертаються бумерангом',
  },
  golden_katana: {
    name: 'Золота Катана Іскри',
    kind: 'basic',
    basicKind: 'golden_katana',
    rarity: 'golden',
    damage: 78,
    fireRate: 3.0,
    bulletSpeed: 0,
    range: 94,
    pellets: 1,
    spread: 0,
    magSize: 0,
    reloadTime: 0,
    splashRadius: 0,
    melee: true,
    color: 0xffd700,
    accentColor: 0xffffff,
    description: 'Швидка золота катана: 78 шкоди, широка дуга, відбиває кулі',
  },
}

export const COMMON_WEAPONS: BasicWeaponKind[] = ['pistol', 'shotgun', 'rifle', 'smg', 'sword']
export const RARE_WEAPONS: BasicWeaponKind[] = ['sniper', 'rocket', 'cryo_carbine', 'flame_shotgun', 'acid_crossbow']
export const LEGENDARY_WEAPONS: BasicWeaponKind[] = ['tesla_gun', 'gravity_cannon', 'ricochet_disc', 'homing_pod', 'phantom_piercer']
export const GOLDEN_WEAPONS: BasicWeaponKind[] = ['golden_minigun', 'sunbreaker', 'zeus_bolt', 'royal_boomerang', 'golden_katana']

export function createBasicWeapon(basicKind: BasicWeaponKind, id: string): WeaponData {
  return {
    ...BASIC_WEAPONS[basicKind],
    id,
    frags: 0,
  }
}

interface BodySpec {
  label: string
  noun: string
  damage: number
  fireRate: number
  speed: number
  range: number
  magSize: number
  reloadTime: number
  splash: number
  pellets: number
  spread: number
  cost: number
}

const BODY_SPECS: Record<UniqueBody, BodySpec> = {
  pistol: {
    label: 'Пістолет',
    noun: 'Пістоль',
    damage: 22,
    fireRate: 3.8,
    speed: 1020,
    range: 800,
    magSize: 12,
    reloadTime: 1.2,
    splash: 0,
    pellets: 1,
    spread: 0.04,
    cost: 1.0,
  },
  carbine: {
    label: 'Карабін',
    noun: 'Карабін',
    damage: 19,
    fireRate: 6.2,
    speed: 1120,
    range: 920,
    magSize: 22,
    reloadTime: 1.5,
    splash: 0,
    pellets: 1,
    spread: 0.06,
    cost: 1.25,
  },
  cannon: {
    label: 'Гармата',
    noun: 'Гарматостріл',
    damage: 62,
    fireRate: 0.9,
    speed: 740,
    range: 900,
    magSize: 4,
    reloadTime: 2.0,
    splash: 110,
    pellets: 1,
    spread: 0.03,
    cost: 1.45,
  },
  bow: {
    label: 'Лук',
    noun: 'Лукомет',
    damage: 54,
    fireRate: 1.35,
    speed: 1320,
    range: 1180,
    magSize: 8,
    reloadTime: 1.4,
    splash: 0,
    pellets: 1,
    spread: 0.015,
    cost: 1.2,
  },
  disc: {
    label: 'Дискомет',
    noun: 'Дискомет',
    damage: 34,
    fireRate: 2.2,
    speed: 960,
    range: 960,
    magSize: 10,
    reloadTime: 1.5,
    splash: 0,
    pellets: 1,
    spread: 0.03,
    cost: 1.3,
  },
}

const CORE_SPECS: Record<
  WeaponCore,
  { adj: string; desc: string; color: number; accent: number; power: number }
> = {
  fire: { adj: 'Вогняний', desc: 'підпалює ціль', color: 0xf25c2a, accent: 0xffc15e, power: 1.15 },
  ice: { adj: 'Крижаний', desc: 'сповільнює ворога', color: 0x4cc9f0, accent: 0xd0f4ff, power: 1.1 },
  shock: {
    adj: 'Грозовий',
    desc: 'б’є ланцюгом струму і глушить техніку',
    color: 0xffe047,
    accent: 0xfff8b8,
    power: 1.3,
  },
  gravity: {
    adj: 'Гравітаційний',
    desc: 'притягує ворогів до точки влучання',
    color: 0x9b5de5,
    accent: 0xe0b3ff,
    power: 1.2,
  },
  poison: { adj: 'Отруйний', desc: 'отруює з часом', color: 0x52d65c, accent: 0xb8ff9e, power: 1.1 },
}

const MUTATION_SPECS: Record<
  WeaponMutation,
  { stem: string; desc: string; power: number }
> = {
  ricochet: { stem: 'Рикошет', desc: 'кулі рикошетять від стін', power: 1.15 },
  homing: { stem: 'Шукач', desc: 'самонаведення на ціль', power: 1.35 },
  split: { stem: 'Розкол', desc: 'куля ділиться в польоті', power: 1.3 },
  boomerang: { stem: 'Бумеранг', desc: 'снаряд повертається назад', power: 1.15 },
  pierce: { stem: 'Пробійник', desc: 'пробиває стіни', power: 1.35 },
}

const FLAW_SPECS: Record<
  WeaponFlaw,
  { desc: string; budgetCredit: number }
> = {
  recoil: { desc: 'сильна віддача', budgetCredit: 0.16 },
  overheat: { desc: 'перегрівається', budgetCredit: 0.22 },
  teleport_back: { desc: 'інколи телепортує назад', budgetCredit: 0.2 },
  loud: { desc: 'гучний постріл видно на мінімапі', budgetCredit: 0.14 },
}

const FOLK_SUFFIXES = [
  'Тітки Гальки',
  'Діда Степана',
  'Звалища №7',
  'Іржавого Барона',
  'Кузні Іскри',
  'Механіка Леся',
  'Болотного Вовка',
  'Старого Маяка',
] as const

const BODIES: UniqueBody[] = ['pistol', 'carbine', 'cannon', 'bow', 'disc']
const CORES: WeaponCore[] = ['fire', 'ice', 'shock', 'gravity', 'poison']
const MUTATIONS: WeaponMutation[] = ['ricochet', 'homing', 'split', 'boomerang', 'pierce']
const FLAWS: WeaponFlaw[] = ['recoil', 'overheat', 'teleport_back', 'loud']

export function buildUniqueWeapon(
  id: string,
  body: UniqueBody,
  core: WeaponCore,
  mutation: WeaponMutation,
  flaw: WeaponFlaw,
  rarity: WeaponRarity,
  suffixIndex: number,
): WeaponData {
  const b = BODY_SPECS[body]
  const c = CORE_SPECS[core]
  const m = MUTATION_SPECS[mutation]
  const f = FLAW_SPECS[flaw]

  const rarityBudget =
    rarity === 'golden' ? 1.52 : rarity === 'legendary' ? 1.34 : rarity === 'rare' ? 1.16 : 1.0
  const rawPower = c.power * m.power
  const budgetRatio = (rarityBudget + f.budgetCredit) / rawPower
  const dmgScale = Math.max(0.68, Math.min(1.55, Math.sqrt(budgetRatio) * 1.05))
  const rateScale = Math.max(0.72, Math.min(1.36, Math.sqrt(budgetRatio)))

  const suffix = FOLK_SUFFIXES[Math.abs(suffixIndex) % FOLK_SUFFIXES.length]!
  const name = `${c.adj} ${m.stem}-${b.noun} ${suffix}`
  const description = `${c.desc}; ${m.desc}. Недолік: ${f.desc}.`

  return {
    id,
    name,
    kind: 'unique',
    rarity,
    body,
    core,
    mutation,
    flaw,
    damage: Math.max(8, Math.round(b.damage * dmgScale)),
    fireRate: Math.round(b.fireRate * rateScale * 100) / 100,
    bulletSpeed: b.speed,
    range: b.range,
    pellets: b.pellets,
    spread: b.spread,
    magSize: b.magSize,
    reloadTime: b.reloadTime,
    splashRadius: b.splash,
    melee: false,
    color: rarity === 'golden' ? 0xffd700 : c.color,
    accentColor: c.accent,
    frags: 0,
    description,
  }
}

export function generateUniqueWeapon(
  seed: number,
  id: string,
  forcedRarity?: WeaponRarity,
): WeaponData {
  const rand = mulberry32(seed)
  const body = BODIES[Math.floor(rand() * BODIES.length)]!
  const core = CORES[Math.floor(rand() * CORES.length)]!
  const mutation = MUTATIONS[Math.floor(rand() * MUTATIONS.length)]!
  const flaw = FLAWS[Math.floor(rand() * FLAWS.length)]!
  const rarityRoll = rand()
  const rarity: WeaponRarity =
    forcedRarity ??
    (rarityRoll > 0.92 ? 'golden' : rarityRoll > 0.74 ? 'legendary' : rarityRoll > 0.4 ? 'rare' : 'common')
  const suffixIdx = Math.floor(rand() * FOLK_SUFFIXES.length)
  return buildUniqueWeapon(id, body, core, mutation, flaw, rarity, suffixIdx)
}

export function forgeWeapons(first: WeaponData, second: WeaponData, newId: string, seed: number): WeaponData {
  const rand = mulberry32(seed)
  const body: UniqueBody =
    first.body ?? second.body ?? BODIES[Math.floor(rand() * BODIES.length)]!
  const core: WeaponCore =
    first.core ?? second.core ?? CORES[Math.floor(rand() * CORES.length)]!
  const mutation: WeaponMutation =
    second.mutation ?? first.mutation ?? MUTATIONS[Math.floor(rand() * MUTATIONS.length)]!
  const flaw: WeaponFlaw =
    first.flaw ?? second.flaw ?? FLAWS[Math.floor(rand() * FLAWS.length)]!

  const rarityRank = (r: WeaponRarity): number =>
    r === 'golden' ? 3 : r === 'legendary' ? 2 : r === 'rare' ? 1 : 0
  const rank = Math.min(3, Math.max(rarityRank(first.rarity), rarityRank(second.rarity)) + 1)
  const rarity: WeaponRarity = rank >= 3 ? 'golden' : rank === 2 ? 'legendary' : 'rare'
  const forged = buildUniqueWeapon(newId, body, core, mutation, flaw, rarity, Math.floor(rand() * 100))
  forged.name = `Кований ${forged.name}`
  forged.damage = Math.round(forged.damage * 1.1)
  return forged
}

export function evolveWeapon(weapon: WeaponData): void {
  if (weapon.evolved || weapon.kind !== 'unique') return
  weapon.evolved = true
  weapon.damage = Math.round(weapon.damage * 1.18)
  weapon.fireRate = Math.round(weapon.fireRate * 1.12 * 100) / 100
  weapon.bulletSpeed = Math.round(weapon.bulletSpeed * 1.1)
  weapon.evolvedBonus = '+18% шкоди, +12% темпу (загартована)'
  if (weapon.firstVictim) {
    weapon.name = `${weapon.name} «Погибель ${weapon.firstVictim}»`
  }
  weapon.description = `${weapon.description} Пробуджено: ${weapon.evolvedBonus}.`
}
