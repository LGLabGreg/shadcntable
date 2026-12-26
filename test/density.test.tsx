import { act, screen } from '@testing-library/react'
import { useLayoutEffect } from 'react'
import { beforeEach, describe, expect, it } from 'vitest'

import { type Product, products } from './harness'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableDensity } from '@/registry/components/shadcntable/data-table-density'
import { DataTableViews } from '@/registry/components/shadcntable/data-table-views'
import { type Density, density } from '@/registry/components/shadcntable/features/density'
import { sorting } from '@/registry/components/shadcntable/features/sorting'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { readTableState } from '@/registry/components/shadcntable/lib/table-state'
import type { DataTableInstance } from '@/registry/components/shadcntable/lib/types'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import { render } from '@/vitest.utils'

const features = dataTableFeatures(density, sorting)
type Features = typeof features
const helper = createDataTableColumnHelper<Features, Product>()
const columns = helper.columns([helper.accessor('name', { header: 'Name' })])
const many = Array.from({ length: 1000 }, (_, index): Product => ({
  ...products[0],
  id: String(index),
  name: `Product ${index}`,
}))

let table: DataTableInstance<Features, Product>

interface ProductsProps {
  grid?: boolean
  data?: Product[]
  initial?: Density
}

function Products({ grid = false, data = products, initial }: ProductsProps) {
  'use no memo'
  const instance = useDataTable({
    features,
    columns,
    data,
    initialState: { density: initial },
  })
  useLayoutEffect(() => {
    table = instance
  }, [instance])
  return (
    <>
      <DataTableDensity table={instance} />
      <DataTableViews table={instance} storage='density' />
      {grid ? (
        <DataGrid table={instance} aria-label='Products' />
      ) : (
        <DataTable table={instance} />
      )}
    </>
  )
}

const root = () =>
  document.querySelector<HTMLElement>('[data-slot=data-table], [role=grid]')!
const getPadding = () => root().style.getPropertyValue('--row-padding')

describe('density', () => {
  beforeEach(() => localStorage.clear())

  it.each([
    ['DataTable', false],
    ['DataGrid', true],
  ])('changes the rows of a %s from the menu', async (_name, grid) => {
    const { user } = render(<Products grid={grid} />)
    expect(getPadding()).toBe('0.5rem')
    await user.click(screen.getByRole('button', { name: 'Row height' }))
    expect(screen.getByRole('menuitemradio', { name: 'Normal' })).toBeChecked()
    await user.click(screen.getByRole('menuitemradio', { name: 'Compact' }))
    expect(table.state.density).toBe('compact')
    expect(getPadding()).toBe('0.25rem')
    act(() => table.setDensity('roomy'))
    expect(getPadding()).toBe('1rem')
  })

  it('leaves the padding of the cells alone at the normal height', () => {
    render(<Products />)
    const cell = screen.getByRole('cell', { name: 'Laptop Pro' })
    expect(cell).not.toHaveClass('py-(--row-padding)')
    act(() => table.setDensity('compact'))
    expect(cell).toHaveClass('py-(--row-padding)')
  })

  it.each([
    ['compact', 32],
    ['normal', 40],
    ['roomy', 52],
  ] as const)('gives %s virtual rows a height of %s pixels', (initial, height) => {
    render(<Products grid data={many} initial={initial} />)
    const body = document.querySelector<HTMLElement>('[data-slot=data-grid-body]')!
    expect(body.style.height).toBe(`${height * many.length}px`)
  })

  it('is part of a saved view', async () => {
    const { user } = render(<Products />)
    act(() => table.setDensity('compact'))
    expect(readTableState(table)).toMatchObject({ density: 'compact' })
    await user.click(screen.getByRole('button', { name: 'Views' }))
    await user.type(await screen.findByRole('textbox'), 'Small{Enter}')
    act(() => table.setDensity('roomy'))
    await user.click(screen.getByRole('button', { name: 'Small' }))
    expect(table.state.density).toBe('compact')
  })

  it('reads a height it does not know as the normal one', async () => {
    localStorage.setItem(
      'shadcntable:views:density',
      JSON.stringify([{ name: 'Odd', state: { density: 'huge' } }]),
    )
    render(<Products />)
    // The button has the name of the view that the table shows.
    expect(await screen.findByRole('button', { name: 'Odd' })).toBeInTheDocument()
    act(() => table.setDensity('roomy'))
    expect(screen.getByRole('button', { name: 'Views' })).toBeInTheDocument()
  })
})
