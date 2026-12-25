'use client'

import type { RowData } from '@tanstack/react-table'
import { Rows3 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

import { cn } from '@/lib/utils'

import { type Density, type DensityFeatures, densityLocale } from './features/density'
import { DENSITIES, getDensity } from './lib/density'
import { narrowFeatures } from './lib/features'
import { useLocale } from './lib/locale'
import type { DataTableInstance } from './lib/types'

interface DataTableDensityProps<
  TFeatures extends DensityFeatures,
  TData extends RowData,
> {
  table: DataTableInstance<TFeatures, TData>
}

/** The row heights as items for a menu, such as `DataTableViewOptions`. */
export function DataTableDensityItems<
  TFeatures extends DensityFeatures,
  TData extends RowData,
>(props: DataTableDensityProps<TFeatures, TData>) {
  'use no memo'
  const table = narrowFeatures<DataTableInstance<DensityFeatures, RowData>>(props.table)
  const locale = useLocale(densityLocale)
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>{locale.density}</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={getDensity(table)}
        onValueChange={(density) => table.setDensity(density as Density)}
      >
        {DENSITIES.map((density) => (
          <DropdownMenuRadioItem
            key={density}
            value={density}
            className='pointer-coarse:py-2.5'
          >
            {locale[density]}
          </DropdownMenuRadioItem>
        ))}
      </DropdownMenuRadioGroup>
    </DropdownMenuGroup>
  )
}

/** A button for a toolbar that changes the height of the rows. */
export function DataTableDensity<
  TFeatures extends DensityFeatures,
  TData extends RowData,
>({
  table,
  className,
}: DataTableDensityProps<TFeatures, TData> & { className?: string }) {
  'use no memo'
  const locale = useLocale(densityLocale)
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant='outline'
            size='icon-sm'
            aria-label={locale.density}
            className={cn('pointer-coarse:size-10', className)}
          />
        }
      >
        <Rows3 />
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        <DataTableDensityItems table={table} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
