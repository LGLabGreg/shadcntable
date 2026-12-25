/** A new value for one cell. `previousValue` is what the cell had before. */
export interface CellChange {
  rowId: string
  columnId: string
  value: unknown
  previousValue: unknown
}

export type NewCellValue = Omit<CellChange, 'previousValue'>

/**
 * Saves changes in your data. All of them belong to one step of undo. Return a
 * promise while they save. When it rejects, every cell gets its old value back.
 */
export type CellsChangeHandler = (changes: CellChange[]) => void | Promise<unknown>

interface Step {
  /** Counts up, so a step goes back to its place in the history. */
  number: number
  changes: CellChange[]
  /** Set when it never saved, so there is nothing to undo. */
  isGone?: boolean
}

interface Save {
  step: Step
  kind: 'change' | 'undo' | 'redo'
  /** What the app got, and what the data had then. */
  sent: Map<string, { value: unknown; previousValue: unknown; raw: unknown }>
  /** Whether it saved. Never rejects. */
  done: Promise<boolean>
}

/** What a cell shows until its value is in the data. */
interface PendingCell {
  /** The saves of this cell that haven't ended, oldest first. */
  saves: { save: Save; change: CellChange }[]
  /** The value that was saved last, and what the data had at that moment. */
  saved?: { value: unknown; raw: unknown }
  timer?: ReturnType<typeof setTimeout>
}

interface CellChangesSource {
  /** The value in the data, or nothing when the row isn't there. */
  read: (rowId: string, columnId: string) => { value: unknown } | undefined
  save: () => CellsChangeHandler | undefined
}

const HISTORY_LIMIT = 100
// How long the data can take to get a saved value before the cell shows the data again.
const SETTLE_TIME = 1000

const HISTORY = 'history'
const FAILURE = 'failure'
const cellKey = (rowId: string, columnId: string) => `cell:${rowId}|${columnId}`

const without = (steps: Step[], step: Step) => steps.filter((other) => other !== step)

export const isSameValue = (a: unknown, b: unknown) =>
  a instanceof Date && b instanceof Date
    ? Object.is(a.getTime(), b.getTime())
    : Object.is(a, b)

/**
 * Saves the changes of one table, shows them while they save, and undoes them.
 * Everything that changes a cell goes through `change`.
 */
export type CellChanges = ReturnType<typeof createCellChanges>

