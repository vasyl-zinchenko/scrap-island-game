import { MAX_NICK } from './config'

export function sanitizeNick(raw: unknown): string | null {
  if (typeof raw !== 'string') return null
  const clean = raw
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_NICK)
  if (clean.length < 1) return null
  return clean
}
