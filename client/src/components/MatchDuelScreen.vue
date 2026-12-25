<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { MatchDuelEngine, type DuelHudSnapshot, type DuelMode } from '../matchDuel/engine'

const emit = defineEmits<{ (e: 'back'): void }>()

const canvasRef = ref<HTMLCanvasElement | null>(null)
const mode = ref<DuelMode>('bot')
const hud = ref<DuelHudSnapshot>({
  p1Hp: 100,
  p1Pending: 0,
  p1Super: 25,
  p1BurningCount: 0,
  p1Wins: 0,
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
})

let engine: MatchDuelEngine | null = null

function switchMode(next: DuelMode): void {
  mode.value = next
  engine?.setMode(next)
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

    <!-- Верхній HUD файтингу (як на концепті: портрети, зелена+червона смужка тління, таймер 99) -->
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
            <strong>P1</strong>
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
              {{ hud.p1Super >= 100 ? '⚡ СУПЕР [Q]' : `СУПЕР ${hud.p1Super}%` }}
            </span>
          </div>
        </div>
      </div>

      <div class="duel-center">
        <div class="duel-timer">{{ hud.timer }}</div>
        <div class="duel-round">РАУНД {{ hud.round }}</div>
      </div>

      <div class="fighter-hud right">
        <div class="fighter-meta">
          <div class="fighter-top right">
            <span v-if="hud.p2BurningCount > 0" class="burn-badge">🔥 Тліє: {{ hud.p2BurningCount }}</span>
            <span class="pips">
              <i :class="{ won: hud.p2Wins >= 1 }"></i>
              <i :class="{ won: hud.p2Wins >= 2 }"></i>
            </span>
            <strong>{{ mode === 'bot' ? 'БОТ' : 'P2' }}</strong>
          </div>
          <div class="duel-bar mirrored">
            <div class="duel-bar-pending" :style="{ width: `${hud.p2Hp}%` }"></div>
            <div class="duel-bar-hp" :style="{ width: `${Math.max(0, hud.p2Hp - hud.p2Pending)}%` }"></div>
          </div>
          <div class="super-row right">
            <span class="super-label" :class="{ ready: hud.p2Super >= 100 }">
              {{ hud.p2Super >= 100 ? (mode === 'bot' ? '⚡ СУПЕР ГОТОВИЙ' : '⚡ СУПЕР [U]') : `СУПЕР ${hud.p2Super}%` }}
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

    <!-- Банер раунду / перемоги -->
    <div v-if="hud.banner" class="duel-banner">
      <h2>{{ hud.banner }}</h2>
      <div v-if="hud.matchOver" class="row">
        <button class="btn" type="button" @click="restart">Реванш</button>
        <button class="btn secondary" type="button" @click="emit('back')">До вибору ігор</button>
      </div>
    </div>

    <!-- Нижня панель керування та перемикання режиму -->
    <footer class="duel-footer">
      <div class="controls-legend">
        <span><kbd>A</kbd><kbd>D</kbd> Рух</span>
        <span><kbd>W</kbd> Стрибок (+удар у повітрі)</span>
        <span><kbd>Z</kbd>/<kbd>F</kbd> Рука</span>
        <span><kbd>C</kbd>/<kbd>G</kbd> Нога</span>
        <span><kbd>V</kbd>/<kbd>H</kbd> Кидок сірника</span>
        <span><kbd>Q</kbd>/<kbd>R</kbd> Супер</span>
        <span><kbd>X</kbd>/<kbd>Shift</kbd> Ухил</span>
        <span v-if="mode === 'local2p'" class="p2-keys">
          | P2: <kbd>←</kbd><kbd>→</kbd><kbd>↑</kbd> <kbd>K</kbd> Рука <kbd>L</kbd> Нога <kbd>J</kbd> Кидок <kbd>U</kbd> Супер <kbd>M</kbd> Ухил
        </span>
      </div>
      <div class="duel-actions">
        <button
          class="btn ghost"
          :class="{ active: mode === 'bot' }"
          type="button"
          @click="switchMode('bot')"
        >
          1P проти Бота
        </button>
        <button
          class="btn ghost"
          :class="{ active: mode === 'local2p' }"
          type="button"
          @click="switchMode('local2p')"
        >
          2P на 1 ПК
        </button>
        <button class="btn ghost" type="button" @click="restart">Заново</button>
        <button class="btn ghost" type="button" @click="emit('back')">← До ігор</button>
      </div>
    </footer>
  </div>
</template>
