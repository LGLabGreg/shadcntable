// The demo of the docs. `bulk` shows a table with the bar for selected rows instead.
import { createAgent } from '@ui-sdk/react/agent'
import { createRoot } from 'react-dom/client'

import { AgentDemo } from '@/components/agent-demo'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableAgent } from '@/registry/components/shadcntable/data-table-agent'
import { DataTableBulkActions } from '@/registry/components/shadcntable/data-table-bulk-actions'
import { selection } from '@/registry/components/shadcntable/features/selection'
import { sorting } from '@/registry/components/shadcntable/features/sorting'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import '@/app/globals.css'

const params = new URLSearchParams(location.search)

interface Item {
  id: string
  name: string
}

const items = Array.from({ length: 60 }, (_, index): Item => ({
  id: `I-${index}`,
  name: `Item ${index}`,
}))
const features = dataTableFeatures(selection, sorting)
const helper = createDataTableColumnHelper<typeof features, Item>()
const columns = helper.columns([
  helper.accessor('id', { header: 'Id' }),
  helper.accessor('name', { header: 'Name' }),
])

function BulkPage() {
  const table = useDataTable({
    data: items,
    columns,
    features,
    getRowId: ({ id }) => id,
    initialState: { rowSelection: { 'I-1': true } },
  })
  return (
    <DataTableAgent table={table} aria-label='Items'>
      <DataTable table={table} />
      <DataTableBulkActions table={table} />
    </DataTableAgent>
  )
}

declare global {
  interface Window {
    agentStep: (ref: string, action: string, ...args: unknown[]) => Promise<object>
  }
}

const agent = createAgent()
window.agentStep = (ref, action, ...args) => agent.act({ steps: [{ ref, action, args }] })
document.documentElement.dir = params.get('dir') ?? 'ltr'
document.documentElement.classList.toggle('dark', params.has('dark'))
document.body.classList.add('bg-background', 'text-foreground')
createRoot(document.getElementById('root')!).render(
  <div className='p-4' style={{ width: params.get('width') ?? undefined }}>
    <h1>Agent</h1>
    {params.has('bulk') ? <BulkPage /> : <AgentDemo />}
  </div>,
)
