import type { SavedTableState } from './table-state'

export interface SavedView {
  name: string
  state: SavedTableState
}

/** Where the views are kept. Both functions can be async, and reject when they fail. */
export interface ViewStorage {
  load: () => SavedView[] | Promise<SavedView[]>
  /** Gets the whole list after each change. */
  save: (views: SavedView[]) => void | Promise<void>
}

/** Keeps the views on this device, in `localStorage`. */
export function createDeviceStorage(key: string): ViewStorage {
  const name = `shadcntable:views:${key}`
  return {
    load: () => parseViews(JSON.parse(localStorage.getItem(name) ?? '[]')),
    save: (views) => localStorage.setItem(name, JSON.stringify(views)),
  }
}

/** Leaves out what isn't a view, because anyone can change what a device keeps. */
function parseViews(json: unknown): SavedView[] {
  const isView = (item: unknown): item is SavedView => {
    const { name, state } = Object(item)
    return typeof name === 'string' && typeof state === 'object' && state !== null
  }
  return Array.isArray(json) ? json.filter(isView) : []
}
