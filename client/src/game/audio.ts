/** Процедурний звук через Web Audio API без зовнішніх файлів. */

class SoundEngine {
  private ctx: AudioContext | null = null
  muted = false
  private listenerX = 3000
  private listenerY = 3000

  setListener(x: number, y: number): void {
    this.listenerX = x
    this.listenerY = y
  }

  private ensure(): AudioContext | null {
    if (this.muted) return null
    if (!this.ctx) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctx) return null
      this.ctx = new Ctx()
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume()
    }
    return this.ctx
  }

  private gainAt(x?: number, y?: number, base = 0.22): number {
    if (x === undefined || y === undefined) return base
    const d = Math.hypot(x - this.listenerX, y - this.listenerY)
    if (d > 1400) return 0
    return base * Math.max(0.04, 1 - d / 1400)
  }

  play(
    kind:
      | 'shoot'
      | 'sword'
      | 'deflect'
      | 'dash'
      | 'pickup'
      | 'portal'
      | 'forge'
      | 'shock'
      | 'slam'
      | 'trap'
      | 'spook'
      | 'explosion'
      | 'hit',
    x?: number,
    y?: number,
  ): void {
    const ctx = this.ensure()
    if (!ctx) return
    const vol = this.gainAt(x, y, kind === 'explosion' ? 0.34 : 0.18)
    if (vol <= 0.01) return
    const now = ctx.currentTime

    if (kind === 'explosion' || kind === 'slam') {
      this.noise(ctx, now, kind === 'explosion' ? 0.42 : 0.28, vol, 260)
      this.tone(ctx, now, 'sawtooth', 120, 32, 0.36, vol * 0.9)
    } else if (kind === 'shoot') {
      this.noise(ctx, now, 0.06, vol * 0.7, 1600)
      this.tone(ctx, now, 'square', 420, 110, 0.08, vol * 0.7)
    } else if (kind === 'hit') {
      this.tone(ctx, now, 'triangle', 260, 140, 0.06, vol * 0.65)
    } else if (kind === 'sword') {
      this.noise(ctx, now, 0.12, vol * 0.8, 2800)
      this.tone(ctx, now, 'sine', 640, 220, 0.12, vol * 0.5)
    } else if (kind === 'deflect') {
      this.tone(ctx, now, 'sine', 1280, 1860, 0.14, vol)
    } else if (kind === 'dash') {
      this.noise(ctx, now, 0.14, vol * 0.7, 900)
      this.tone(ctx, now, 'sine', 240, 520, 0.12, vol * 0.6)
    } else if (kind === 'pickup') {
      this.tone(ctx, now, 'sine', 520, 880, 0.14, vol * 0.8)
    } else if (kind === 'portal') {
      this.tone(ctx, now, 'sine', 300, 960, 0.25, vol * 0.9)
    } else if (kind === 'forge') {
      this.tone(ctx, now, 'triangle', 740, 420, 0.28, vol)
    } else if (kind === 'shock') {
      this.tone(ctx, now, 'sawtooth', 980, 180, 0.18, vol * 0.8)
    } else if (kind === 'trap') {
      this.tone(ctx, now, 'square', 220, 150, 0.1, vol * 0.7)
    } else if (kind === 'spook') {
      this.tone(ctx, now, 'sawtooth', 180, 75, 0.5, vol * 1.1)
    }
  }

  private tone(
    ctx: AudioContext,
    start: number,
    type: OscillatorType,
    f0: number,
    f1: number,
    dur: number,
    vol: number,
  ): void {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(f0, start)
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), start + dur)
    gain.gain.setValueAtTime(vol, start)
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(start)
    osc.stop(start + dur)
  }

  private noise(ctx: AudioContext, start: number, dur: number, vol: number, cutoff: number): void {
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur))
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
    const src = ctx.createBufferSource()
    src.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(cutoff, start)
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(vol, start)
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)
    src.start(start)
    src.stop(start + dur)
  }
}

export const sound = new SoundEngine()
