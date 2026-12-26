'use client'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableColumnFilter } from '@/registry/components/shadcntable/data-table-column-filter'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import { numberRangeFilter } from '@/registry/components/shadcntable/filters/number-range-filter'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

type Person = { name: string; age: number; born: Date }

const people: Person[] = [
  { name: 'Ada', age: 36, born: new Date(2000, 0, 1) },
  { name: 'Grace', age: 85, born: new Date(2001, 5, 9) },
]

const features = dataTableFeatures(filtering)
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', { header: 'Name' }),
  columnHelper.accessor('age', {
    header: ({ column }) => <DataTableColumnFilter column={column} />,
    meta: { label: 'Age', filter: numberRangeFilter({ title: 'Age' }) },
  }),
])

export function Example() {
  const table = useDataTable({ features, columns, data: people })

  return (
    <>
      <DataTable table={table} />
    </>
  )
}
