import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  BAD_MESSAGE_LIMIT,
  IP_JOIN_LIMIT,
  IP_JOIN_WINDOW_MS,
  MAX_MESSAGE_BYTES,
  MESSAGE_BURST,
  MESSAGE_RATE,
  SNAPSHOT_MS,
  TICK_DT,
  TICK_RATE,
  parseClientMessage,
  type ClientMessage,
  type JoinMessage,
  type ServerMessage,
} from '@scrap/shared'
import { WebSocketServer, type WebSocket } from 'ws'
import { DuelManager } from './duelRoom'
import { RateLimiter, WindowCounter } from './rateLimit'
import { Room, createPlayer, createRoomCode, createSeed, type Player } from './room'

const here = path.dirname(fileURLToPath(import.meta.url))
const clientDist = path.resolve(here, '../../client/dist')

function isFile(file: string): boolean {
  return existsSync(file) && statSync(file).isFile()
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.map': 'application/json',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webp': 'image/webp',
}

interface SocketState {
  room: Room | null
  player: Player | null
  limiter: RateLimiter
  bad: number
}

export class GameServer {
  private readonly rooms = new Map<string, Room>()
  private readonly duels = new DuelManager()
  private readonly tokens = new Map<string, { code: string; id: string }>()
  private readonly joinsByIp = new Map<string, WindowCounter>()
  private readonly sockets = new Set<WebSocket>()
  private readonly http = createServer((req, res) => this.handleHttp(req, res))
  private readonly wss = new WebSocketServer({ server: this.http, path: '/ws' })
  private readonly timer: NodeJS.Timeout
  private readonly snapTimer: NodeJS.Timeout
  private acc = 0
  private last = process.hrtime.bigint()
  private closed = false

  constructor() {
    this.http.on('clientError', (_error, socket) => {
      socket.destroy()
    })
    this.wss.on('connection', (ws, req) => this.onConnection(ws, req))
    const stepMs = 1000 / TICK_RATE / 2
    this.timer = setInterval(() => this.loop(), stepMs)
    this.snapTimer = setInterval(() => this.broadcastSnapshots(), SNAPSHOT_MS)
  }

  listen(port: number, host = '0.0.0.0'): Promise<number> {
    return new Promise((resolve, reject) => {
      const onError = (error: NodeJS.ErrnoException) => {
        if (error.code === 'EADDRINUSE') reject(new Error(`Порт ${port} зайнятий`))
        else reject(error)
      }
      this.http.once('error', onError)
      this.http.listen(port, host, () => {
        this.http.off('error', onError)
        const address = this.http.address()
        if (address && typeof address === 'object') resolve(address.port)
        else reject(new Error('Сервер не повідомив порт'))
      })
    })
  }

  room(code: string): Room | undefined {
    return this.rooms.get(code)
  }

  async close(): Promise<void> {
    if (this.closed) return
    this.closed = true
    clearInterval(this.timer)
    clearInterval(this.snapTimer)
    for (const socket of this.sockets) socket.close()
    await new Promise<void>((resolve) => this.wss.close(() => resolve()))
    if (this.http.listening) {
      await new Promise<void>((resolve) => this.http.close(() => resolve()))
    }
  }

