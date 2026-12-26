import {
  type Attrs,
  type FocusRecovery,
  type GridCell,
  type GridFocus,
  type PrimitiveContext,
  createFocusRecovery,
  createGridFocus,
  definePrimitive,
  isRTL,
  prepareAnnouncements,
  selects,
} from '@ui-sdk/core'
import type { ReactNode } from 'react'

import {
  getCellControls,
  isPressedBy,
  press,
  removeControlsFromTabOrder,
  takesArrowKeys,
} from './cell-controls'
import type { gridLocale } from './locale'
import {
  type GridModel,
  type GridPlace,
  findCell,
  findNeighbour,
  placeKey,
  samePlace,
} from './model'

export interface GridCellProps extends GridPlace {
  /** `placeKey(rowId, columnId)`. */
  id: string
}

interface GridState {
  /** The cell with the Tab stop, or `null` until the grid is entered. */
  active: GridPlace | null
}

interface GridOptions {
  /** The key of the cell that has the Tab stop until the grid is entered. */
  entry: string
}

type Context<TState = object> = Pick<
  PrimitiveContext<GridOptions, GridState & TState, string>,
  'store' | 'onDestroy'
>

/** What an extension can use of the grid. */
export interface GridCore<TState = object> {
  /** For UI SDK behaviors that take a context, such as `createCellRange`. */
  context: Context<TState>
  focus: GridFocus
  model: () => GridModel
  /** Where a cell is now. Positions count from the first header row. */
  positionOf: (place: GridPlace) => GridCell | null
  getActive: () => GridPlace | null
  /** The table the grid shows. Read it with `narrowFeatures`. */
  table: () => object
  locale: () => GridLocale
}

type GridLocale = (typeof gridLocale)['defaults']

/** What the grid gets from each render. */
interface GridSource {
  table: object
  locale: GridLocale
}

/**
 * Adds behavior to every cell. A feature such as cell ranges is one file that
 * makes an extension, so grids without it don't load it.
 */
export interface GridExtension<TState extends object = object> {
  /** State fields the extension adds. Names must be unique. */
  state?: TState
  setup(core: GridCore<TState>): {
    /** Runs before the grid's own keys. Return `true` when it handled the key. */
    onKeyDown?: (event: KeyboardEvent, place: GridPlace) => boolean
    onPointerDown?: (event: PointerEvent, place: GridPlace, cell: HTMLElement) => void
    attrs?(state: GridState & TState, place: GridPlace): Attrs
    /** Runs once, for the element with the grid's role. */
    bindRoot?: (element: HTMLElement) => () => void
    /** Draws a cell in place of its column. `undefined` leaves it to the column. */
    renderCell?: (cell: object) => ReactNode
  }
}

interface GridView {
  scroller: HTMLElement | undefined
  scrollToRow: (index: number) => void
  pageSize: () => number
}

const NAVIGATION_KEYS = [
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
  'mod+Home',
  'mod+End',
  'PageUp',
  'PageDown',
  'Enter',
  'F2',
  'Escape',
] as const