export function createCellChanges({ read, save: getSave }: CellChangesSource) {
  const cells = new Map<string, PendingCell>()
  const failed = new Set<string>()
  const listeners = new Map<string, Set<() => void>>()
  const versions = new Map<string, number>()
  let undoSteps: Step[] = []
  let redoSteps: Step[] = []
  let stepCount = 0

  const notify = (key: string) => {
    versions.set(key, (versions.get(key) ?? 0) + 1)
    listeners.get(key)?.forEach((listener) => listener())
  }
  const subscribe = (key: string, listener: () => void) => {
    const all = listeners.get(key) ?? new Set()
    listeners.set(key, all.add(listener))
    return () => {
      all.delete(listener)
      if (all.size === 0) listeners.delete(key)
    }
  }

  const setHistory = (undo: Step[], redo: Step[]) => {
    undoSteps = undo.toSorted((a, b) => a.number - b.number).slice(-HISTORY_LIMIT)
    // The last one is the next to redo.
    redoSteps = redo.toSorted((a, b) => b.number - a.number)
    notify(HISTORY)
  }

  const show = (key: string, raw: unknown) => {
    const cell = cells.get(key)
    if (!cell) return raw
    const last = cell.saves.at(-1)
    if (last)
      return last.save.kind === 'undo' ? last.change.previousValue : last.change.value
    // Other data came in after the save, so that is newer.
    return cell.saved && isSameValue(raw, cell.saved.raw) ? cell.saved.value : raw
  }

  /** What a cell has once its earlier saves have ended. */
  const settledValue = ({ rowId, columnId }: NewCellValue) => {
    const raw = read(rowId, columnId)
    const saved = cells.get(cellKey(rowId, columnId))?.saved
    if (saved && (!raw || isSameValue(raw.value, saved.raw)))
      return { value: saved.value }
    return raw
  }

  const forget = (step: Step) => {
    step.isGone = true
    setHistory(without(undoSteps, step), without(redoSteps, step))
  }

  const keepSaved = (key: string, value: unknown, raw: unknown) => {
    const cell = cells.get(key)
    if (!cell) return
    clearTimeout(cell.timer)
    cell.saved = { value, raw }
    cell.timer = setTimeout(() => {
      cell.saved = undefined
      if (cell.saves.length === 0) cells.delete(key)
      notify(key)
    }, SETTLE_TIME)
  }

  const finish = (save: Save, result: 'saved' | 'failed' | 'skipped') => {
    const { step, kind } = save
    for (const { rowId, columnId } of step.changes) {
      const key = cellKey(rowId, columnId)
      const cell = cells.get(key)
      if (!cell) continue
      cell.saves = cell.saves.filter((other) => other.save !== save)
      const sent = save.sent.get(key)
      if (result === 'saved' && sent) {
        const raw = read(rowId, columnId)?.value
        // The data can have the answer of the server by now, which wins.
        const isOld = isSameValue(raw, sent.raw) || isSameValue(raw, sent.previousValue)
        if (isOld) keepSaved(key, sent.value, raw)
        else cell.saved = undefined
      }
      if (result === 'failed' && cell.saves.length === 0) failed.add(key)
      if (cell.saves.length === 0 && !cell.saved) cells.delete(key)
      notify(key)
    }
    if (result !== 'failed') return true
    if (kind === 'change') forget(step)
    else if (kind === 'undo') {
      setHistory([...undoSteps, step], without(redoSteps, step))
    } else setHistory(without(undoSteps, step), [...redoSteps, step])
    notify(FAILURE)
    return false
  }

  const start = (save: Save): boolean | Promise<boolean> => {
    const { step, kind } = save
    if (step.isGone) return finish(save, 'skipped')
    const changes: CellChange[] = []
    for (const change of step.changes) {
      const isUndo = kind === 'undo'
      const settled = settledValue(change)
      const expected = isUndo ? change.value : change.previousValue
      const value = isUndo ? change.previousValue : change.value
      const previousValue = settled ? settled.value : expected
      if (!isSameValue(value, previousValue)) {
        const { rowId, columnId } = change
        changes.push({ rowId, columnId, value, previousValue })
        const raw = read(rowId, columnId)?.value
        save.sent.set(cellKey(rowId, columnId), { value, previousValue, raw })
      }
      // An earlier save can have failed since, so undo goes back to what is there now.
      if (kind === 'change') change.previousValue = previousValue
    }
    if (changes.length === 0) {
      if (kind === 'change') forget(step)
      return finish(save, 'skipped')
    }
    try {
      const saving = getSave()?.(changes)
      if (typeof saving?.then !== 'function') return finish(save, 'saved')
      return saving.then(
        () => finish(save, 'saved'),
        () => finish(save, 'failed'),
      )
    } catch {
      return finish(save, 'failed')
    }
  }

  const run = (step: Step, kind: Save['kind']) => {
    const save: Save = { step, kind, sent: new Map(), done: Promise.resolve(true) }
    const earlier = new Set<Promise<boolean>>()
    for (const change of step.changes) {
      const key = cellKey(change.rowId, change.columnId)
      const cell = cells.get(key) ?? { saves: [] }
      const last = cell.saves.at(-1)
      if (last) earlier.add(last.save.done)
      cell.saves = [...cell.saves, { save, change }]
      cells.set(key, cell)
      failed.delete(key)
    }
    // Two saves of one cell go one after the other, so the last one wins.
    save.done = Promise.resolve(
      earlier.size === 0 ? start(save) : Promise.all(earlier).then(() => start(save)),
    )
    for (const { rowId, columnId } of step.changes) notify(cellKey(rowId, columnId))
    return save.done
  }

  return {
    /** What a cell shows, for the value the data has. */
    show(rowId: string, columnId: string, raw: unknown) {
      return cells.size === 0 ? raw : show(cellKey(rowId, columnId), raw)
    },

    /** Changes cells as one step of undo. The promise says whether it saved. */
    change(values: NewCellValue[]): Promise<boolean> {
      const changes = values.flatMap(({ rowId, columnId, value }) => {
        const raw = read(rowId, columnId)
        const previousValue = show(cellKey(rowId, columnId), raw?.value)
        return isSameValue(value, previousValue)
          ? []
          : { rowId, columnId, value, previousValue }
      })
      if (changes.length === 0) return Promise.resolve(true)
      if (!getSave()) return Promise.resolve(false)
      const step: Step = { number: stepCount++, changes }
      setHistory([...undoSteps, step], [])
      return run(step, 'change')
    },
    /** Goes one step back, and returns its changes. */
    undo: (): CellChange[] | undefined => {
      const step = undoSteps.at(-1)
      if (!step) return undefined
      setHistory(undoSteps.slice(0, -1), [...redoSteps, step])
      void run(step, 'undo')
      return step.changes
    },
    /** Does the step again that was undone last, and returns its changes. */
    redo: (): CellChange[] | undefined => {
      const step = redoSteps.at(-1)
      if (!step) return undefined
      setHistory([...undoSteps, step], redoSteps.slice(0, -1))
      void run(step, 'redo')
      return step.changes
    },
    canUndo: () => undoSteps.length > 0,
    canRedo: () => redoSteps.length > 0,

    /** Whether the last save of a cell failed. */
    hasFailed: (rowId: string, columnId: string) => failed.has(cellKey(rowId, columnId)),
    clearFailures() {
      const keys = [...failed]
      failed.clear()
      keys.forEach(notify)
    },

    subscribeToCell: (rowId: string, columnId: string, listener: () => void) =>
      subscribe(cellKey(rowId, columnId), listener),
    /** Changes whenever the cell shows something else. */
    versionOf: (rowId: string, columnId: string) =>
      versions.get(cellKey(rowId, columnId)) ?? 0,
    subscribeToHistory: (listener: () => void) => subscribe(HISTORY, listener),
    subscribeToFailures: (listener: () => void) => subscribe(FAILURE, listener),
  }
}
