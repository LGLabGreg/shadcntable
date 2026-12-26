// Rows from a pretend server with a plain promise, in a `DataTable` or, with `?grid`,
// a `DataGrid`. `?paging` is `page`, `cursor` or `infinite`.
import { useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'

import { DataGrid } from '@/registry/components/shadcntable/data-grid'
import { DataTable } from '@/registry/components/shadcntable/data-table'
import {
  DataTableFullHeader,
  DataTableFullToolbar,
} from '@/registry/components/shadcntable/data-table-full'
import { DataTablePagination } from '@/registry/components/shadcntable/data-table-pagination'
import {
  type FullFeatures,
  fullFeatures,
} from '@/registry/components/shadcntable/features/full'
import { createDataTableColumnHelper } from '@/registry/components/shadcntable/lib/features'
import type {
  ServerCursorRequest,
  ServerPageRequest,
  ServerResponse,
} from '@/registry/components/shadcntable/lib/server-request'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import { useServerTable } from '@/registry/components/shadcntable/use-server-table'
import '@/app/globals.css'

const params = new URLSearchParams(location.search)
const count = Number(params.get('count') ?? 200)
const delay = Number(params.get('delay') ?? 100)
const paging = params.get('paging') ?? 'infinite'

interface Item {
  id: string
  name: string
  amount: number
}

const items = Array.from({ length: count }, (_, index): Item => ({
  id: `I-${index}`,
  name: `Item ${index}`,
  amount: (index * 37) % 1000,
}))

window.requests = []
window.failing = params.has('fail')

async function fetchItems(
  request: ServerPageRequest | ServerCursorRequest,
): Promise<ServerResponse<Item>> {
  window.requests.push(request)
  await new Promise((resolve) => setTimeout(resolve, delay))
  if (window.failing) throw new Error('The server is down')
  const { sort, search, pageSize } = request
  const matches = items.filter(({ name }) => name.includes(search))
  if (sort[0]) {
    matches.sort((a, b) => (sort[0].desc ? b.amount - a.amount : a.amount - b.amount))
  }
  const start = 'page' in request ? (request.page - 1) * pageSize : Number(request.cursor)
  const end = start + pageSize
  return {
    rows: matches.slice(start, end),
    rowCount: params.has('unknown') ? undefined : matches.length,
    nextCursor: end < matches.length ? String(end) : null,
  }
}

const helper = createDataTableColumnHelper<FullFeatures, Item>()
const wide = params.has('wide') ? 600 : 200
const columns = helper.columns([
  helper.accessor('id', { header: 'Id', size: 100 }),
  helper.accessor('name', { header: 'Name', size: wide }),
  helper.accessor('amount', {
    header: ({ column }) => <DataTableFullHeader column={column} title='Amount' />,
    size: 160,
  }),
])

interface Result {
  request: ServerPageRequest | ServerCursorRequest
  pages: ServerResponse<Item>[]
  rows: Item[]
}

function useItems(request: ServerPageRequest | ServerCursorRequest) {
  const [result, setResult] = useState<Result>()
  const [failed, setFailed] = useState<object>()
  const [failedMore, setFailedMore] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)

  const load = useCallback(() => {
    let isCurrent = true
    fetchItems(request).then(
      (page) => {
        if (!isCurrent) return
        setResult({ request, pages: [page], rows: page.rows })
        setFailed(undefined)
        setFailedMore(false)
      },
      () => isCurrent && setFailed(request),
    )
    return () => {
      isCurrent = false
    }
  }, [request])
  useEffect(load, [load])

  const isCurrent = result?.request === request
  return {
    result,
    isCurrent,
    error: failed === request,
    isFetching: !isCurrent && failed !== request,
    isLoadingMore,
    failedMore,
    retry: () => {
      setFailed(undefined)
      load()
    },
    loadMore: async () => {
      const cursor = result?.pages.at(-1)?.nextCursor
      if (!result || cursor == null) return
      setIsLoadingMore(true)
      setFailedMore(false)
      try {
        const page = await fetchItems({ ...request, cursor })
        setResult({
          ...result,
          pages: [...result.pages, page],
          rows: [...result.rows, ...page.rows],
        })
      } catch {
        setFailedMore(true)
      }
      setIsLoadingMore(false)
    },
  }
}

const isInfinite = paging === 'infinite'
const options = {
  columns,
  initialState: { pageSize: Number(params.get('size') ?? 20) },
}

function usePaging() {
  const byPage = useServerTable(options)
  const byCursor = useServerTable({ ...options, paging: 'cursor' })
  const items = useItems(paging === 'page' ? byPage.request : byCursor.request)
  const last = items.result?.pages.at(-1)
  const response = items.result && { ...last, rows: items.result.rows }
  return {
    items,
    hasMore: last?.nextCursor != null,
    tableOptions:
      paging === 'page'
        ? byPage.getTableOptions(response)
        : byCursor.getTableOptions(response, !items.isCurrent),
  }
}

function Page() {
  const { items, hasMore, tableOptions } = usePaging()
  const table = useDataTable({
    features: fullFeatures,
    columns,
    getRowId: (item) => item.id,
    ...tableOptions,
  })
  useEffect(() => {
    window.table = table
  })

  const states = {
    isLoading: !items.result && items.isFetching,
    isFetching: items.isFetching,
    error: items.error,
    onRetry: items.retry,
    infiniteScroll: isInfinite
      ? {
          hasMore,
          isLoading: items.isLoadingMore,
          error: items.failedMore,
          onLoadMore: items.loadMore,
        }
      : undefined,
  }
  const height = params.has('page') ? undefined : 'h-100'

  return (
    <div className='space-y-4 p-4' style={{ width: Number(params.get('width') ?? 700) }}>
      <h1>Items</h1>
      <DataTableFullToolbar table={table} />
      {params.has('grid') ? (
        <DataGrid table={table} aria-label='Items' className={height} {...states} />
      ) : (
        <DataTable
          table={table}
          stickyHeader={height && 'table'}
          className={height}
          {...states}
        />
      )}
      {!isInfinite && <DataTablePagination table={table} />}
      <button type='button'>After</button>
    </div>
  )
}

declare global {
  interface Window {
    requests: object[]
    failing: boolean
  }
}

document.documentElement.dir = params.get('dir') ?? 'ltr'
document.documentElement.classList.toggle('dark', params.has('dark'))
document.body.classList.add('bg-background', 'text-foreground')
createRoot(document.getElementById('root')!).render(<Page />)
