<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { MatchDuelEngine, type DuelHudSnapshot, type DuelMode } from '../matchDuel/engine'

const props = defineProps<{ initialCode?: string }>()
const emit = defineEmits<{ (e: 'back'): void }>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const mode = ref<DuelMode>(props.initialCode ? 'online' : 'bot')
const nickInput = ref('Сірник')
const codeInput = ref(props.initialCode ?? '')
const copied = ref(false)

const hud = ref<DuelHudSnapshot>({
  p1Name: 'P1',
  p1Hp: 100,
  p1Pending: 0,
  p1Super: 25,
  p1BurningCount: 0,
  p1Wins: 0,
  p2Name: 'БОТ',
  p2Hp: 100,
  p2Pending: 0,
  p2Super: 25,
  p2BurningCount: 0,
  p2Wins: 0,
  timer: 99,
  round: 1,
  banner: 'РАУНД 1 — БІЙ!',
  matchOver: false,
  winnerText: '',
  onlineStatus: 'idle',
  onlineCode: '',
  onlineRole: '',
  onlineError: '',
})

const inviteLink = computed(() =>
  hud.value.onlineCode ? `${location.origin}/?duel=${hud.value.onlineCode}` : '',
)

let engine: MatchDuelEngine | null = null

function switchMode(next: DuelMode): void {
  mode.value = next
  engine?.setMode(next)
}

function createOnline(): void {
  engine?.createOnline(nickInput.value)
}

function joinOnline(): void {
  engine?.joinOnline(codeInput.value, nickInput.value)
}

async function copyInvite(): Promise<void> {
  if (!inviteLink.value) return
  try {
    await navigator.clipboard.writeText(inviteLink.value)
    copied.value = true
    window.setTimeout(() => {
      copied.value = false
    }, 1500)
  } catch {
    copied.value = false
  }
}

function restart(): void {
  engine?.restartMatch()
}

onMounted(() => {
  const el = canvasRef.value
  if (!el) return
  engine = new MatchDuelEngine((snap) => {
    hud.value = snap
  })
  engine.mount(el, mode.value)
})

onBeforeUnmount(() => {
  engine?.destroy()
  engine = null
})
</script>

