import { emptyState, type AppState, type Item, type LogEntry } from './types'

export const STORAGE_KEY = 'cribqr-v1'

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function asItem(value: unknown): Item | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Partial<Item>
  if (!isString(row.id) || !isString(row.name) || !isString(row.code) || !isString(row.location)) return null
  if (row.status !== 'in' && row.status !== 'out') return null
  const borrower = row.borrower == null || row.borrower === '' ? null : isString(row.borrower) ? row.borrower : null
  const checkedOutAt =
    row.checkedOutAt == null || row.checkedOutAt === ''
      ? null
      : isString(row.checkedOutAt)
        ? row.checkedOutAt
        : null
  return {
    id: row.id,
    name: row.name.trim() || 'Item',
    code: row.code.trim() || row.id.slice(0, 8),
    location: row.location.trim(),
    status: row.status,
    borrower: row.status === 'out' ? borrower : null,
    checkedOutAt: row.status === 'out' ? checkedOutAt : null,
  }
}

function asLog(value: unknown): LogEntry | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Partial<LogEntry>
  if (!isString(row.id) || !isString(row.itemId) || !isString(row.itemName) || !isString(row.code)) return null
  if (row.kind !== 'out' && row.kind !== 'in') return null
  if (!isString(row.at) || !isString(row.location)) return null
  const borrower = row.borrower == null || row.borrower === '' ? null : isString(row.borrower) ? row.borrower : null
  return {
    id: row.id,
    itemId: row.itemId,
    itemName: row.itemName,
    code: row.code,
    kind: row.kind,
    borrower,
    location: row.location,
    at: row.at,
  }
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyState()
    const parsed = JSON.parse(raw) as Partial<AppState>
    if (!parsed || typeof parsed !== 'object') return emptyState()
    const items = Array.isArray(parsed.items)
      ? parsed.items.map(asItem).filter((row): row is Item => row !== null)
      : []
    const log = Array.isArray(parsed.log)
      ? parsed.log.map(asLog).filter((row): row is LogEntry => row !== null)
      : []
    return { items, log }
  } catch {
    return emptyState()
  }
}

export function saveState(state: AppState): void {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      items: state.items,
      log: state.log,
    }),
  )
}