function createGridApi(
  context: Context & { options: () => GridOptions },
  extensions: readonly GridExtension[],
) {
  const { store } = context
  const cells = new Map<string, { element: HTMLElement; place: GridPlace }>()
  let model: GridModel | undefined
  let source: GridSource | undefined
  let view: GridView | undefined
  // Where to go on after passing a cell that covers several columns or rows.
  let origin: Partial<GridPlace> = {}
  let override: Partial<GridCell> = {}
  let recovering: { element: HTMLElement; stop: () => void } | undefined

  const positionOf = (place: GridPlace): GridCell | null => {
    if (!model) return null
    const row = model.rowIndex(place.rowId)
    const col = model.columnIndex(place.columnId)
    return row === -1 || col === -1 ? null : { row, col }
  }

  const activeCell = (): GridCell | null => {
    const { active } = store.get()
    const position = active && positionOf(active)
    if (!position || !model) return null
    const span = model.spanAt(position.row, position.col)
    if (!span) return position
    const within = (index: number, start: number, count: number) =>
      index >= start && index < start + count ? index : start
    const { row, rowSpan = 1 } = span
    return {
      row: within(
        override.row ?? model.rowIndex(origin.rowId ?? ''),
        row ?? position.row,
        rowSpan,
      ),
      col: within(
        override.col ?? model.columnIndex(origin.columnId ?? ''),
        span.start,
        span.span,
      ),
    }
  }

  const setActive = (place: GridPlace | null) => {
    if (samePlace(store.get().active, place)) return
    store.set({ active: place })
  }

  // UI SDK moves by position, and the grid remembers its cell by row and column
  // id. This translates between the two.
  const focus = createGridFocus<{ cell: GridCell | null }>(
    {
      store: {
        get: () => ({ cell: activeCell() }),
        set: ({ cell }) => {
          override = {}
          origin = cell
            ? { rowId: model?.rowIdAt(cell.row), columnId: model?.columnIds[cell.col] }
            : {}
          setActive(cell ? (model?.placeAt(cell.row, cell.col) ?? null) : null)
        },
        // `createGridFocus` only gets and sets.
        subscribe: () => () => {},
        setFanout: () => {},
        follow: () => {},
        view: (_next, read) => read(),
      },
      options: context.options,
      onDestroy: context.onDestroy,
      *parts() {
        const active = activeCell()
        for (const { element, place } of cells.values()) {
          const position = samePlace(place, store.get().active)
            ? active
            : positionOf(place)
          if (position) {
            yield { el: element, props: position } as never
          }
        }
      },
    },
    {
      key: 'cell',
      rows: () => model?.totalRows ?? 0,
      cols: () => model?.columnIds.length ?? 0,
      pageSize: () => view?.pageSize() ?? 10,
      disabled: ({ row, col }) => !!model?.spanAt(row, col)?.isPlaceholder,
      reveal: (cell) => reveal(cell),
    },
  )

  function reveal({ row, col }: GridCell) {
    if (!model || !view?.scroller) return
    if (row >= model.headers.length) view.scrollToRow(row - model.headers.length)
    if (model.isPinned(col)) return

    // The leaf header of the column is always rendered. The cell may not be.
    const leaf = model.placeAt(model.headers.length - 1, col)
    const header = leaf && cells.get(placeKey(leaf.rowId, leaf.columnId))?.element
    if (!header) return
    const { scroller } = view
    const box = scroller.getBoundingClientRect()
    const cell = header.getBoundingClientRect()
    const rtl = isRTL(scroller)
    const left =
      box.left + scroller.clientLeft + (rtl ? model.pinnedEnd : model.pinnedStart)
    const right =
      box.left +
      scroller.clientLeft +
      scroller.clientWidth -
      (rtl ? model.pinnedStart : model.pinnedEnd)
    if (cell.left < left) scroller.scrollLeft -= left - cell.left
    else if (cell.right > right) {
      scroller.scrollLeft += Math.min(cell.right - right, cell.left - left)
    }
  }

  const focusPlace = (place: GridPlace | null) => {
    const position = place && positionOf(place)
    return !!position && focus.focus(position)
  }

  const recovery: FocusRecovery = createFocusRecovery({
    fallback() {
      focusPlace(store.get().active)
      return null
    },
  })

  const getSource = () => {
    if (!source) throw new Error('The grid is not rendered yet.')
    return source
  }

  const behaviors = extensions.map((extension) =>
    extension.setup({
      context,
      focus,
      positionOf,
      getActive: () => store.get().active,
      table: () => getSource().table,
      locale: () => getSource().locale,
      model: () => {
        if (!model) throw new Error('The grid is not rendered yet.')
        return model
      },
    }),
  )

  function navigate(event: KeyboardEvent) {
    const { active } = store.get()
    const position = active && positionOf(active)
    const span = position && model?.spanAt(position.row, position.col)
    if (span && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      const forward = (event.key === 'ArrowRight') !== isRTL(event.target as Element)
      override = { col: forward ? span.start + span.span - 1 : span.start }
    }
    if (
      span?.row !== undefined &&
      (event.key === 'ArrowUp' || event.key === 'ArrowDown')
    ) {
      const last = span.row + (span.rowSpan ?? 1) - 1
      override = { row: event.key === 'ArrowDown' ? last : span.row }
    }
    const handled = focus.keydown(event)
    override = {}
    return handled
  }

  return {
    behaviors,
    renderCell: behaviors.find(({ renderCell }) => renderCell)?.renderCell,
    focus,
    entry: () => context.options().entry,
    getActive: () => store.get().active,

    /** Hands over the rows and columns on the page. Moves on if the active cell is gone or covered. */
    sync(next: GridModel) {
      const previous = model
      model = next
      const { active } = store.get()
      if (!previous || !active) return
      const at = positionOf(active)
      const place = at
        ? findCell(next, at.row, at.col)
        : findNeighbour(previous, next, active)
      if (samePlace(place, active)) return
      origin = {}
      setActive(place)
    },
    hasSource: () => !!source,
    setSource(next: GridSource) {
      source = next
    },
    setView(next: GridView | undefined) {
      view = next
    },

    bindCell(element: HTMLElement, { id, rowId, columnId }: GridCellProps) {
      const place = { rowId, columnId }
      cells.set(id, { element, place })
      // UI SDK reads the cell's current position from `parts`.
      const isActive = samePlace(store.get().active, place)
      const position = isActive ? activeCell() : positionOf(place)
      const unbindFocus = focus.bind(element, position ?? { row: -1, col: -1 })
      return () => {
        if (cells.get(id)?.element === element) cells.delete(id)
        unbindFocus()
        if (recovering?.element === element) {
          recovering.stop()
          recovering = undefined
        }
      }
    },

    cellFocused(element: HTMLElement, { id, rowId, columnId: column }: GridCellProps) {
      if (recovering?.element !== element) {
        recovering?.stop()
        const place = { rowId, columnId: column }
        recovering = { element, stop: recovery.bind(element, { key: id, props: place }) }
      }
      if (samePlace(store.get().active, { rowId, columnId: column })) return
      origin = { rowId, columnId: column }
      setActive({ rowId, columnId: column })
    },

    keydown(event: KeyboardEvent, cell: HTMLElement, place: GridPlace) {
      if (event.target !== cell) {
        const controls = getCellControls(cell)
        const index = controls.findIndex((control) => control === event.target)
        // Keys pressed in a popup reach the cell too. They aren't for the grid.
        if (index === -1) return
        if (event.key === 'Escape') {
          event.preventDefault()
          cell.focus()
        } else if (event.key === 'Tab') {
          const next = controls[index + (event.shiftKey ? -1 : 1)]
          if (!next) return
          event.preventDefault()
          next.focus()
        } else if (controls.length === 1 && !takesArrowKeys(controls[0])) {
          // Enter, Space and the rest are for the control.
          const isMove = /^(Arrow|Page|Home|End)/.test(event.key)
          if (isMove && behaviors.some(({ onKeyDown }) => onKeyDown?.(event, place))) {
            return
          }
          navigate(event)
        }
        return
      }

      if (event.key === ' ' && event.shiftKey) {
        const [checkbox, ...others] = getCellControls(cell)
        // One in an editor shows a value. It doesn't select the row.
        const isEditor = !!checkbox?.closest('[data-cell-editor]')
        if (!isEditor && checkbox?.matches('[role=checkbox]') && others.length === 0) {
          event.preventDefault()
          press(checkbox, event)
          return
        }
      }
      if (behaviors.some((behavior) => behavior.onKeyDown?.(event, place))) return
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
        navigate(event)
        return
      }
      if (event.key === 'Enter' || event.key === 'F2' || event.key === ' ') {
        const controls = getCellControls(cell)
        const [first] = controls
        const presses =
          controls.length === 1 && event.key !== 'F2' && isPressedBy(first, event.key)
        if (!first || (event.key === ' ' && !presses)) return
        event.preventDefault()
        if (presses) press(first, event)
        else first.focus()
        return
      }
      navigate(event)
    },
  }
}

