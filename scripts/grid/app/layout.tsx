// Row heights, context menus, bulk actions, and cards on a narrow page, around a
// `DataTable` or, with `?grid`, a `DataGrid`.
import { Copy, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'

import { Button } from '@/components/ui/button'
import { ContextMenuItem, ContextMenuSeparator } from '@/components/ui/context-menu'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import { DataTableBulkActions } from '@/registry/components/shadcntable/data-table-bulk-actions'
import { DataTableCards } from '@/registry/components/shadcntable/data-table-cards'
import { DataTableContextMenu } from '@/registry/components/shadcntable/data-table-context-menu'
import { DataTableDensity } from '@/registry/components/shadcntable/data-table-density'
import { createExpandColumn } from '@/registry/components/shadcntable/data-table-expanding'
import { DataTableFilterDrawer } from '@/registry/components/shadcntable/data-table-filter-drawer'
import { createRowOrderColumn } from '@/registry/components/shadcntable/data-table-row-order'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import { textEditor } from '@/registry/components/shadcntable/editors/text-editor'
import { cellSelection } from '@/registry/components/shadcntable/features/cell-selection'
import { density } from '@/registry/components/shadcntable/features/density'
import { editing } from '@/registry/components/shadcntable/features/editing'
import { fullFeatures } from '@/registry/components/shadcntable/features/full'
import { grouping } from '@/registry/components/shadcntable/features/grouping'
import { dateRangeFilter } from '@/registry/components/shadcntable/filters/date-range-filter'
import { selectFilter } from '@/registry/components/shadcntable/filters/select-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import { cellEditingExtension } from '@/registry/components/shadcntable/grid/cell-editing'
import { cellSelectionExtension } from '@/registry/components/shadcntable/grid/cell-selection'
import { createGridPrimitive } from '@/registry/components/shadcntable/grid/primitive'
import type { Density } from '@/registry/components/shadcntable/lib/density'
import {
  createDataTableColumnHelper,
  dataTableFeatures,
} from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import '@/app/globals.css'

const params = new URLSearchParams(location.search)
const count = Number(params.get('count') ?? 30)

interface Task {
  id: string
  title: string
  status: string
  owner: string
  due: Date
  hours: number
}

const tasks = Array.from({ length: count }, (_, index): Task => ({
  id: `T-${index}`,
  title: `Task ${index}`,
  status: ['Open', 'Blocked', 'Done'][index % 3],
  owner: ['Ada', 'Grace'][index % 2],
  due: new Date(2026, index % 12, 10),
  hours: index * 1.5,
}))

const features = dataTableFeatures(
  fullFeatures,
  density,
  grouping,
  cellSelection,
  editing,
)
type Features = typeof features
const grid = createGridPrimitive(cellSelectionExtension, cellEditingExtension)
const helper = createDataTableColumnHelper<Features, Task>()

const createColumns = (setData: (data: Task[]) => void) =>
  helper.columns([
    ...(params.has('move')
      ? [createRowOrderColumn<Features, Task>({ onOrderChange: setData })]
      : []),
    createSelectionColumn<Features, Task>(),
    ...(params.has('detail') ? [createExpandColumn<Features, Task>()] : []),
    helper.accessor('title', {
      header: 'Title',
      meta: { label: 'Title', filter: textFilter(), editor: textEditor() },
      size: 160,
    }),
    helper.accessor('status', {
      header: 'Status',
      meta: { label: 'Status', filter: selectFilter() },
      size: 120,
    }),
    helper.accessor('owner', { header: 'Owner', size: 120 }),
    helper.accessor('due', {
      header: 'Due',
      cell: ({ getValue }) => getValue().toLocaleDateString('en-GB'),
      meta: { label: 'Due', filter: dateRangeFilter() },
      size: 120,
    }),
    helper.accessor('hours', { header: 'Hours', aggregationFn: 'sum', size: 100 }),
    helper.display({
      id: 'actions',
      header: () => <span className='sr-only'>Actions</span>,
      cell: ({ row }) => (
        <Button variant='ghost' size='sm'>
          Open {row.id}
        </Button>
      ),
      size: 120,
    }),
  ])

function Page() {
  const [data, setData] = useState(tasks)
  const [columns] = useState(() => createColumns(setData))
  const table = useDataTable({
    data,
    columns,
    features,
    getRowId: (task) => task.id,
    getRowCanExpand: params.has('detail') ? () => true : undefined,
    onCellsChange() {},
    initialState: {
      density: (params.get('density') as Density | null) ?? undefined,
      grouping: params.get('group')?.split(',') ?? [],
      pagination: { pageIndex: 0, pageSize: Number(params.get('page') ?? count) },
    },
  })
  useEffect(() => {
    Object.assign(window, { table })
  })
  const remove = (ids: string[]) => {
    setData((all) => all.filter(({ id }) => !ids.includes(id)))
    table.resetRowSelection(true)
  }
  const shared = {
    renderDetail: params.has('detail') ? () => <p>More about it</p> : undefined,
  }
  const view = params.has('grid') ? (
    <DataGrid
      table={table}
      grid={grid}
      aria-label='Tasks'
      className='max-h-100'
      {...shared}
    />
  ) : (
    <DataTable
      table={table}
      stickyHeader='table'
      className={params.has('scroll') ? 'max-h-100' : undefined}
      {...shared}
    />
  )

  return (
    <div className='space-y-3 p-4'>
      <h1>Tasks</h1>
      <div className='flex gap-2'>
        <DataTableFilterDrawer table={table} className='md:hidden' />
        <DataTableDensity table={table} />
      </div>
      <DataTableContextMenu
        table={table}
        renderItems={({ row, column }) =>
          row.id !== 'T-3' && (
            <>
              <ContextMenuItem
                onSelect={() => (window.chosen = `${row.id} ${column?.id}`)}
              >
                <Copy />
                Copy {row.id}
              </ContextMenuItem>
              <ContextMenuSeparator />
              <ContextMenuItem variant='destructive' onSelect={() => remove([row.id])}>
                <Trash2 />
                Delete
              </ContextMenuItem>
            </>
          )
        }
      >
        <DataTableCards table={table} aria-label='Tasks' {...shared}>
          {view}
        </DataTableCards>
      </DataTableContextMenu>
      <DataTableBulkActions table={table}>
        <Button
          variant='outline'
          size='sm'
          onClick={() => remove(Object.keys(table.state.rowSelection))}
        >
          Delete
        </Button>
      </DataTableBulkActions>
      <button type='button'>After</button>
    </div>
  )
}

declare global {
  interface Window {
    chosen: string
  }
}

document.documentElement.dir = params.get('dir') ?? 'ltr'
document.documentElement.classList.toggle('dark', params.has('dark'))
document.body.classList.add('bg-background', 'text-foreground')
createRoot(document.getElementById('root')!).render(<Page />)
