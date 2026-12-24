'use client'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import { cellSelection } from '@/registry/components/shadcntable/features/cell-selection'
import { spanning } from '@/registry/components/shadcntable/features/spanning'
import { cellSelectionGrid } from '@/registry/components/shadcntable/grid/cell-selection'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

interface Sale {
  id: string
  region: string
  city: string
  date: Date
  total: number
}

const REGIONS = [
  { region: 'Europe', cities: ['Lisbon', 'Oslo', 'Ghent'] },
  { region: 'Africa', cities: ['Nairobi', 'Accra'] },
  { region: 'Asia', cities: ['Osaka', 'Hanoi', 'Busan'] },
]

const sales: Sale[] = REGIONS.flatMap(({ region, cities }) =>
  cities.map((city, index) => ({
    id: city,
    region,
    city,
    date: new Date(2026, index, 5 + city.length),
    total: city.length * 187.5 - index * 1200,
  })),
)
const getRowId = (sale: Sale) => sale.id

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const day = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium' })

const selectFeatures = dataTableFeatures(cellSelection)
const selectHelper = createDataTableColumnHelper<typeof selectFeatures, Sale>()

const selectColumns = selectHelper.columns([
  selectHelper.accessor('city', { header: 'City' }),
  selectHelper.accessor('region', { header: 'Region' }),
  selectHelper.accessor('date', {
    header: 'Date',
    cell: ({ getValue }) => day.format(getValue()),
  }),
  selectHelper.accessor('total', {
    header: 'Total',
    cell: ({ getValue }) => currency.format(getValue()),
  }),
])

export function CellSelectionDemo() {
  const table = useDataTable({
    features: selectFeatures,
    columns: selectColumns,
    data: sales,
    getRowId,
  })

  return <DataGrid table={table} grid={cellSelectionGrid} aria-label='Sales' />
}

const spanFeatures = dataTableFeatures(spanning)
const spanHelper = createDataTableColumnHelper<typeof spanFeatures, Sale>()

const spanColumns = spanHelper.columns([
  spanHelper.accessor('region', { header: 'Region', spanRows: true }),
  spanHelper.accessor('city', { header: 'City' }),
  spanHelper.accessor('total', {
    header: 'Total',
    cell: ({ getValue }) => currency.format(getValue()),
  }),
])

export function MergedCellsDemo() {
  const table = useDataTable({
    features: spanFeatures,
    columns: spanColumns,
    data: sales,
    getRowId,
  })

  return <DataTable table={table} />
}
