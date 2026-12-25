import { ALLOWED_KEY_MASK, KEY, normalizeAngle, type InputMessage } from '@scrap/shared'

const KEY_MAP: Record<string, number> = {
  KeyW: KEY.up,
  KeyA: KEY.left,
  KeyS: KEY.down,
  KeyD: KEY.right,
  ArrowUp: KEY.up,
  ArrowLeft: KEY.left,
  ArrowDown: KEY.down,
  ArrowRight: KEY.right,
  ShiftLeft: KEY.dash,
  ShiftRight: KEY.dash,
  KeyE: KEY.interact,
  KeyQ: KEY.trap,
  KeyR: KEY.reload,
  Space: KEY.altFire,
}

export interface PendingInput {
  seq: number
  keys: number
  aim: number
}

class InputController {
  keys = 0
  aim = 0
  enabled = false
  scoreboardOpen = false
  pending: PendingInput[] = []
  private seq = 0
  private pendingSlot: number | undefined = undefined
  private canvas: HTMLCanvasElement | null = null
  private offsetX = 0
  private offsetY = 0
  private playerX = 0
  private playerY = 0
  private mouseScreenX = 0
  private mouseScreenY = 0
  private attached = false
  private scoreboardListeners = new Set<(open: boolean) => void>()

  onScoreboard(fn: (open: boolean) => void): () => void {
    this.scoreboardListeners.add(fn)
    return () => this.scoreboardListeners.delete(fn)
  }

  selectSlot(slot: number): void {
    if (slot >= 0 && slot <= 2) this.pendingSlot = slot
  }

  attach(canvas: HTMLCanvasElement): void {
    this.detach()
    this.canvas = canvas
    this.attached = true
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('blur', this.onBlur)
    canvas.addEventListener('mousemove', this.onMouseMove)
    canvas.addEventListener('mousedown', this.onMouseDown)
    window.addEventListener('mouseup', this.onMouseUp)
    canvas.addEventListener('contextmenu', this.onContextMenu)
  }

  detach(): void {
    if (!this.attached && !this.canvas) return
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('blur', this.onBlur)
    this.canvas?.removeEventListener('mousemove', this.onMouseMove)
    this.canvas?.removeEventListener('mousedown', this.onMouseDown)
    window.removeEventListener('mouseup', this.onMouseUp)
    this.canvas?.removeEventListener('contextmenu', this.onContextMenu)
    this.canvas = null
    this.attached = false
    this.keys = 0
    this.pending = []
    this.setScoreboard(false)
  }

  setView(offsetX: number, offsetY: number, playerX: number, playerY: number): void {
    this.offsetX = offsetX
    this.offsetY = offsetY
    this.playerX = playerX
    this.playerY = playerY
    this.updateAim()
  }

  sample(): InputMessage {
    this.seq += 1
    const maskedKeys = this.keys & ALLOWED_KEY_MASK
    const aim = normalizeAngle(this.aim)
    const msg: InputMessage = {
      t: 'input',
      seq: this.seq,
      aim,
      keys: maskedKeys,
    }
    if (this.pendingSlot !== undefined) {
      msg.slot = this.pendingSlot
      this.pendingSlot = undefined
    }
    this.pending.push({ seq: this.seq, keys: maskedKeys, aim })
    if (this.pending.length > 60) this.pending.shift()
    return msg
  }

  ack(seq: number): void {
    while (this.pending.length > 0 && this.pending[0]!.seq <= seq) {
      this.pending.shift()
    }
  }

  private setScoreboard(open: boolean): void {
    if (this.scoreboardOpen === open) return
    this.scoreboardOpen = open
    for (const fn of this.scoreboardListeners) fn(open)
  }

  private updateAim(): void {
    const worldX = this.mouseScreenX - this.offsetX
    const worldY = this.mouseScreenY - this.offsetY
    this.aim = Math.atan2(worldY - this.playerY, worldX - this.playerX)
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    if (!this.enabled) return
    if (event.code === 'Tab') {
      event.preventDefault()
      this.setScoreboard(true)
      return
    }
    if (event.repeat) return
    if (event.code === 'Digit1') {
      this.pendingSlot = 0
      return
    }
    if (event.code === 'Digit2') {
      this.pendingSlot = 1
      return
    }
    if (event.code === 'Digit3') {
      this.pendingSlot = 2
      return
    }
    const bit = KEY_MAP[event.code]
    if (!bit) return
    event.preventDefault()
    this.keys |= bit
  }

  private onKeyUp = (event: KeyboardEvent): void => {
    if (event.code === 'Tab') {
      event.preventDefault()
      this.setScoreboard(false)
      return
    }
    const bit = KEY_MAP[event.code]
    if (!bit) return
    this.keys &= ~bit
  }

  private onBlur = (): void => {
    this.keys = 0
    this.setScoreboard(false)
  }

  private onMouseMove = (event: MouseEvent): void => {
    const canvas = this.canvas
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    this.mouseScreenX = event.clientX - rect.left
    this.mouseScreenY = event.clientY - rect.top
    this.updateAim()
  }

  private onMouseDown = (event: MouseEvent): void => {
    if (!this.enabled) return
    if (event.button === 0) this.keys |= KEY.fire
    else if (event.button === 2) this.keys |= KEY.altFire
  }

  private onMouseUp = (event: MouseEvent): void => {
    if (event.button === 0) this.keys &= ~KEY.fire
    else if (event.button === 2) this.keys &= ~KEY.altFire
  }

  private onContextMenu = (event: MouseEvent): void => {
    event.preventDefault()
  }
}

export const input = new InputController()
