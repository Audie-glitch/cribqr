export type ItemStatus = 'in' | 'out'

export type Item = {
  id: string
  name: string
  code: string
  location: string
  status: ItemStatus
  borrower: string | null
  checkedOutAt: string | null
}

export type LogKind = 'out' | 'in'

export type LogEntry = {
  id: string
  itemId: string
  itemName: string
  code: string
  kind: LogKind
  borrower: string | null
  location: string
  at: string
}

export type AppState = {
  items: Item[]
  log: LogEntry[]
}

export const LOG_LIMIT = 40

export function uid(): string {
  return crypto.randomUUID()
}

export function emptyState(): AppState {
  return { items: [], log: [] }
}

export function isNonempty(state: AppState): boolean {
  return state.items.length > 0 || state.log.length > 0
}

export function formatWhen(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function qrPayload(item: Item): string {
  return `cribqr:${item.id}`
}

export function normalizeCode(raw: string): string {
  return raw.trim().replace(/^cribqr:/i, '').trim()
}

export function suggestCode(name: string, taken: Set<string>): string {
  const letters = name.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()
  const base = (letters.slice(0, 4) || 'ITEM').padEnd(3, 'X')
  if (!taken.has(base)) return base
  for (let i = 2; i < 100; i += 1) {
    const next = `${base.slice(0, 3)}${i}`
    if (!taken.has(next)) return next
  }
  return uid().slice(0, 8).toUpperCase()
}
