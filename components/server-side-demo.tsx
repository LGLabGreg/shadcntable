'use client'

import {
  type InfiniteData,
  QueryClient,
  QueryClientProvider,
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
} from '@tanstack/react-query'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'

import { type User, fetchUsers, fetchUsersAfter, setServerDown } from '@/lib/demo-server'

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
import { dateRangeFilter } from '@/registry/components/shadcntable/filters/date-range-filter'
import { multiSelectFilter } from '@/registry/components/shadcntable/filters/multi-select-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import { createDataTableColumnHelper } from '@/registry/components/shadcntable/lib/features'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'
import { useServerTable } from '@/registry/components/shadcntable/use-server-table'

const helper = createDataTableColumnHelper<FullFeatures, User>()
const formatDate = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' })
const statuses = ['active', 'invited', 'suspended'].map((value) => ({
  value,
  label: value[0].toUpperCase() + value.slice(1),
}))

const columns = helper.columns([
  helper.accessor('name', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Name', filter: textFilter() },
    size: 180,
  }),
  helper.accessor('email', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Email' },
    size: 260,
  }),
  helper.accessor('status', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => statuses.find(({ value }) => value === getValue())?.label,
    meta: { label: 'Status', filter: multiSelectFilter({ options: statuses }) },
    size: 140,
  }),
  helper.accessor('createdAt', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => formatDate.format(new Date(getValue())),
    meta: { label: 'Joined', filter: dateRangeFilter() },
    size: 160,
  }),
])
const getRowId = (user: User) => user.id

function PageDemo() {
  const { request, getTableOptions } = useServerTable({ columns })
  const query = useQuery({
    queryKey: ['users', request],
    queryFn: () => fetchUsers(request),
    placeholderData: keepPreviousData,
  })
  const table = useDataTable({
    features: fullFeatures,
    columns,
    getRowId,
    ...getTableOptions(query.data),
  })

  return (
    <div className='space-y-4'>
      <DataTableFullToolbar table={table} />
      <DataTable
        table={table}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.isError}
        onRetry={query.refetch}
      />
      <DataTablePagination table={table} />
    </div>
  )
}

function CursorDemo() {
  const { request, getTableOptions } = useServerTable({ columns, paging: 'cursor' })
  const query = useQuery({
    queryKey: ['users', request],
    queryFn: () => fetchUsersAfter(request),
    placeholderData: keepPreviousData,
  })
  const table = useDataTable({
    features: fullFeatures,
    columns,
    getRowId,
    ...getTableOptions(query.data, query.isPlaceholderData),
  })

  return (
    <div className='space-y-4'>
      <DataTableFullToolbar table={table} />
      <DataTable
        table={table}
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.isError}
        onRetry={query.refetch}
      />
      <DataTablePagination table={table} />
    </div>
  )
}

type UsersPage = Awaited<ReturnType<typeof fetchUsers>>

const joinPages = ({ pages }: InfiniteData<UsersPage>) => ({
  rows: pages.flatMap(({ rows }) => rows),
  rowCount: pages[0].rowCount,
})

function InfiniteDemo() {
  const { request, getTableOptions } = useServerTable({
    columns,
    initialState: { pageSize: 25 },
  })
  const query = useInfiniteQuery({
    queryKey: ['users', 'infinite', request],
    queryFn: ({ pageParam }) => fetchUsers({ ...request, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: ({ rowCount }, pages) =>
      pages.length * request.pageSize < rowCount ? pages.length + 1 : undefined,
    placeholderData: keepPreviousData,
    select: joinPages,
  })
  const table = useDataTable({
    features: fullFeatures,
    columns,
    getRowId,
    ...getTableOptions(query.data),
  })

  return (
    <div className='space-y-4'>
      <DataTableFullToolbar table={table} />
      <DataGrid
        table={table}
        aria-label='Users'
        className='h-100'
        isLoading={query.isLoading}
        isFetching={query.isFetching}
        error={query.isError}
        onRetry={query.refetch}
        infiniteScroll={{
          hasMore: query.hasNextPage,
          isLoading: query.isFetchingNextPage,
          error: query.isFetchNextPageError,
          onLoadMore: query.fetchNextPage,
        }}
      />
    </div>
  )
}

const DEMOS = [
  { name: 'Page numbers', Demo: PageDemo },
  { name: 'Cursor', Demo: CursorDemo },
  { name: 'Infinite scroll', Demo: InfiniteDemo },
]

export function ServerSideDemo() {
  const [queryClient] = useState(
    // Without retries, so that an error shows right away.
    () => new QueryClient({ defaultOptions: { queries: { retry: false } } }),
  )
  const [active, setActive] = useState(DEMOS[0])

  return (
    <QueryClientProvider client={queryClient}>
      <div className='mb-6 flex flex-wrap items-center gap-2'>
        {DEMOS.map((demo) => (
          <Button
            key={demo.name}
            variant={demo === active ? 'secondary' : 'ghost'}
            size='sm'
            aria-pressed={demo === active}
            onClick={() => setActive(demo)}
          >
            {demo.name}
          </Button>
        ))}
        <Label className='ms-auto'>
          <Checkbox onCheckedChange={(checked) => setServerDown(checked === true)} />
          Fail requests
        </Label>
        <Button
          variant='outline'
          size='sm'
          onClick={() => queryClient.refetchQueries({ type: 'active' })}
        >
          Refresh
        </Button>
      </div>
      <active.Demo />
    </QueryClientProvider>
  )
}
