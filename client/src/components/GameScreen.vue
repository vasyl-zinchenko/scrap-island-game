<script setup lang="ts">
import {
  DASH_COOLDOWN,
  FRAGS_TO_WIN,
  MAP_SIZE,
  MAX_HP,
  MAX_SHIELD,
  PALETTE,
  colorHex,
  generateWorld,
  type SnapshotMessage,
  type SnapshotVehicle,
  type TrapKind,
  type WeaponData,
  type WorldData,
} from '@scrap/shared'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { sound } from '../game/audio'
import { input } from '../game/input'
import { GameView } from '../game/view'
import { net } from '../net/client'
import { useSessionStore } from '../stores/session'

const TRAP_LABELS: Record<TrapKind, string> = {
  mine: 'Міна',
  bear: 'Капкан',
  bounce: 'Батут',
  decoy: 'Фальш-ящик',
  magnet: 'Магніт',
}

const RARITY_LABELS: Record<string, string> = {
  common: 'Звичайна',
  rare: 'Рідкісна',
  legendary: 'Легендарна',
  golden: 'Золота',
}

const WEATHER_NAMES: Record<string, string> = {
  meteor: 'Метеоритний дощ',
  fog: 'Густий туман',
  magnetic_storm: 'Магнітна буря',
  low_gravity: 'Низька гравітація',
  golden_drop: 'Золотий дроп',
}

interface KillFeedItem {
  id: number
  text: string
  bounty: boolean
}

const session = useSessionStore()
const host = ref<HTMLElement | null>(null)
const minimapCanvas = ref<HTMLCanvasElement | null>(null)
const muted = ref(false)
const helpOpen = ref(false)
const scoreboardOpen = ref(false)
const killFeed = ref<KillFeedItem[]>([])
const noticeText = ref('')
const weatherBanner = ref('')

// Легкий HUD-стан (оновлюється зі снапшоту без зберігання ігрових об'єктів у Vue)
const hp = ref(MAX_HP)
const shield = ref(0)
const frags = ref(0)
const alive = ref(true)
const ghost = ref(false)
const ghostUsed = ref(false)
const respawnTimer = ref(0)
const dashCd = ref(0)
const matchTimeLeft = ref(600)
const activeSlot = ref(0)
const weapons = ref<(WeaponData | null)[]>([null, null, null])
const ammo = ref<number[]>([0, 0, 0])
const reloading = ref(0)
const overheat = ref(0)
const overheated = ref(false)
const traps = ref<TrapKind[]>([])
const nearPrompt = ref('')
const mysteryLabel = ref('')
const mysteryTimer = ref(0)
const mysteryGood = ref(false)
const vehicle = ref<SnapshotVehicle | null>(null)
const boardRows = ref<{ id: string; nick: string; color: number; frags: number; deaths: number; isBot: boolean }[]>([])

let view: GameView | null = null
let world: WorldData | null = null
let unsubSnap = () => {}
let unsubEvent = () => {}
let unsubBoard = () => {}
let stopSeed = () => {}
let stopConn = () => {}
let noticeTimer = 0
let killId = 1
let gone = false

const activeWeapon = computed(() => weapons.value[activeSlot.value] ?? null)
const timerLabel = computed(() => {
  const sec = Math.max(0, matchTimeLeft.value)
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
})

function toggleMute(): void {
  muted.value = !muted.value
  sound.muted = muted.value
}

function selectSlot(i: number): void {
  input.selectSlot(i)
}

function showNotice(text: string): void {
  noticeText.value = text
  window.clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => {
    noticeText.value = ''
  }, 3500)
}

