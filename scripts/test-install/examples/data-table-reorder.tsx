'use client'

import { useState } from 'react'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { ReorderHandle } from '@/registry/components/shadcntable/lib/reorder'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

type Person = { name: string; age: number; born: Date }

const people: Person[] = [
  { name: 'Ada', age: 36, born: new Date(2000, 0, 1) },
  { name: 'Grace', age: 85, born: new Date(2001, 5, 9) },
]

const features = dataTableFeatures()
const columnHelper = createDataTableColumnHelper<typeof features, Person>()

// Two rows, so a move always swaps them.
const createColumns = (swap: () => void) =>
  columnHelper.columns([
    columnHelper.accessor('name', {
      header: 'Name',
      cell: ({ row, table, getValue }) => (
        <>
          <ReorderHandle
            axis='y'
            label={`Move ${getValue()}`}
            getPlaces={() => ({
              places: table.getRowModel().rows.map(({ id }) => [id]),
              index: row.index,
            })}
            onMove={swap}
          />
          {getValue()}
        </>
      ),
    }),
  ])

export function Example() {
  const [data, setData] = useState(people)
  const [columns] = useState(() =>
    createColumns(() => setData((old) => old.toReversed())),
  )
  const table = useDataTable({
    features,
    columns,
    data,
    getRowId: (person) => person.name,
  })

  return <DataTable table={table} />
}
