'use client'

import { createAgent } from '@ui-sdk/react/agent'
import { useState } from 'react'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableAgent } from '@/registry/components/shadcntable/data-table-agent'
import { filtering } from '@/registry/components/shadcntable/features/filtering'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

type Client = { id: string; name: string; margin: number }

const clients: Client[] = [
  { id: 'a', name: 'Acme', margin: 0.2 },
  { id: 'b', name: 'Birch', margin: 0.4 },
]

const features = dataTableFeatures(filtering)
const columnHelper = createDataTableColumnHelper<typeof features, Client>()

const columns = columnHelper.columns([
  columnHelper.accessor('name', {
    header: 'Name',
    meta: { label: 'Name', filter: textFilter() },
  }),
  columnHelper.accessor('margin', { header: 'Margin' }),
])

export function Example() {
  const [answer, setAnswer] = useState('')
  const table = useDataTable({ features, columns, data: clients })

  // A model sends this step in your app.
  const ask = async () => {
    const steps = [{ ref: 'Clients', action: 'filter', args: ['name', 'birch'] }]
    setAnswer(JSON.stringify(await createAgent().act({ steps })))
  }

  return (
    <>
      <button type='button' onClick={() => void ask()}>
        Ask
      </button>
      <output>{answer}</output>
      <DataTableAgent
        table={table}
        aria-label='Clients'
        hiddenColumns={['margin']}
        can={{ read: false }}
      >
        <DataTable table={table} />
      </DataTableAgent>
    </>
  )
}
