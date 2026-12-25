import {
  PALETTE,
  colorHex,
  sanitizeNick,
  type MatchSummary,
  type RoomPlayerInfo,
} from '@scrap/shared'
import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { net, type ConnectionStatus, type ConnectOptions } from '../net/client'

const PROFILE_KEY = 'scrap-island-profile'
const AUTH_KEY = 'scrap-island-auth'

interface Profile {
  nick: string
  color: number
}

interface Auth {
  code: string
  token: string
}

function readJson<T>(storage: Storage, key: string): T | null {
  try {
    const raw = storage.getItem(key)
    if (!raw) return null
    return JSON.parse(raw) as T
  } catch {
    return null
  }
}

export const useSessionStore = defineStore('session', () => {
  const phase = ref<'menu' | 'connecting' | 'lobby' | 'playing' | 'ended'>('menu')
  const connection = ref<ConnectionStatus>('offline')
  const nick = ref('')
  const color = ref(0)
  const codeInput = ref('')
  const roomCode = ref('')
  const seed = ref(0)
  const youId = ref('')
  const token = ref('')
  const players = ref<RoomPlayerInfo[]>([])
  const error = ref('')
  const ping = ref(-1)
  const summary = ref<MatchSummary | null>(null)
  let started = false

  const isHost = computed(() => players.value.some((player) => player.id === youId.value && player.host))
  const onlineCount = computed(() => players.value.filter((player) => player.connected).length)
  const pingLabel = computed(() => (ping.value < 0 ? '—' : `${ping.value} мс`))
  const inviteLink = computed(() => (roomCode.value ? `${location.origin}/?room=${roomCode.value}` : ''))

  function saveProfile(): void {
    const profile: Profile = { nick: nick.value, color: color.value }
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
  }

  function saveAuth(auth: Auth): void {
    token.value = auth.token
    sessionStorage.setItem(AUTH_KEY, JSON.stringify(auth))
  }

  function clearAuth(): void {
    token.value = ''
    sessionStorage.removeItem(AUTH_KEY)
  }

  function connect(options: ConnectOptions): void {
    phase.value = 'connecting'
    error.value = ''
    ping.value = -1
    net.connect(options)
  }

  function enter(mode: 'create' | 'join'): void {
    const clean = sanitizeNick(nick.value)
    if (!clean) {
      error.value = 'Вкажіть нік до 16 символів.'
      return
    }
    if (!Number.isInteger(color.value) || color.value < 0 || color.value >= PALETTE.length) color.value = 0
    nick.value = clean
    saveProfile()
    clearAuth()
    if (mode === 'join' && !/^\d{4}$/.test(codeInput.value)) {
      error.value = 'Код кімнати — це 4 цифри.'
      phase.value = 'menu'
      return
    }
    connect(mode === 'create' ? { nick: clean, color: color.value } : { nick: clean, color: color.value, code: codeInput.value })
  }

  function start(): void {
    summary.value = null
    net.send({ t: 'start' })
  }

  function addBot(): void {
    net.send({ t: 'add_bot' })
  }

  function rematch(): void {
    summary.value = null
    net.send({ t: 'rematch' })
  }

  function leave(): void {
    net.leave()
    clearAuth()
    if (roomCode.value) codeInput.value = roomCode.value
    players.value = []
    summary.value = null
    phase.value = 'menu'
    connection.value = 'offline'
  }

  function init(): void {
    if (started) return
    started = true
    const profile = readJson<Profile>(localStorage, PROFILE_KEY)
    if (profile && sanitizeNick(profile.nick)) nick.value = sanitizeNick(profile.nick) ?? ''
    if (profile && Number.isInteger(profile.color) && profile.color >= 0 && profile.color < PALETTE.length) {
      color.value = profile.color
    }
    const query = new URLSearchParams(location.search).get('room')
    if (query && /^\d{4}$/.test(query)) codeInput.value = query

    net.on('status', (status) => {
      connection.value = status
      if (status === 'connecting' && phase.value === 'menu') phase.value = 'connecting'
    })
    net.on('ping', (rtt) => {
      ping.value = rtt
    })
    net.on('room', (message) => {
      roomCode.value = message.code
      seed.value = message.seed
      youId.value = message.you
      players.value = message.players
      saveAuth({ code: message.code, token: message.token })
      saveProfile()
      error.value = ''
      if (message.phase === 'playing') {
        summary.value = null
        phase.value = 'playing'
      } else if (message.phase === 'ended') {
        phase.value = 'ended'
      } else {
        phase.value = 'lobby'
      }
    })
    net.on('event', (message) => {
      if (message.name === 'reject') {
        error.value = message.text
        phase.value = 'menu'
        if (message.reason === 'session') clearAuth()
      } else if (message.name === 'match_end') {
        summary.value = message.summary
        phase.value = 'ended'
      }
    })
    net.on('gaveup', () => {
      if (!error.value) error.value = 'Не вдалося підключитися до сервера'
      phase.value = 'menu'
      connection.value = 'offline'
      clearAuth()
    })

    const auth = readJson<Auth>(sessionStorage, AUTH_KEY)
    if (auth && (!query || query === auth.code) && sanitizeNick(nick.value)) {
      connect({
        nick: sanitizeNick(nick.value) ?? 'Гравець',
        color: color.value,
        code: auth.code,
        token: auth.token,
      })
    }
  }

  return {
    phase,
    connection,
    nick,
    color,
    codeInput,
    roomCode,
    seed,
    youId,
    players,
    error,
    ping,
    summary,
    isHost,
    onlineCount,
    pingLabel,
    inviteLink,
    colorHex,
    enter,
    start,
    addBot,
    rematch,
    leave,
    init,
  }
})