  private handleHttp(req: IncomingMessage, res: ServerResponse): void {
    const url = req.url ?? '/'
    if (url === '/health' || url.startsWith('/health?')) {
      const body = '{"ok":true}'
      res.writeHead(200, { 'content-type': 'application/json; charset=utf-8' })
      res.end(req.method === 'HEAD' ? undefined : body)
      return
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405).end('Метод не підтримано')
      return
    }
    if (!existsSync(clientDist)) {
      res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' })
      res.end('Клієнт ще не зібрано. Для розробки відкрий адресу Vite, зазвичай http://localhost:5173')
      return
    }
    this.serveStatic(url, req, res)
  }

  private serveStatic(url: string, req: IncomingMessage, res: ServerResponse): void {
    let pathname = '/'
    try {
      pathname = decodeURIComponent(url.split('?')[0] ?? '/')
    } catch {
      res.writeHead(400).end('Невірна адреса')
      return
    }
    const rel = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '')
    const file = path.normalize(path.join(clientDist, rel))
    const fromRoot = path.relative(clientDist, file)
    const safe = !fromRoot.startsWith('..') && !path.isAbsolute(fromRoot)
    let target = safe && isFile(file) ? file : ''
    if (!target && safe && !path.extname(rel)) {
      const index = path.join(clientDist, 'index.html')
      if (isFile(index)) target = index
    }
    if (!target) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
      res.end('Не знайдено')
      return
    }
    const ext = path.extname(target)
    const cache = ext === '.html' ? 'no-cache' : 'public, max-age=86400'
    res.writeHead(200, {
      'content-type': MIME[ext] ?? 'application/octet-stream',
      'cache-control': cache,
    })
    if (req.method === 'HEAD') {
      res.end()
      return
    }
    res.end(readFileSync(target))
  }

  private onConnection(ws: WebSocket, req: IncomingMessage): void {
    this.sockets.add(ws)
    const raw = ws as WebSocket & { _socket?: { setNoDelay?: (value: boolean) => void } }
    raw._socket?.setNoDelay?.(true)
    const ip = req.socket.remoteAddress ?? 'невідомо'
    const state: SocketState = { room: null, player: null, limiter: new RateLimiter(MESSAGE_RATE, MESSAGE_BURST), bad: 0 }

    ws.on('error', () => {
      ws.close()
    })

    ws.on('message', (data, isBinary) => {
      if (this.closed) return
      if (isBinary) {
        ws.close()
        return
      }
      const text = typeof data === 'string' ? data : data.toString()
      if (text.length > MAX_MESSAGE_BYTES) {
        ws.close()
        return
      }
      if (!state.limiter.take()) {
        state.bad += 1
        if (state.bad > 40) ws.close()
        return
      }
      let json: unknown
      try {
        json = JSON.parse(text)
      } catch {
        this.bad(ws, state)
        return
      }
      if (typeof json === 'object' && json !== null && this.duels.handle(ws, json as Record<string, unknown>)) {
        state.bad = Math.max(0, state.bad - 1)
        return
      }
      const parsed = parseClientMessage(json)
      if (!parsed.ok) {
        if (parsed.reason !== 'shape') {
          this.reject(ws, parsed.reason, parsed.error)
          return
        }
        this.bad(ws, state)
        return
      }
      state.bad = Math.max(0, state.bad - 1)
      this.onMessage(ws, state, parsed.msg, ip)
    })

    ws.on('close', () => {
      this.sockets.delete(ws)
      this.duels.leave(ws)
      const player = state.player
      const room = state.room
      if (!player || !room || player.ws !== ws) return
      room.markDisconnected(player, Date.now())
      this.emitRoom(room)
    })
  }

  private bad(ws: WebSocket, state: SocketState): void {
    state.bad += 1
    if (state.bad > BAD_MESSAGE_LIMIT) ws.close()
  }

  private onMessage(ws: WebSocket, state: SocketState, msg: ClientMessage, ip: string): void {
    if (state.player) state.player.lastHeard = Date.now()
    switch (msg.t) {
      case 'join':
        this.onJoin(ws, state, msg, ip)
        break
      case 'input':
        if (state.room && state.player) state.room.applyInput(state.player, msg)
        break
      case 'start':
        if (state.room && state.player && state.room.start(state.player)) {
          console.log(`[кімната ${state.room.code}] старт`)
          this.emitRoom(state.room)
        }
        break
      case 'add_bot':
        if (state.room && state.player && state.room.addBot(state.player)) {
          this.emitRoom(state.room)
        }
        break
      case 'rematch':
        if (state.room && state.player && state.room.rematch(state.player)) {
          console.log(`[кімната ${state.room.code}] реванш`)
          this.emitRoom(state.room)
        }
        break
      case 'ping':
        this.send(ws, { t: 'ping', id: msg.id, clientTime: msg.clientTime, serverTime: Date.now() })
        break
      case 'leave':
        this.onLeave(ws, state)
        break
      default:
        break
    }
  }

  private onJoin(ws: WebSocket, state: SocketState, msg: JoinMessage, ip: string): void {
    if (state.player) return
    const gate = this.joinsByIp.get(ip) ?? new WindowCounter(IP_JOIN_LIMIT, IP_JOIN_WINDOW_MS)
    this.joinsByIp.set(ip, gate)
    if (!gate.allow()) {
      this.reject(ws, 'rate', 'Забагато спроб. Зачекайте кілька секунд.')
      return
    }
    if (msg.token) {
      this.reconnect(ws, state, msg.token, msg.code, msg.nick, msg.color)
      return
    }
    if (msg.code) {
      const room = this.rooms.get(msg.code)
      if (!room) {
        this.reject(ws, 'code', 'Кімнату з таким кодом не знайдено.')
        return
      }
      if (room.full) {
        this.reject(ws, 'full', 'Кімната вже заповнена.')
        return
      }
      const player = createPlayer(msg.nick, msg.color, ws)
      room.add(player)
      this.attach(ws, state, room, player)
      console.log(`[кімната ${room.code}] зайшов ${player.nick}`)
      return
    }
    const code = createRoomCode(new Set(this.rooms.keys()))
    const player = createPlayer(msg.nick, msg.color, ws)
    const room = new Room(code, createSeed(), player)
    this.rooms.set(code, room)
    this.attach(ws, state, room, player)
    console.log(`[кімната ${code}] створив ${player.nick}`)
  }

  private reconnect(ws: WebSocket, state: SocketState, token: string, code: string | undefined, nick: string, color: number): void {
    const found = this.tokens.get(token)
    if (!found || (code && code !== found.code)) {
      this.reject(ws, 'session', 'Сесію відновлення не знайдено. Зайдіть знову.')
      return
    }
    const room = this.rooms.get(found.code)
    const player = room?.players.get(found.id)
    if (!room || !player) {
      this.tokens.delete(token)
      this.reject(ws, 'session', 'Сесію відновлення не знайдено. Зайдіть знову.')
      return
    }
    const previous = player.ws
    player.nick = nick
    player.color = color
    player.connected = true
    player.ws = ws
    player.seq = 0
    player.keys = 0
    player.lastHeard = Date.now()
    state.room = room
    state.player = player
    if (previous && previous !== ws) previous.close()
    this.emitRoom(room)
    console.log(`[кімната ${room.code}] повернувся ${player.nick}, фрагів: ${player.frags}`)
  }

  private attach(ws: WebSocket, state: SocketState, room: Room, player: Player): void {
    state.room = room
    state.player = player
    player.ws = ws
    player.connected = true
    player.lastHeard = Date.now()
    this.tokens.set(player.token, { code: room.code, id: player.id })
    this.emitRoom(room)
  }

  private onLeave(ws: WebSocket, state: SocketState): void {
    const room = state.room
    const player = state.player
    if (room && player) {
      room.remove(player)
      this.tokens.delete(player.token)
      state.room = null
      state.player = null
      player.ws = null
      console.log(`[кімната ${room.code}] вийшов ${player.nick}`)
      if (room.players.size === 0) this.rooms.delete(room.code)
      else this.emitRoom(room)
    }
    ws.close()
  }

  private reject(ws: WebSocket, reason: 'nick' | 'code' | 'full' | 'session' | 'version' | 'rate', text: string): void {
    this.send(ws, { t: 'event', name: 'reject', reason, text })
    ws.close()
  }

  private emitRoom(room: Room): void {
    for (const player of room.players.values()) {
      if (player.ws) this.send(player.ws, room.stateFor(player))
    }
  }

  private loop(): void {
    const nowNs = process.hrtime.bigint()
    let delta = Number(nowNs - this.last) / 1e6
    this.last = nowNs
    if (delta > 250) delta = 250
    this.acc += delta
    const now = Date.now()
    while (this.acc >= TICK_DT * 1000) {
      this.acc -= TICK_DT * 1000
      this.tick(now)
    }
  }

  private tick(now: number): void {
    this.duels.tick(TICK_DT)
    for (const [code, room] of this.rooms) {
      const removed = room.expire(now)
      for (const token of removed) this.tokens.delete(token)
      if (room.players.size === 0) {
        this.rooms.delete(code)
        continue
      }
      if (removed.length > 0) this.emitRoom(room)
      if (room.phase === 'playing') {
        const prevPhase = room.phase
        room.simulate()
        for (const ev of room.drainEvents()) {
          if (ev.targetId) {
            const p = room.players.get(ev.targetId)
            if (p?.ws) this.send(p.ws, ev.msg)
          } else {
            for (const p of room.players.values()) {
              if (p.ws) this.send(p.ws, ev.msg)
            }
          }
        }
        if (room.phase !== prevPhase) this.emitRoom(room)
      }
    }
  }

  private broadcastSnapshots(): void {
    this.duels.broadcastAll()
    for (const room of this.rooms.values()) {
      if (room.phase !== 'playing') continue
      for (const player of room.players.values()) {
        if (!player.connected || !player.ws) continue
        this.send(player.ws, room.snapshotFor(player))
      }
    }
  }

  private send(ws: WebSocket, message: ServerMessage): void {
    if (ws.readyState !== ws.OPEN) return
    ws.send(JSON.stringify(message))
  }
}