function drawMinimap(snap: SnapshotMessage): void {
  const canvas = minimapCanvas.value
  if (!canvas || !world) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const size = canvas.width
  const s = size / MAP_SIZE

  ctx.fillStyle = '#1b1713'
  ctx.fillRect(0, 0, size, size)

  // Біоми
  ctx.fillStyle = 'rgba(182, 139, 76, 0.45)'
  for (const z of world.desertZones) {
    ctx.beginPath()
    ctx.arc(z.x * s, z.y * s, z.r * s, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = 'rgba(46, 92, 52, 0.55)'
  for (const z of world.forestZones) {
    ctx.beginPath()
    ctx.arc(z.x * s, z.y * s, z.r * s, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = 'rgba(38, 60, 39, 0.7)'
  for (const z of world.swampZones) {
    ctx.beginPath()
    ctx.arc(z.x * s, z.y * s, z.r * s, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = 'rgba(27, 94, 122, 0.9)'
  ctx.beginPath()
  ctx.ellipse(world.lake.x * s, world.lake.y * s, world.lake.rx * s, world.lake.ry * s, 0, 0, Math.PI * 2)
  ctx.fill()

  // Гора + Кузня
  ctx.fillStyle = 'rgba(110, 100, 92, 0.75)'
  ctx.beginPath()
  ctx.arc(world.mountain.x * s, world.mountain.y * s, world.mountain.r * s, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#ff8c42'
  ctx.fillRect(world.forge.x * s - 4, world.forge.y * s - 4, 8, 8)

  // Підписи зон на мінімапі
  ctx.font = 'bold 9px Segoe UI, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillStyle = 'rgba(255, 248, 235, 0.72)'
  ctx.fillText('Місто', 1350 * s, 1280 * s)
  ctx.fillText('Ліс', 4550 * s, 1450 * s)
  ctx.fillText('Пустеля', 1180 * s, 4150 * s)
  ctx.fillText('Болото', 4820 * s, 4350 * s)
  ctx.fillText('Озеро', 3000 * s, 4880 * s)
  ctx.fillStyle = '#ffb703'
  ctx.fillText('Кузня', world.forge.x * s, world.forge.y * s - 8)

  // Маркери (портали, техніка, лідер, коваль, гучний постріл, золотий дроп)
  for (const m of snap.markers) {
    ctx.fillStyle = colorHex(m.color)
    ctx.beginPath()
    const r = m.kind === 'bounty' || m.kind === 'forge' || m.kind === 'golden' ? 4.5 : m.kind === 'loud' ? 3.5 : 2.5
    ctx.arc(m.x * s, m.y * s, r, 0, Math.PI * 2)
    ctx.fill()
  }

  // Гравці в зоні видимості
  for (const p of snap.players) {
    if (!p.alive) continue
    ctx.fillStyle = colorHex(PALETTE[p.color] ?? 0xffffff)
    ctx.beginPath()
    ctx.arc(p.x * s, p.y * s, 3, 0, Math.PI * 2)
    ctx.fill()
  }

  // Свій гравець
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(snap.self.x * s, snap.self.y * s, 4, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#ffd166'
  ctx.lineWidth = 1.5
  ctx.stroke()
}

function applyHud(snap: SnapshotMessage): void {
  hp.value = snap.self.hp
  shield.value = snap.self.shield
  frags.value = snap.self.frags
  alive.value = snap.self.alive
  ghost.value = snap.self.ghost
  ghostUsed.value = snap.self.ghostUsed
  respawnTimer.value = snap.selfExtra.respawnTimer
  dashCd.value = snap.selfExtra.dashCd
  matchTimeLeft.value = snap.matchTimeLeft
  activeSlot.value = snap.selfExtra.slot
  weapons.value = snap.selfExtra.weapons
  ammo.value = snap.selfExtra.ammo
  reloading.value = snap.selfExtra.reloading
  overheat.value = snap.selfExtra.overheat
  overheated.value = snap.selfExtra.overheated
  traps.value = snap.selfExtra.traps
  nearPrompt.value = snap.selfExtra.nearPrompt
  mysteryLabel.value = snap.selfExtra.mysteryLabel
  mysteryTimer.value = snap.selfExtra.mysteryTimer
  mysteryGood.value = snap.selfExtra.mysteryGood

  vehicle.value = snap.self.vehicleId
    ? snap.vehicles.find((v) => v.id === snap.self.vehicleId) ?? null
    : null

  if (snap.weather !== 'none') {
    weatherBanner.value = `${WEATHER_NAMES[snap.weather] ?? snap.weather} · ${snap.weatherTimer} с`
  } else if (snap.weatherWarning !== 'none') {
    weatherBanner.value = `Увага (${snap.weatherTimer} с): ${WEATHER_NAMES[snap.weatherWarning] ?? snap.weatherWarning}`
  } else {
    weatherBanner.value = ''
  }

  // Таблиця результатів (оновлюємо коли відкрита)
  if (scoreboardOpen.value) {
    const map = new Map<string, { id: string; nick: string; color: number; frags: number; deaths: number; isBot: boolean }>()
    for (const rp of session.players) {
      map.set(rp.id, { id: rp.id, nick: rp.nick, color: rp.color, frags: rp.frags, deaths: rp.deaths, isBot: rp.isBot })
    }
    map.set(snap.self.id, {
      id: snap.self.id,
      nick: snap.self.nick,
      color: snap.self.color,
      frags: snap.self.frags,
      deaths: snap.self.deaths,
      isBot: snap.self.isBot,
    })
    for (const p of snap.players) {
      map.set(p.id, { id: p.id, nick: p.nick, color: p.color, frags: p.frags, deaths: p.deaths, isBot: p.isBot })
    }
    boardRows.value = [...map.values()].sort((a, b) => b.frags - a.frags || a.deaths - b.deaths)
  }

  drawMinimap(snap)
}

onMounted(async () => {
  const el = host.value
  if (!el) return
  const next = new GameView()
  view = next

  unsubSnap = net.on('snapshot', (snapshot) => {
    next.apply(snapshot)
    applyHud(snapshot)
  })
  unsubEvent = net.on('event', (ev) => {
    next.handleEvent(ev)
    if (ev.name === 'kill') {
      const item: KillFeedItem = {
        id: killId++,
        text: `${ev.killerNick} [${ev.weapon}] → ${ev.victimNick}${ev.bounty ? ' (+2 НАГОРОДА!)' : ''}`,
        bounty: ev.bounty,
      }
      killFeed.value = [item, ...killFeed.value].slice(0, 5)
    } else if (ev.name === 'weather') {
      showNotice(ev.text)
    } else if (ev.name === 'notice') {
      showNotice(ev.text)
    } else if (ev.name === 'ghost_spook') {
      showNotice(`Привид ${ev.byNick} налякав вас!`)
    }
  })
  unsubBoard = input.onScoreboard((open) => {
    scoreboardOpen.value = open
  })

  stopSeed = watch(
    () => session.seed,
    (seed) => {
      if (seed) {
        world = generateWorld(seed)
        next.setSeed(seed)
      }
    },
    { immediate: true },
  )

  input.enabled = session.connection === 'online' && session.phase === 'playing'
  stopConn = watch(
    () => [session.connection, session.phase],
    ([connection, phase]) => {
      input.enabled = connection === 'online' && phase === 'playing'
    },
  )

  await next.mount(el)
  if (gone) return
  input.attach(next.canvas)
  if (net.lastSnapshot) {
    next.apply(net.lastSnapshot)
    applyHud(net.lastSnapshot)
  }
})

onBeforeUnmount(() => {
  gone = true
  window.clearTimeout(noticeTimer)
  unsubSnap()
  unsubEvent()
  unsubBoard()
  stopSeed()
  stopConn()
  input.enabled = false
  input.detach()
  view?.destroy()
  view = null
})
</script>

<template>
  <div class="game-root">
    <div ref="host" class="game-host"></div>

    <!-- Верхній бар -->
    <header class="hud">
      <div class="hud-brand">Острів брухту</div>
      <div>Кімната <strong>{{ session.roomCode }}</strong></div>
      <div>Фраги <strong>{{ frags }} / {{ FRAGS_TO_WIN }}</strong></div>
      <div>Час <strong>{{ timerLabel }}</strong></div>
      <div>Пінг <strong>{{ session.pingLabel }}</strong></div>
      <div class="hud-spacer"></div>
      <button class="btn ghost" type="button" @click="helpOpen = !helpOpen">{{ helpOpen ? 'Сховати довідку' : '? Довідка' }}</button>
      <button class="btn ghost" type="button" @click="toggleMute">{{ muted ? 'Звук: вимк' : 'Звук: увімк' }}</button>
      <button class="btn ghost" type="button" @click="session.leave()">Вийти</button>
    </header>

    <!-- Швидка довідка що де знаходиться -->
    <aside v-if="helpOpen" class="help-card">
      <strong>Що де на острові:</strong>
      <ul>
        <li><b>Ящики (жовтий центр)</b> — розстріляй, щоб випала зброя, аптечка або пастка</li>
        <li><b>? Сюрприз (фіолетовий ящик)</b> — підійди, щоб отримати випадковий баф (турбо, берсерк, вампіризм, легендарку) або прокляття (п'яний, туман, дзеркальне керування, слизькі черевики, заклинило зброю, бомба)</li>
        <li><b>Червоні бочки</b> — вибухають від пострілу</li>
        <li><b>Кузня (центр, гора)</b> — підійди з 2 зброями і натисни <b>E</b> (5 с), щоб сплавити</li>
        <li><b>Портали (блакитний/фіолетовий)</b> — телепортують тебе й кулі</li>
        <li><b>Техніка (Машина, Літачок, Робот)</b> — натисни <b>E</b> поруч, щоб сісти/вийти</li>
        <li><b>Керування:</b> WASD · ЛКМ вогонь · ПКМ/Пробіл бомба/удар · Shift ривок · Q пастка · R перезарядка · 1–3 зброя · Tab рахунок</li>
      </ul>
    </aside>

    <!-- Погода / Повідомлення / Активний ефект Сюрпризу -->
    <div v-if="weatherBanner" class="weather-pill">{{ weatherBanner }}</div>
    <div v-if="mysteryTimer > 0 && mysteryLabel" class="mystery-pill" :class="mysteryGood ? 'good' : 'bad'">
      {{ mysteryLabel }} · {{ mysteryTimer.toFixed(1) }} с
    </div>
    <div v-if="noticeText" class="notice-pill">{{ noticeText }}</div>

    <!-- Стрічка вбивств -->
    <ul class="killfeed">
      <li v-for="item in killFeed" :key="item.id" :class="{ bounty: item.bounty }">{{ item.text }}</li>
    </ul>

    <!-- Контекстна підказка (E) -->
    <div v-if="nearPrompt" class="prompt-pill">{{ nearPrompt }}</div>

    <!-- Статус смерті / Привид помсти -->
    <div v-if="!alive && session.phase === 'playing'" class="death-banner">
      <strong v-if="ghost">ПРИВИД ПОМСТИ</strong>
      <strong v-else>ВІДРОДЖЕННЯ</strong>
      <span>Через {{ respawnTimer.toFixed(1) }} с</span>
      <small v-if="ghost && !ghostUsed">Підлетіть до бочки або вбивці й натисніть ЛКМ / E</small>
    </div>

    <!-- Нижня ліва панель: HP, Щит, Ривок, Техніка, Пастки -->
    <section class="hud-vitals">
      <div class="bar-row">
        <span>HP {{ hp }}</span>
        <div class="bar"><div class="fill hp" :style="{ width: `${(hp / MAX_HP) * 100}%` }"></div></div>
      </div>
      <div class="bar-row">
        <span>Щит {{ shield }}</span>
        <div class="bar"><div class="fill shield" :style="{ width: `${(shield / MAX_SHIELD) * 100}%` }"></div></div>
      </div>
      <div class="bar-row">
        <span>Ривок {{ dashCd > 0 ? `${dashCd.toFixed(1)}с` : 'Готово' }}</span>
        <div class="bar">
          <div class="fill dash" :style="{ width: `${Math.max(0, 1 - dashCd / DASH_COOLDOWN) * 100}%` }"></div>
        </div>
      </div>
      <div v-if="overheat > 0" class="bar-row">
        <span>{{ overheated ? 'ПЕРЕГРІВ!' : `Нагрів ${overheat}%` }}</span>
        <div class="bar"><div class="fill heat" :style="{ width: `${overheat}%` }"></div></div>
      </div>
      <div v-if="vehicle" class="vehicle-box">
        <strong>{{ vehicle.kind === 'car' ? 'Машина' : vehicle.kind === 'plane' ? 'Літачок' : 'Робот' }}</strong>
        <div class="bar-row">
          <span>Броня {{ vehicle.armor }}/{{ vehicle.maxArmor }}</span>
          <div class="bar"><div class="fill armor" :style="{ width: `${(vehicle.armor / vehicle.maxArmor) * 100}%` }"></div></div>
        </div>
        <div v-if="vehicle.kind !== 'mech'" class="bar-row">
          <span>Паливо {{ vehicle.fuel }}/{{ vehicle.maxFuel }}</span>
          <div class="bar"><div class="fill fuel" :style="{ width: `${(vehicle.fuel / vehicle.maxFuel) * 100}%` }"></div></div>
        </div>
        <div v-if="vehicle.kind === 'plane'" class="small-line">Бомби (ПКМ): {{ vehicle.bombs }}</div>
        <div v-if="vehicle.kind === 'mech'" class="bar-row">
          <span>Нагрів {{ vehicle.heat }}%</span>
          <div class="bar"><div class="fill heat" :style="{ width: `${vehicle.heat}%` }"></div></div>
        </div>
      </div>
      <div class="traps-row">
        <span>Пастки (Q):</span>
        <span v-if="traps.length === 0" class="muted">немає</span>
        <span v-for="(tr, i) in traps" :key="i" class="trap-chip">{{ TRAP_LABELS[tr] }}</span>
      </div>
    </section>

    <!-- Нижня центральна панель: 3 слоти зброї + опис ефектів -->
    <section class="hud-weapons">
      <div v-if="activeWeapon" class="weapon-info">
        <strong :class="activeWeapon.rarity">{{ activeWeapon.name }}</strong>
        <span class="rarity-tag" :class="activeWeapon.rarity">{{ RARITY_LABELS[activeWeapon.rarity] }}</span>
        <span v-if="reloading > 0" class="reload-tag">Перезарядка {{ reloading.toFixed(1) }} с…</span>
        <span v-else-if="activeWeapon.magSize > 0" class="ammo-tag">
          Набої: {{ ammo[activeSlot] ?? 0 }} / {{ activeWeapon.magSize }}
        </span>
        <span v-else class="ammo-tag">∞</span>
        <p class="weapon-desc">{{ activeWeapon.description }}</p>
      </div>
      <div class="slots">
        <button
          v-for="(w, idx) in weapons"
          :key="idx"
          type="button"
          class="slot"
          :class="{ active: activeSlot === idx, empty: !w }"
          @click="selectSlot(idx)"
        >
          <span class="slot-num">{{ idx + 1 }}</span>
          <span class="slot-name">{{ w ? w.name : 'Порожньо' }}</span>
        </button>
      </div>
    </section>

    <!-- Мінімапа -->
    <div class="minimap-wrap">
      <canvas ref="minimapCanvas" width="196" height="196"></canvas>
      <div class="minimap-legend">
        <span><i style="background:#fff"></i>Ви</span>
        <span><i style="background:#ff8c42"></i>Кузня</span>
        <span><i style="background:#38d9ff"></i>Портал</span>
        <span><i style="background:#8ecae6"></i>Техніка</span>
        <span><i style="background:#ffd700"></i>Лідер</span>
      </div>
    </div>

    <!-- Таблиця результатів (Tab) -->
    <div v-if="scoreboardOpen && session.phase === 'playing'" class="modal-backdrop">
      <div class="modal-card">
        <h2>Таблиця результатів</h2>
        <table class="score-table">
          <thead>
            <tr>
              <th>Гравець</th>
              <th>Фраги</th>
              <th>Смерті</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in boardRows" :key="row.id" :class="{ me: row.id === session.youId }">
              <td>
                <span class="dot" :style="{ background: colorHex(PALETTE[row.color] ?? 0xffffff) }"></span>
                {{ row.nick }}
                <small v-if="row.isBot">(бот)</small>
              </td>
              <td><strong>{{ row.frags }}</strong></td>
              <td>{{ row.deaths }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Фінальний екран зі смішними номінаціями та кнопкою Реванш -->
    <div v-if="session.phase === 'ended' && session.summary" class="modal-backdrop interactive">
      <div class="modal-card summary">
        <p class="eyebrow">Матч завершено · {{ session.summary.reason === 'frags' ? '20 фрагів' : 'Час вийшов' }}</p>
        <h2>Переможець: {{ session.summary.winnerNick }}</h2>
        <table class="score-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Гравець</th>
              <th>Фраги</th>
              <th>Смерті</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, i) in session.summary.standings" :key="row.id" :class="{ me: row.id === session.youId }">
              <td>{{ i + 1 }}</td>
              <td>
                <span class="dot" :style="{ background: colorHex(PALETTE[row.color] ?? 0xffffff) }"></span>
                {{ row.nick }}
                <small v-if="row.isBot">(бот)</small>
              </td>
              <td><strong>{{ row.frags }}</strong></td>
              <td>{{ row.deaths }}</td>
            </tr>
          </tbody>
        </table>
        <div v-if="session.summary.nominations.length" class="nominations">
          <h3>Номінації</h3>
          <div class="nom-grid">
            <div v-for="nom in session.summary.nominations" :key="nom.title" class="nom-card">
              <div class="nom-title">{{ nom.title }}</div>
              <strong>{{ nom.winner }}</strong>
              <small>{{ nom.detail }}</small>
            </div>
          </div>
        </div>
        <div class="row">
          <button v-if="session.isHost" class="btn" type="button" @click="session.rematch()">Реванш</button>
          <span v-else class="hint">Очікуємо рішення хоста про реванш…</span>
          <button class="btn secondary" type="button" @click="session.leave()">Вийти в меню</button>
        </div>
      </div>
    </div>

    <p v-if="session.connection !== 'online'" class="banner">Відновлюємо зв'язок…</p>
  </div>
</template>
