<script setup lang="ts">
import { onMounted, ref } from 'vue'
import GameScreen from './components/GameScreen.vue'
import Lobby from './components/Lobby.vue'
import MatchDuelScreen from './components/MatchDuelScreen.vue'
import { useSessionStore } from './stores/session'

const session = useSessionStore()
const activeGame = ref<'scrap' | 'duel'>('scrap')

onMounted(() => session.init())
</script>

<template>
  <MatchDuelScreen v-if="activeGame === 'duel'" @back="activeGame = 'scrap'" />
  <GameScreen v-else-if="session.phase === 'playing' || session.phase === 'ended'" />
  <Lobby v-else @open-duel="activeGame = 'duel'" />
</template>
