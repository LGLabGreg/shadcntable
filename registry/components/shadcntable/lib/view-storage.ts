import type { SavedTableState } from './table-state'

export interface SavedView {
  name: string
  state: SavedTableState
}

/** Where the views are kept. Both functions can be async, and reject when they fail. */
export interface ViewStorage {
  load: () => SavedView[] | Promise<SavedView[]>
  /** Gets the whole list after each change. `load` runs right before it. */
  save: (views: SavedView[]) => void | Promise<void>
}

/** The name in `localStorage`. */
export const getDeviceKey = (key: string) => `shadcntable:views:${key}`

/** Keeps the views on this device, in `localStorage`. */
export function createDeviceStorage(key: string): ViewStorage {
  const name = getDeviceKey(key)
  return {
    load: () => parseViews(localStorage.getItem(name)),
    save: (views) => localStorage.setItem(name, JSON.stringify(views)),
  }
}

/** Leaves out what isn't a view, because anyone can change what a device keeps. */
function parseViews(text: string | null): SavedView[] {
  let json: unknown
  try {
    json = JSON.parse(text ?? '[]')
  } catch {
    return []
  }
  const isView = (item: unknown): item is SavedView => {
    const { name, state } = Object(item)
    return typeof name === 'string' && typeof state === 'object' && state !== null
  }
  return Array.isArray(json) ? json.filter(isView) : []
}
