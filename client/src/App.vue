<script setup lang="ts">
import { onMounted } from 'vue'
import GameScreen from './components/GameScreen.vue'
import Lobby from './components/Lobby.vue'
import { useSessionStore } from './stores/session'

const session = useSessionStore()
onMounted(() => session.init())
</script>

<template>
  <GameScreen v-if="session.phase === 'playing' || session.phase === 'ended'" />
  <Lobby v-else />
</template>
