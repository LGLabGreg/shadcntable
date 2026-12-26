'use client'

import { MoreHorizontal } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Label } from '@/components/ui/label'

import { type Person, demoPeople } from '@/lib/demo-people'

import { DataTable } from '@/registry/components/shadcntable/data-table'
import {
  DataTableFullHeader,
  DataTableFullToolbar,
} from '@/registry/components/shadcntable/data-table-full'
import { DataTablePagination } from '@/registry/components/shadcntable/data-table-pagination'
import { createSelectionColumn } from '@/registry/components/shadcntable/data-table-selection-column'
import {
  type FullFeatures,
  fullFeatures,
} from '@/registry/components/shadcntable/features/full'
import { dateRangeFilter } from '@/registry/components/shadcntable/filters/date-range-filter'
import { multiSelectFilter } from '@/registry/components/shadcntable/filters/multi-select-filter'
import { numberRangeFilter } from '@/registry/components/shadcntable/filters/number-range-filter'
import { textFilter } from '@/registry/components/shadcntable/filters/text-filter'
import { createDataTableColumnHelper } from '@/registry/components/shadcntable/lib/features'
import {
  type FilterComponentProps,
  defineFilter,
} from '@/registry/components/shadcntable/lib/filter'
import { useDataTable } from '@/registry/components/shadcntable/use-data-table'

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const dateFormat = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeZone: 'UTC',
})

function AdultsCheckbox({ value, onChange }: FilterComponentProps<boolean>) {
  return (
    <div className='flex items-center gap-2'>
      <Checkbox
        id='adults-only'
        checked={value === true}
        onCheckedChange={(checked) => onChange(checked === true || undefined)}
      />
      <Label htmlFor='adults-only' className='font-normal'>
        Adults only (18+)
      </Label>
    </div>
  )
}

const adultsFilter = defineFilter(
  {
    variant: 'adults',
    component: AdultsCheckbox,
    filterFn: (row, columnId, adultsOnly: boolean) =>
      !adultsOnly || row.getValue<number>(columnId) >= 18,
  },
  { title: 'Age' },
)

const columnHelper = createDataTableColumnHelper<FullFeatures, Person>()

const columns = columnHelper.columns([
  createSelectionColumn<FullFeatures, Person>(),
  columnHelper.accessor('firstName', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: {
      label: 'First name',
      filter: textFilter({ placeholder: 'Filter first names...' }),
    },
    size: 146,
  }),
  columnHelper.accessor('lastName', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: {
      label: 'Last name',
      filter: textFilter({ placeholder: 'Filter last names...' }),
    },
    size: 146,
  }),
  columnHelper.accessor('age', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Age', filter: adultsFilter },
    size: 104,
  }),
  columnHelper.accessor('dob', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => dateFormat.format(getValue()),
    meta: {
      label: 'Date of birth',
      filter: dateRangeFilter({ title: 'Date of birth' }),
    },
    size: 160,
  }),
  columnHelper.accessor('email', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    meta: { label: 'Email', filter: textFilter() },
    size: 216,
  }),
  columnHelper.accessor('progress', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => `${getValue()}%`,
    meta: {
      label: 'Progress',
      filter: numberRangeFilter({ title: 'Progress (%)' }),
    },
    size: 138,
  }),
  columnHelper.accessor('status', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => <span className='capitalize'>{getValue()}</span>,
    meta: {
      label: 'Status',
      filter: multiSelectFilter({
        title: 'Status',
        options: [
          { label: 'Relationship', value: 'relationship' },
          { label: 'Complicated', value: 'complicated' },
          { label: 'Single', value: 'single' },
        ],
      }),
    },
    size: 122,
  }),
  columnHelper.accessor('salary', {
    header: ({ column }) => <DataTableFullHeader column={column} />,
    cell: ({ getValue }) => currency.format(getValue()),
    meta: {
      label: 'Salary',
      filter: numberRangeFilter({ title: 'Salary' }),
    },
    size: 118,
  }),
  columnHelper.display({
    id: 'actions',
    size: 48,
    maxSize: 48,
    header: () => <span className='sr-only'>Actions</span>,
    cell: ({ row }) => (
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant='ghost' size='icon-sm' />}>
          <span className='sr-only'>Open menu</span>
          <MoreHorizontal />
        </DropdownMenuTrigger>
        <DropdownMenuContent align='end'>
          <DropdownMenuGroup>
            <DropdownMenuLabel>Actions</DropdownMenuLabel>
            <DropdownMenuItem
              onSelect={() =>
                void navigator.clipboard.writeText(
                  `${row.original.firstName} ${row.original.lastName}`,
                )
              }
            >
              Copy name
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => void navigator.clipboard.writeText(row.original.email)}
            >
              Copy email
            </DropdownMenuItem>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    ),
  }),
])

export function TableDemo() {
  const table = useDataTable({ features: fullFeatures, columns, data: demoPeople })

  return (
    <div className='space-y-4'>
      <DataTableFullToolbar table={table} />
      <DataTable table={table} />
      <DataTablePagination table={table} />
    </div>
  )
}
