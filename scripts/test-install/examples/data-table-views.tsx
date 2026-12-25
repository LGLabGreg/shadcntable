'use client'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableColumnFilter } from '@/registry/components/shadcntable/data-table-column-filter'
import { DataTableViews } from '@/registry/components/shadcntable/data-table-views'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import type { ViewStorage } from '@/registry/components/shadcntable/lib/view-storage'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

type Person = { name: string; age: number; born: Date }

const people: Person[] = [
  { name: 'Ada', age: 36, born: new Date(2000, 0, 1) },
  { name: 'Grace', age: 85, born: new Date(2001, 5, 9) },
]

const features = dataTableFeatures(filtering)
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', {
    header: ({ column }) => <DataTableColumnFilter column={column} />,
    meta: { label: 'Name', filter: textFilter() },
  }),
])

let saved: Awaited<ReturnType<ViewStorage['load']>> = []
const sharedViews: ViewStorage = {
  load: () => Promise.resolve(saved),
  save: async (views) => {
    saved = await Promise.resolve(views)
  },
}

export function Example() {
  const table = useDataTable({ features, columns, data: people })

  return (
    <>
      <DataTableViews table={table} storage='people' />
      <DataTableViews table={table} storage={sharedViews} />
      <DataTable table={table} />
    </>
  )
}
