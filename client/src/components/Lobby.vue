<script setup lang="ts">
import { COLOR_NAMES, MAX_PLAYERS, PALETTE, colorHex } from '@scrap/shared'
import { ref } from 'vue'
import { useSessionStore } from '../stores/session'

const emit = defineEmits<{ (e: 'open-duel'): void }>()
const session = useSessionStore()
const copied = ref(false)

async function copyLink(): Promise<void> {
  if (!session.inviteLink) return
  try {
    await navigator.clipboard.writeText(session.inviteLink)
    copied.value = true
    window.setTimeout(() => {
      copied.value = false
    }, 1500)
  } catch {
    copied.value = false
  }
}
</script>

<template>
  <main class="shell">
    <section v-if="session.phase === 'lobby'" class="panel">
      <p class="eyebrow">Кімната · {{ session.players.length }}/{{ MAX_PLAYERS }}</p>
      <h1>Острів брухту</h1>
      <p class="code">{{ session.roomCode }}</p>
      <p class="hint">Надішли посилання другові, відкрий другу вкладку або додай ботів для бою.</p>
      <div class="invite">
        <input :value="session.inviteLink" type="text" readonly aria-label="Посилання-запрошення" />
        <button class="btn secondary" type="button" @click="copyLink">
          {{ copied ? 'Скопійовано' : 'Копіювати' }}
        </button>
      </div>
      <ul class="players">
        <li v-for="player in session.players" :key="player.id">
          <span class="dot" :style="{ background: colorHex(PALETTE[player.color] ?? PALETTE[0]) }"></span>
          <strong>{{ player.nick }}</strong>
          <span v-if="player.id === session.youId" class="tag">ви</span>
          <span v-if="player.host" class="tag">хост</span>
          <span v-if="player.isBot" class="tag bot">бот</span>
          <span v-if="!player.connected && !player.isBot" class="tag muted">очікуємо</span>
          <span class="tag muted">фраги {{ player.frags }}</span>
        </li>
      </ul>
      <p v-if="session.connection !== 'online'" class="status">Відновлюємо зв'язок…</p>
      <div class="row">
        <button
          class="btn"
          type="button"
          :disabled="!session.isHost || session.connection !== 'online'"
          @click="session.start()"
        >
          Старт
        </button>
        <button
          v-if="session.isHost"
          class="btn secondary"
          type="button"
          :disabled="session.players.length >= MAX_PLAYERS || session.connection !== 'online'"
          @click="session.addBot()"
        >
          Додати бота
        </button>
        <button class="btn secondary" type="button" @click="session.leave()">Вийти</button>
      </div>
      <p class="hint">
        WASD — рух · Миша — приціл і вогонь · Shift — ривок · E — підібрати / техніка / кузня · Q — пастка · 1–3 — зброя · R — перезарядка · Tab — рахунок
      </p>
    </section>

    <section v-else class="panel">
      <div class="game-tabs">
        <button class="game-tab active" type="button">Острів брухту (Шутер)</button>
        <button class="game-tab" type="button" @click="emit('open-duel')">🔥 Дуель Сірників (2D Файтинг)</button>
      </div>
      <p class="eyebrow">2–8 гравців · Перший до 20 фрагів</p>
      <h1>Острів брухту</h1>
      <p class="lead">
        2D-шутер на острові-звалищі: процедурна унікальна зброя, кузня на горі, машини, літачки, роботи, пастки, портали й привид помсти.
      </p>
      <label for="nick">Нік</label>
      <input id="nick" v-model="session.nick" type="text" maxlength="16" autocomplete="nickname" placeholder="Наприклад, Іскра" />
      <label>Колір</label>
      <div class="colors">
        <button
          v-for="(name, index) in COLOR_NAMES"
          :key="name"
          class="swatch"
          type="button"
          :style="{ background: colorHex(PALETTE[index] ?? PALETTE[0]) }"
          :aria-label="name"
          :aria-pressed="session.color === index"
          @click="session.color = index"
        ></button>
      </div>
      <p class="error">{{ session.error }}</p>
      <p v-if="session.phase === 'connecting'" class="status">Підключення…</p>
      <div class="row">
        <button class="btn" type="button" :disabled="session.phase === 'connecting'" @click="session.enter('create')">
          Створити кімнату
        </button>
      </div>
      <div class="row">
        <input
          v-model="session.codeInput"
          type="text"
          inputmode="numeric"
          maxlength="4"
          placeholder="Код"
          aria-label="Код кімнати"
        />
        <button class="btn secondary" type="button" :disabled="session.phase === 'connecting'" @click="session.enter('join')">
          Приєднатися
        </button>
      </div>
    </section>
  </main>
</template>
