import type { RowData, StockFeatures, TableState } from '@tanstack/react-table'
import { flushSync } from 'react-dom'

import { narrowFeatures } from './features'
import { getColumnIds } from './saved-columns'
import { toJson } from './saved-filters'
import type { DataTableInstance, WithFeatures } from './types'

type ViewFeatures = WithFeatures<
  | 'rowSortingFeature'
  | 'columnFilteringFeature'
  | 'globalFilteringFeature'
  | 'columnGroupingFeature'
  | 'columnOrderingFeature'
  | 'columnPinningFeature'
  | 'columnVisibilityFeature'
  | 'columnSizingFeature'
  | 'rowSelectionFeature'
>
export type ViewTable = DataTableInstance<ViewFeatures, RowData>
export type ViewState = Pick<
  TableState<StockFeatures>,
  | 'columnFilters'
  | 'sorting'
  | 'globalFilter'
  | 'grouping'
  | 'columnVisibility'
  | 'columnOrder'
  | 'columnPinning'
  | 'columnSizing'
  | 'rowSelection'
>
export type ViewPart = keyof ViewState

/** One cell that an agent changed. */
export interface AgentCell {
  rowId: string
  columnId: string
  before: unknown
  after: unknown
}

/**
 * Changes cells for an agent. `agentEditing` is one. It is separate, so a table
 * whose cells an agent can't change doesn't load it.
 */
export interface AgentEditing<TNeeds = never> {
  /** What the agent can put in a column, or nothing when people can't edit it either. */
  describe: (column: object) => string | undefined
  /** Checks the values as if someone typed them, and saves the ones that fit. */
  edit: (
    table: object,
    edits: Array<{ rowId: string; columnId: string; value: unknown }>,
  ) => Promise<{
    cells: AgentCell[]
    /** Why a cell didn't take its value. */
    refused: Array<{ rowId: string; columnId: string; error: string }>
    /** Whether they saved. Never rejects. */
    saved: Promise<boolean>
  }>
  /** What a cell shows now. */
  read: (table: object, cell: AgentCell) => unknown
  write: (
    table: object,
    cells: Array<{ rowId: string; columnId: string; value: unknown }>,
  ) => void
  highlight: (table: object, cells: AgentCell[]) => void
  /** Hears it when someone changes a cell. */
  subscribe: (table: object, listener: () => void) => () => void
  version: (table: object) => number
  /** Only a type, so that a table without the features is an error. */
  needs?: (features: TNeeds) => void
}

interface ViewStep<TPart extends ViewPart = ViewPart> {
  part: TPart
  before: ViewState[TPart]
  after: ViewState[TPart]
}

/** What undoing the turn would change now. */
export interface AgentChanges {
  /** The parts of the view, with the ids of their columns. */
  view: Array<{ part: ViewPart; columnIds: string[] }>
  cells: AgentCell[]
}

type Entries = Map<string, unknown>

const setters: {
  [TPart in ViewPart]: (table: ViewTable, value: ViewState[TPart]) => void
} = {
  columnFilters: (table, value) => table.setColumnFilters(value),
  sorting: (table, value) => table.setSorting(value),
  globalFilter: (table, value) => table.setGlobalFilter(value),
  grouping: (table, value) => table.setGrouping(value),
  columnVisibility: (table, value) => table.setColumnVisibility(value),
  columnOrder: (table, value) => table.setColumnOrder(value),
  columnPinning: (table, value) => table.setColumnPinning(value),
  columnSizing: (table, value) => table.setColumnSizing(value),
  rowSelection: (table, value) => table.setRowSelection(value),
}

export const isSame = (a: unknown, b: unknown) =>
  Object.is(a, b) || JSON.stringify(toJson(a)) === JSON.stringify(toJson(b))

/** Splits a part by column or row, so one of them can go back without the others. */
const splitters: Partial<
  Record<
    ViewPart,
    { split: (value: never) => Entries; join: (parts: Entries) => unknown }
  >
> = {
  columnFilters: {
    split: (value: ViewState['columnFilters']) =>
      new Map(value.map((one) => [one.id, one])),
    join: (parts) => [...parts.values()],
  },
  sorting: {
    split: (value: ViewState['sorting']) => new Map(value.map((one) => [one.id, one])),
    join: (parts) => [...parts.values()],
  },
  grouping: {
    split: (value: ViewState['grouping']) => new Map(value.map((id) => [id, id])),
    join: (parts) => [...parts.values()],
  },
  columnPinning: {
    split: ({ start, end }: ViewState['columnPinning']) =>
      new Map([
        ...start.map((id) => [id, 'start'] as const),
        ...end.map((id) => [id, 'end'] as const),
      ]),
    join: (parts) => {
      const at = (side: string) =>
        [...parts].flatMap(([id, place]) => (place === side ? id : []))
      return { start: at('start'), end: at('end') }
    },
  },
  ...Object.fromEntries(
    ['columnVisibility', 'columnSizing', 'rowSelection'].map((part) => [
      part,
      {
        split: (value: object) => new Map(Object.entries(value)),
        join: (parts: Entries) => Object.fromEntries(parts),
      },
    ]),
  ),
}

