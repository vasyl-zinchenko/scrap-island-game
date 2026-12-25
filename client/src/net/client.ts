import {
  PROTOCOL_VERSION,
  RECONNECT_MS,
  TICK_RATE,
  parseServerMessage,
  type EventMessage,
  type JoinMessage,
  type RoomStateMessage,
  type SnapshotMessage,
} from '@scrap/shared'
import { input } from '../game/input'

export type ConnectionStatus = 'offline' | 'connecting' | 'online'

export interface ConnectOptions {
  nick: string
  color: number
  code?: string
  token?: string
}

type Events = {
  room: (message: RoomStateMessage) => void
  snapshot: (message: SnapshotMessage) => void
  event: (message: EventMessage) => void
  ping: (rtt: number) => void
  status: (status: ConnectionStatus) => void
  gaveup: () => void
}

function socketUrl(): string {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
  return `${proto}//${location.host}/ws`
}

class NetClient {
  lastSnapshot: SnapshotMessage | null = null
  private ws: WebSocket | null = null
  private lastOpts: ConnectOptions | null = null
  private joined = false
  private rejected = false
  private reconnectUntil = 0
  private reconnectTimer = 0
  private pingId = 0
  private readonly listeners: { [K in keyof Events]: Set<Events[K]> } = {
    room: new Set(),
    snapshot: new Set(),
    event: new Set(),
    ping: new Set(),
    status: new Set(),
    gaveup: new Set(),
  }

  constructor() {
    window.setInterval(() => this.flushInput(), 1000 / TICK_RATE)
    window.setInterval(() => this.flushPing(), 1000)
  }

  on<K extends keyof Events>(name: K, fn: Events[K]): () => void {
    this.listeners[name].add(fn)
    return () => {
      this.listeners[name].delete(fn)
    }
  }

  connect(options: ConnectOptions): void {
    this.rejected = false
    this.reconnectUntil = 0
    this.clearReconnect()
    this.lastOpts = { ...options }
    const previous = this.ws
    this.ws = null
    this.joined = false
    previous?.close()
    this.open()
  }

  leave(): void {
    this.rejected = true
    this.lastOpts = null
    this.clearReconnect()
    const socket = this.ws
    this.ws = null
    this.joined = false
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ t: 'leave' }))
    }
    socket?.close()
    this.emit('status', 'offline')
  }

  send(message: { t: 'start' | 'add_bot' | 'rematch' }): void {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(message))
  }

  private open(): void {
    const options = this.lastOpts
    if (!options || this.rejected) return
    this.emit('status', 'connecting')
    const socket = new WebSocket(socketUrl())
    this.ws = socket
    socket.onopen = () => {
      if (this.ws !== socket) return
      const join: JoinMessage = {
        t: 'join',
        v: PROTOCOL_VERSION,
        nick: options.nick,
        color: options.color,
      }
      if (options.code) join.code = options.code
      if (options.token) join.token = options.token
      socket.send(JSON.stringify(join))
    }
    socket.onmessage = (event) => {
      if (this.ws !== socket) return
      this.onPayload(String(event.data))
    }
    socket.onerror = () => {
      if (this.ws === socket) socket.close()
    }
    socket.onclose = () => {
      if (this.ws !== socket) return
      this.ws = null
      this.handleDrop()
    }
  }

  private onPayload(raw: string): void {
    let json: unknown
    try {
      json = JSON.parse(raw)
    } catch {
      return
    }
    const message = parseServerMessage(json)
    if (!message) return
    if (message.t === 'ping') {
      if (message.serverTime == null) return
      const rtt = Date.now() - message.clientTime
      if (rtt >= 0 && rtt < 10_000) this.emit('ping', Math.round(rtt))
      return
    }
    if (message.t === 'room_state') {
      if (this.lastOpts) {
        this.lastOpts = { ...this.lastOpts, token: message.token, code: message.code }
      }
      this.joined = true
      this.rejected = false
      this.reconnectUntil = 0
      this.emit('status', 'online')
      this.emit('room', message)
      return
    }
    if (message.t === 'snapshot') {
      this.lastSnapshot = message
      this.emit('snapshot', message)
      return
    }
    if (message.t === 'event' && message.name === 'reject') {
      this.rejected = true
      this.lastOpts = null
    }
    this.emit('event', message)
  }

  private handleDrop(): void {
    this.joined = false
    if (this.rejected || !this.lastOpts) {
      this.emit('status', 'offline')
      return
    }
    if (!this.lastOpts.token) {
      this.emit('status', 'offline')
      this.emit('gaveup')
      return
    }
    if (this.reconnectUntil === 0) this.reconnectUntil = Date.now() + RECONNECT_MS
    if (Date.now() > this.reconnectUntil) {
      this.emit('status', 'offline')
      this.emit('gaveup')
      return
    }
    this.emit('status', 'connecting')
    this.reconnectTimer = window.setTimeout(() => this.open(), 500)
  }

  private flushInput(): void {
    if (!this.joined || !input.enabled || this.ws?.readyState !== WebSocket.OPEN) return
    this.ws.send(JSON.stringify(input.sample()))
  }

  private flushPing(): void {
    if (!this.joined || this.ws?.readyState !== WebSocket.OPEN) return
    this.pingId = (this.pingId + 1) % 1_000_000_000
    this.ws.send(JSON.stringify({ t: 'ping', id: this.pingId, clientTime: Date.now() }))
  }

  private clearReconnect(): void {
    if (!this.reconnectTimer) return
    window.clearTimeout(this.reconnectTimer)
    this.reconnectTimer = 0
  }

  private emit<K extends keyof Events>(name: K, ...args: Parameters<Events[K]>): void {
    for (const listener of this.listeners[name]) {
      ;(listener as (...passed: Parameters<Events[K]>) => void)(...args)
    }
  }
}

export const net = new NetClient()
