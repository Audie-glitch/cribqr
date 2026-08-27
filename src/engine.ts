import {
  LOG_LIMIT,
  normalizeCode,
  uid,
  type AppState,
  type Item,
  type LogEntry,
} from './types'

export function countsOf(items: Item[]): { inn: number; out: number; items: number } {
  let inn = 0
  let out = 0
  for (const item of items) {
    if (item.status === 'out') out += 1
    else inn += 1
  }
  return { inn, out, items: items.length }
}

function prependLog(state: AppState, entry: LogEntry): LogEntry[] {
  return [entry, ...state.log].slice(0, LOG_LIMIT)
}

export function addItem(state: AppState, item: Item): AppState {
  return { ...state, items: [item, ...state.items] }
}

export function dropItem(state: AppState, id: string): AppState {
  return { ...state, items: state.items.filter((item) => item.id !== id) }
}

export function dropLog(state: AppState, id: string): AppState {
  return { ...state, log: state.log.filter((entry) => entry.id !== id) }
}

export function updateLocation(state: AppState, id: string, location: string): AppState {
  const next = location.trim()
  return {
    ...state,
    items: state.items.map((item) => (item.id === id ? { ...item, location: next } : item)),
  }
}

export function findByCode(state: AppState, raw: string): Item | null {
  const needle = normalizeCode(raw).toLowerCase()
  if (!needle) return null
  return (
    state.items.find((item) => item.code.toLowerCase() === needle) ??
    state.items.find((item) => item.id.toLowerCase() === needle) ??
    null
  )
}

export function checkOut(
  state: AppState,
  id: string,
  borrower: string,
  location: string | null,
  at = new Date().toISOString(),
): AppState {
  const who = borrower.trim()
  const item = state.items.find((row) => row.id === id)
  if (!item || !who) return state
  const nextLocation = location?.trim() || item.location
  const next: Item = {
    ...item,
    status: 'out',
    borrower: who,
    location: nextLocation,
    checkedOutAt: at,
  }
  const entry: LogEntry = {
    id: uid(),
    itemId: item.id,
    itemName: item.name,
    code: item.code,
    kind: 'out',
    borrower: who,
    location: nextLocation,
    at,
  }
  return {
    items: state.items.map((row) => (row.id === id ? next : row)),
    log: prependLog(state, entry),
  }
}

export function checkIn(
  state: AppState,
  id: string,
  location: string | null,
  at = new Date().toISOString(),
): AppState {
  const item = state.items.find((row) => row.id === id)
  if (!item) return state
  const nextLocation = location?.trim() || item.location
  const next: Item = {
    ...item,
    status: 'in',
    borrower: null,
    location: nextLocation,
    checkedOutAt: null,
  }
  const entry: LogEntry = {
    id: uid(),
    itemId: item.id,
    itemName: item.name,
    code: item.code,
    kind: 'in',
    borrower: item.borrower,
    location: nextLocation,
    at,
  }
  return {
    items: state.items.map((row) => (row.id === id ? next : row)),
    log: prependLog(state, entry),
  }
}