const splitPart = (part: ViewPart, value: unknown): Entries =>
  splitters[part]?.split((value ?? []) as never) ?? new Map([['', value]])

/** Takes one change back. What someone changed after it stays. */
function takeBack({ part, before, after }: ViewStep, current: unknown): unknown {
  if (isSame(current, after)) return before
  const splitter = splitters[part]
  if (!splitter) return current
  const [old, changed, now] = [before, after, current].map((one) => splitPart(part, one))
  // In the order from before, so that the first column to sort by is first again.
  const result: Entries = new Map()
  for (const id of new Set([...old.keys(), ...now.keys()])) {
    const isAgents = isSame(now.get(id), changed.get(id))
    const from = isAgents ? old : now
    if (from.has(id)) result.set(id, from.get(id))
  }
  return splitter.join(result)
}

const readView = (table: object) => narrowFeatures<ViewTable>(table).store.get()

/** Sets a part of the view right away, also when your own state holds it. */
function setPart<TPart extends ViewPart>(
  table: object,
  part: TPart,
  value: ViewState[TPart],
) {
  flushSync(() => setters[part](narrowFeatures<ViewTable>(table), value))
}

export type AgentTurn = ReturnType<typeof createAgentTurn>

/** Remembers what an agent changed since the last message, to show it and take it back. */
export function createAgentTurn() {
  let steps: ViewStep[] = []
  let cells: AgentCell[] = []
  let version = 0
  const listeners = new Set<() => void>()

  const notify = () => {
    version++
    listeners.forEach((listener) => listener())
  }

  const getChangedCells = (table: object, editing: AgentEditing | undefined) => {
    if (!editing) return []
    // The last change of a cell first. A cell that someone changed since stays.
    const values = new Map<string, AgentCell>()
    for (const cell of cells.toReversed()) {
      const key = JSON.stringify([cell.rowId, cell.columnId])
      const later = values.get(key)
      const shown = later ? later.before : editing.read(table, cell)
      if (isSame(shown, cell.after)) {
        values.set(key, { ...cell, after: later ? later.after : cell.after })
      }
    }
    return [...values.values()].filter(({ before, after }) => !isSame(before, after))
  }

  /** Each part that would change, with its value from before. */
  const getOldView = (table: object) => {
    const state = readView(table)
    const old = new Map<ViewPart, unknown>()
    for (const step of steps.toReversed()) {
      const { part } = step
      old.set(part, takeBack(step, old.has(part) ? old.get(part) : state[part]))
    }
    return [...old].toReversed().filter(([part, value]) => !isSame(value, state[part]))
  }

  const clear = () => {
    steps = []
    cells = []
  }

  return {
    /** Changes a part of the view, and remembers it. */
    setView<TPart extends ViewPart>(table: object, part: TPart, value: ViewState[TPart]) {
      const before = readView(table)[part]
      setPart(table, part, value)
      const after = readView(table)[part]
      // State that comes in later, such as from a router, isn't there yet.
      steps.push({ part, before, after: isSame(before, after) ? value : after })
      notify()
    },

    addCells(table: object, editing: AgentEditing, added: AgentCell[]) {
      cells = [...cells, ...added]
      editing.highlight(table, getChangedCells(table, editing))
      notify()
    },
    /** For cells that didn't save. */
    removeCells(table: object, editing: AgentEditing, removed: AgentCell[]) {
      cells = cells.filter((cell) => !removed.includes(cell))
      editing.highlight(table, getChangedCells(table, editing))
      notify()
    },

    getChanges(table: object, editing: AgentEditing | undefined): AgentChanges {
      if (steps.length + cells.length === 0) return { view: [], cells: [] }
      const state = readView(table)
      const known = new Set(getColumnIds(table))
      return {
        view: getOldView(table).map(([part, value]) => {
          const [old, now] = [value, state[part]].map((one) => splitPart(part, one))
          const columnIds = [...new Set([...old.keys(), ...now.keys()])].filter(
            (id) => known.has(id) && !isSame(old.get(id), now.get(id)),
          )
          return { part, columnIds }
        }),
        cells: getChangedCells(table, editing),
      }
    },

    /** Takes every change back that nobody changed since. */
    undo(table: object, editing: AgentEditing | undefined) {
      const changed = getChangedCells(table, editing)
      for (const [part, value] of getOldView(table)) setPart(table, part, value as never)
      clear()
      editing?.write(
        table,
        changed.map(({ rowId, columnId, before }) => ({
          rowId,
          columnId,
          value: before,
        })),
      )
      editing?.highlight(table, [])
      notify()
    },

    /** Forgets the changes, which stay. */
    keep(table: object, editing: AgentEditing | undefined) {
      if (steps.length + cells.length === 0) return
      clear()
      editing?.highlight(table, [])
      notify()
    },

    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    version: () => version,
  }
}