/**
 * Makes the one UI SDK primitive a grid runs on. Extensions join it here, so
 * they share its cells and its active cell.
 *
 * Call it once, outside your component.
 */
export function createGridPrimitive(...extensions: GridExtension[]) {
  // UI SDK takes the type of the options from here.
  const state: (options: GridOptions) => GridState = () =>
    Object.assign({ active: null }, ...extensions.map((extension) => extension.state))

  return definePrimitive({
    name: 'data-grid',
    options: { entry: 'string' },
    state,
    api: (context) => createGridApi(context, extensions),
    // An agent gets actions from `DataTableAgent`, which checks what it may do.
    agent: { actions: [] },
    slots: (slot) => ({
      root: slot<{ tree?: boolean }>({
        props: { tree: 'boolean' },
        role: (_state, { props }) => (props.tree ? 'treegrid' : 'grid'),
        roles: ['grid', 'treegrid'],
        keys: { none: 'The cells handle the keys.' },
        bind: (element, { api }) => {
          prepareAnnouncements(element.ownerDocument)
          const unbinds = [
            removeControlsFromTabOrder(element),
            ...api.behaviors.map((behavior) => behavior.bindRoot?.(element)),
          ]
          return () => unbinds.forEach((unbind) => unbind?.())
        },
      }),
      header: slot({ role: 'rowgroup' }),
      body: slot({ role: 'rowgroup' }),
      row: slot({ role: 'row' }),
      cell: slot<GridCellProps & { header?: boolean }>({
        // Keep these the same for the life of a cell. When one changes, UI SDK
        // checks every cell again, for each cell that changed.
        props: { id: 'string', rowId: 'string', columnId: 'string', header: 'boolean' },
        role: (_state, { props }) => (props.header ? 'columnheader' : 'gridcell'),
        roles: ['columnheader', 'gridcell'],
        focus: 'roving',
        keys: NAVIGATION_KEYS,
        selects: selects({
          active: {
            values: ({ props }) => [props.id],
            moved(previous, next, notify) {
              if (!previous || !next) return true
              notify(placeKey(previous.rowId, previous.columnId))
              notify(placeKey(next.rowId, next.columnId))
              return undefined
            },
          },
        }),
        attrs: (state, { props, api }) => {
          const { active } = state
          const isTabStop = active ? samePlace(active, props) : props.id === api.entry()
          return Object.assign(
            { tabindex: isTabStop ? '0' : '-1' },
            ...api.behaviors.map((behavior) => behavior.attrs?.(state, props)),
          )
        },
        on: {
          keydown: (event, { el, api, props }) => el && api.keydown(event, el, props),
          focusin: (_event, { el, api, props }) => el && api.cellFocused(el, props),
          pointerdown: (event, { el, api, props }) =>
            el &&
            api.behaviors.forEach((behavior) =>
              behavior.onPointerDown?.(event, props, el),
            ),
        },
        bind: (element, { api, props }) => api.bindCell(element, props),
      }),
    }),
  })
}

/** `TNeeds` holds the table features its extensions use. */
export type GridPrimitive<TNeeds = never> = ReturnType<typeof createGridPrimitive> & {
  /** Only a type, so that a table without the features is an error. */
  needs?: (features: TNeeds) => void
}
