import { act, screen } from '@testing-library/react'
import { type CellRange, createCellRange } from '@ui-sdk/core'
import { expect, it } from 'vitest'

import { type Product, products } from './harness'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import {
  type GridExtension,
  createGridPrimitive,
} from '@/registry/components/shadcntable/grid/primitive'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import { render } from '@/vitest.utils'

interface RangeState {
  range: CellRange | null
}

// What a later feature will look like: one file, and no change to the grid.
const cellRanges: GridExtension<RangeState> = {
  state: { range: null },
  setup({ context, focus, model, positionOf }) {
    const range = createCellRange(context, {
      key: 'range',
      grid: focus,
      rows: () => model().totalRows,
      cols: () => model().columnIds.length,
    })
    return {
      onKeyDown: (event) => event.shiftKey && range.keydown(event),
      attrs(state, place) {
        const position = positionOf(place)
        return position ? range.cellAttrs(state, position) : {}
      },
    }
  },
}

const features = dataTableFeatures()
const helper = createDataTableColumnHelper<typeof features, Product>()
const columns = helper.columns([
  helper.accessor('name', { header: 'Name' }),
  helper.accessor('category', { header: 'Category' }),
])
const grid = createGridPrimitive(cellRanges)

function Example() {
  const table = useDataTable({ features, columns, data: products })
  return <DataGrid aria-label='Products' table={table} grid={grid} />
}

it('takes a UI SDK behavior as an extension', async () => {
  const { user } = render(<Example />)
  act(() => screen.getByRole('gridcell', { name: 'Laptop Pro' }).focus())

  await user.keyboard('{Shift>}{ArrowDown}{ArrowRight}{/Shift}')
  const selected = [...document.querySelectorAll('[data-selected]')]
  expect(selected.map((cell) => cell.textContent)).toEqual([
    'Laptop Pro',
    'Electronics',
    'Wireless Mouse',
    'Electronics',
  ])
})
