import type { ComponentProps } from 'react'

import { cn } from '@/lib/utils'

/** Lays out the controls above a table, such as search and view options. */
export function DataTableToolbar({ className, ...props }: ComponentProps<'div'>) {
  return <div className={cn('flex flex-wrap items-center gap-2', className)} {...props} />
}
