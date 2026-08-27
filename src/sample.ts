import type { AppState, Item } from './types'

export function sampleState(now = Date.now()): AppState {
  const at = new Date(now - 2 * 60 * 60 * 1000).toISOString()
  const drill: Item = {
    id: 'drl',
    name: 'Drill',
    code: 'DRL',
    location: 'Garage',
    status: 'out',
    borrower: 'Alex',
    checkedOutAt: at,
  }
  const vac: Item = {
    id: 'vac',
    name: 'Shop-vac',
    code: 'VAC',
    location: 'Shed',
    status: 'in',
    borrower: null,
    checkedOutAt: null,
  }
  const ladder: Item = {
    id: 'ldr',
    name: 'Ladder',
    code: 'LDR',
    location: 'South wall',
    status: 'in',
    borrower: null,
    checkedOutAt: null,
  }
  return {
    items: [drill, vac, ladder],
    log: [
      {
        id: 'log-drill-out',
        itemId: drill.id,
        itemName: drill.name,
        code: drill.code,
        kind: 'out',
        borrower: 'Alex',
        location: 'Garage',
        at,
      },
    ],
  }
}
