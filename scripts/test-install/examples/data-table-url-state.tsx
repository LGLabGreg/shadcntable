'use client'

import { NuqsAdapter } from 'nuqs/adapters/react'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableColumnFilter } from '@/registry/components/shadcntable/data-table-column-filter'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import { useTableUrlState } from '@/registry/components/shadcntable/use-table-url-state'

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

function People() {
  const table = useDataTable({
    features,
    columns,
    data: people,
    ...useTableUrlState({ columns }),
  })

  return <DataTable table={table} />
}

/** This adapter works in any React app. */
export function Example() {
  return (
    <NuqsAdapter>
      <People />
    </NuqsAdapter>
  )
}
