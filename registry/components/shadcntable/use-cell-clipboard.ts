'use client'

import type { RowData } from '@tanstack/react-table'
import { announce } from '@ui-sdk/core'

import type { RangeEditingFeatures } from './features/range-editing'
import {
  type SelectionTable,
  getCopiedText,
  isCopiedCells,
  toClipboard,
} from './grid/copy-cells'
import { clearCells, pasteCells } from './grid/edit-cells'
import { gridLocale } from './grid/locale'
import { narrowFeatures } from './lib/features'
import { useLocale } from './lib/locale'
import type { DataTableInstance } from './lib/types'

/** The cell of a menu, as `DataTableContextMenu` gives it. */
interface Target {
  row: { id: string }
  column?: { id: string }
}

/**
 * Copy, cut, paste and clear for the items of a menu. They work on the selected
 * cells. A `target` outside of them gets selected first. Each promise is `false` when
 * the browser didn't allow it, or when there was nothing to do.
 *
 * @example
 * const { copy, paste } = useCellClipboard(table)
 * <ContextMenuItem onSelect={() => void paste(target)}>Paste</ContextMenuItem>
 */
export function useCellClipboard<
  TFeatures extends RangeEditingFeatures,
  TData extends RowData,
>(anyTable: DataTableInstance<TFeatures, TData>) {
  const table = narrowFeatures<SelectionTable>(anyTable)
  const locale = useLocale(gridLocale)

  /** `false` when the target can't be selected, such as a cell with a checkbox. */
  const select = ({ row, column }: Partial<Target> = {}) => {
    if (!row || !column) return true
    const cell = table.getRow(row.id, true).getAllCellsByColumnId()[column.id]
    if (!cell?.getCanSelect()) return false
    if (cell.getIsSelected()) return true
    const [rowId, columnId] = [row.id, column.id]
    table.setCellSelection([
      {
        anchorRowId: rowId,
        anchorColumnId: columnId,
        focusRowId: rowId,
        focusColumnId: columnId,
      },
    ])
    return true
  }

  const write = async (target?: Target) => {
    if (!select(target)) return 0
    const { count, text } = getCopiedText(table, undefined)
    if (count === 0) return 0
    const blobs = Object.entries(toClipboard(text)).map(([type, data]) => [
      type,
      new Blob([data], { type }),
    ])
    try {
      await navigator.clipboard.write([new ClipboardItem(Object.fromEntries(blobs))])
      return count
    } catch {
      return 0
    }
  }

  return {
    copy: async (target?: Target) => {
      const count = await write(target)
      if (count > 0) announce(locale.cellsCopied(count))
      return count > 0
    },
    cut: async (target?: Target) => {
      if ((await write(target)) === 0) return false
      const { done, not } = await clearCells(table)
      announce(locale.cellsCut(done, not))
      return true
    },
    paste: async (target?: Target) => {
      if (!select(target)) return false
      try {
        const [item] = await navigator.clipboard.read()
        const read = async (type: string) =>
          item.types.includes(type) ? (await item.getType(type)).text() : ''
        const text = await read('text/plain')
        const isPlain = isCopiedCells(await read('text/html'))
        // An empty cell that a grid copied has no text either.
        if (!text && !isPlain) return false
        const { done, not } = await pasteCells(table, text, { isPlain })
        if (done + not > 0) announce(locale.cellsPasted(done, not))
        return done > 0
      } catch {
        return false
      }
    },
    clear: async (target?: Target) => {
      if (!select(target)) return false
      const { done, not } = await clearCells(table)
      if (done + not > 0) announce(locale.cellsCleared(done, not))
      return done > 0
    },
  }
}
