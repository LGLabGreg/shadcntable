'use client'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import {
  DataTableExpandAllButton,
  DataTableExpandCell,
  createExpandColumn,
} from '@/registry/components/shadcntable/data-table-expanding'
import { expanding } from '@/registry/components/shadcntable/features/expanding'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

type Person = { name: string; age: number; born: Date; reports?: Person[] }

const people: Person[] = [
  {
    name: 'Ada',
    age: 36,
    born: new Date(2000, 0, 1),
    reports: [{ name: 'Alan', age: 41, born: new Date(2002, 3, 4) }],
  },
  { name: 'Grace', age: 85, born: new Date(2001, 5, 9) },
]

const features = dataTableFeatures(expanding)
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const treeColumns = columnHelper.columns([
  columnHelper.accessor('name', {
    header: ({ table }) => (
      <>
        <DataTableExpandAllButton table={table} /> Name
      </>
    ),
    cell: ({ row, getValue }) => (
      <DataTableExpandCell row={row}>{getValue()}</DataTableExpandCell>
    ),
  }),
])

const detailColumns = columnHelper.columns([
  createExpandColumn<typeof features, Person>(),
  columnHelper.accessor('name', { header: 'Name' }),
])

const getReports = (person: Person) => person.reports
const canExpand = () => true

export function Example() {
  const tree = useDataTable({
    features,
    columns: treeColumns,
    data: people,
    getSubRows: getReports,
  })
  const detail = useDataTable({
    features,
    columns: detailColumns,
    data: people,
    getRowCanExpand: canExpand,
  })

  return (
    <>
      <DataTable table={tree} />
      <DataTable table={detail} renderDetail={(row) => `Age: ${row.original.age}`} />
    </>
  )
}
