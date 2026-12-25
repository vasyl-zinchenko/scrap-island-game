export class RateLimiter {
  private tokens: number
  private updated = 0

  constructor(
    private readonly perSecond: number,
    private readonly burst: number,
  ) {
    this.tokens = burst
  }

  take(now = Date.now()): boolean {
    if (this.updated === 0) this.updated = now
    const elapsed = Math.max(0, now - this.updated)
    this.updated = now
    this.tokens = Math.min(this.burst, this.tokens + (elapsed * this.perSecond) / 1000)
    if (this.tokens < 1) return false
    this.tokens -= 1
    return true
  }
}

export class WindowCounter {
  private stamps: number[] = []

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
  ) {}

  allow(now = Date.now()): boolean {
    const min = now - this.windowMs
    this.stamps = this.stamps.filter((stamp) => stamp >= min)
    if (this.stamps.length >= this.limit) return false
    this.stamps.push(now)
    return true
  }
}