<template>
  <div class="duel-root">
    <canvas ref="canvasRef" class="duel-canvas" width="1280" height="720"></canvas>

    <!-- Верхній HUD файтингу -->
    <header class="duel-hud">
      <div class="fighter-hud left">
        <div class="portrait">
          <svg viewBox="0 0 40 40" width="38" height="38" aria-hidden="true">
            <line x1="14" y1="36" x2="22" y2="16" stroke="#ebd4a7" stroke-width="4" stroke-linecap="round" />
            <ellipse cx="23" cy="14" rx="4" ry="5.5" fill="#c92a2a" />
            <path d="M20 10 Q23 1 26 10 Q23 13 20 10Z" fill="#ff922b" />
          </svg>
        </div>
        <div class="fighter-meta">
          <div class="fighter-top">
            <strong>{{ hud.p1Name }}<small v-if="hud.onlineRole === 'p1'"> (ви)</small></strong>
            <span class="pips">
              <i :class="{ won: hud.p1Wins >= 1 }"></i>
              <i :class="{ won: hud.p1Wins >= 2 }"></i>
            </span>
            <span v-if="hud.p1BurningCount > 0" class="burn-badge">🔥 Тліє: {{ hud.p1BurningCount }}</span>
          </div>
          <div class="duel-bar">
            <div class="duel-bar-pending" :style="{ width: `${hud.p1Hp}%` }"></div>
            <div class="duel-bar-hp" :style="{ width: `${Math.max(0, hud.p1Hp - hud.p1Pending)}%` }"></div>
          </div>
          <div class="super-row">
            <div class="super-bar">
              <div class="super-fill" :class="{ ready: hud.p1Super >= 100 }" :style="{ width: `${hud.p1Super}%` }"></div>
            </div>
            <span class="super-label" :class="{ ready: hud.p1Super >= 100 }">
              {{ hud.p1Super >= 100 ? (mode === 'local2p' ? '⚡ СУПЕР [T]' : '⚡ СУПЕР [I]') : `СУПЕР ${hud.p1Super}%` }}
            </span>
          </div>
        </div>
      </div>

      <div class="duel-center">
        <div class="duel-timer">{{ hud.timer }}</div>
        <div class="duel-round">
          РАУНД {{ hud.round }}
          <span v-if="mode === 'online' && hud.onlineCode"> · #{{ hud.onlineCode }}</span>
        </div>
      </div>

      <div class="fighter-hud right">
        <div class="fighter-meta">
          <div class="fighter-top right">
            <span v-if="hud.p2BurningCount > 0" class="burn-badge">🔥 Тліє: {{ hud.p2BurningCount }}</span>
            <span class="pips">
              <i :class="{ won: hud.p2Wins >= 1 }"></i>
              <i :class="{ won: hud.p2Wins >= 2 }"></i>
            </span>
            <strong>{{ hud.p2Name }}<small v-if="hud.onlineRole === 'p2'"> (ви)</small></strong>
          </div>
          <div class="duel-bar mirrored">
            <div class="duel-bar-pending" :style="{ width: `${hud.p2Hp}%` }"></div>
            <div class="duel-bar-hp" :style="{ width: `${Math.max(0, hud.p2Hp - hud.p2Pending)}%` }"></div>
          </div>
          <div class="super-row right">
            <span class="super-label" :class="{ ready: hud.p2Super >= 100 }">
              {{ hud.p2Super >= 100 ? (mode === 'bot' ? '⚡ СУПЕР ГОТОВИЙ' : '⚡ СУПЕР [I]') : `СУПЕР ${hud.p2Super}%` }}
            </span>
            <div class="super-bar mirrored">
              <div class="super-fill" :class="{ ready: hud.p2Super >= 100 }" :style="{ width: `${hud.p2Super}%` }"></div>
            </div>
          </div>
        </div>
        <div class="portrait">
          <svg viewBox="0 0 40 40" width="38" height="38" aria-hidden="true">
            <line x1="26" y1="36" x2="18" y2="16" stroke="#ebd4a7" stroke-width="4" stroke-linecap="round" />
            <ellipse cx="17" cy="14" rx="4" ry="5.5" fill="#c92a2a" />
            <path d="M14 10 Q17 1 20 10 Q17 13 14 10Z" fill="#ff595e" />
          </svg>
        </div>
      </div>
    </header>

    <!-- Онлайн-лобі для дуелі по сокетах -->
    <div v-if="mode === 'online' && (hud.onlineStatus === 'idle' || hud.onlineStatus === 'connecting' || hud.onlineStatus === 'waiting')" class="modal-backdrop interactive">
      <div class="modal-card">
        <p class="eyebrow">🌐 Онлайн Дуель 1v1 (WebSocket)</p>
        <template v-if="hud.onlineStatus === 'waiting'">
          <h2>Код дуелі: {{ hud.onlineCode }}</h2>
          <p class="hint">Надішли посилання другу або відкрий у другій вкладці — бій почнеться автоматично!</p>
          <div class="invite">
            <input :value="inviteLink" type="text" readonly />
            <button class="btn secondary" type="button" @click="copyInvite">
              {{ copied ? 'Скопійовано' : 'Копіювати' }}
            </button>
          </div>
          <div class="row">
            <button class="btn secondary" type="button" @click="engine?.leaveOnline()">Скасувати</button>
          </div>
        </template>
        <template v-else>
          <h2>Дуель Сірників Онлайн</h2>
          <label for="duel-nick">Твій нік</label>
          <input id="duel-nick" v-model="nickInput" type="text" maxlength="14" placeholder="Сірник" />
          <p v-if="hud.onlineError" class="error">{{ hud.onlineError }}</p>
          <p v-if="hud.onlineStatus === 'connecting'" class="status">Підключення…</p>
          <div class="row">
            <button class="btn" type="button" :disabled="hud.onlineStatus === 'connecting'" @click="createOnline">
              Створити дуель
            </button>
          </div>
          <div class="row">
            <input v-model="codeInput" type="text" inputmode="numeric" maxlength="4" placeholder="Код (4 цифри)" />
            <button class="btn secondary" type="button" :disabled="hud.onlineStatus === 'connecting'" @click="joinOnline">
              Приєднатися
            </button>
          </div>
        </template>
      </div>
    </div>

    <!-- Банер раунду / перемоги -->
    <div v-if="hud.banner && (mode !== 'online' || hud.onlineStatus === 'playing' || hud.onlineStatus === 'ended')" class="duel-banner">
      <h2>{{ hud.banner }}</h2>
      <div v-if="hud.matchOver" class="row">
        <button class="btn" type="button" @click="restart">Реванш</button>
        <button class="btn secondary" type="button" @click="emit('back')">До вибору ігор</button>
      </div>
    </div>

    <!-- Нижня панель керування (ергономічна розкладка на 2 руки!) -->
    <footer class="duel-footer">
      <div class="controls-legend">
        <template v-if="mode === 'local2p'">
          <span><b>P1:</b> <kbd>A</kbd><kbd>D</kbd> Рух <kbd>W</kbd> Стрибок <kbd>S</kbd> Ухил <kbd>F</kbd> Рука <kbd>G</kbd> Нога <kbd>H</kbd> Кидок <kbd>T</kbd> Супер</span>
          <span class="p2-keys">| <b>P2:</b> <kbd>←</kbd><kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> Ухил <kbd>J</kbd> Рука <kbd>K</kbd> Нога <kbd>L</kbd> Кидок <kbd>I</kbd> Супер</span>
        </template>
        <template v-else>
          <span><b>Ліва:</b> <kbd>A</kbd><kbd>D</kbd> Рух · <kbd>W</kbd> Стрибок · <kbd>Space</kbd> Ухил</span>
          <span class="p2-keys">| <b>Права:</b> <kbd>J</kbd>/ЛКМ Рука · <kbd>K</kbd>/ПКМ Нога · <kbd>L</kbd> Кидок · <kbd>I</kbd> Супер · <i>(в повітрі — удар у стрибку)</i></span>
        </template>
      </div>
      <div class="duel-actions">
        <button class="btn ghost" :class="{ active: mode === 'bot' }" type="button" @click="switchMode('bot')">
          1P проти Бота
        </button>
        <button class="btn ghost" :class="{ active: mode === 'local2p' }" type="button" @click="switchMode('local2p')">
          2P на 1 ПК
        </button>
        <button class="btn ghost" :class="{ active: mode === 'online' }" type="button" @click="switchMode('online')">
          🌐 Онлайн 1v1
        </button>
        <button class="btn ghost" type="button" @click="restart">Заново</button>
        <button class="btn ghost" type="button" @click="emit('back')">← До ігор</button>
      </div>
    </footer>
  </div>
</template>
