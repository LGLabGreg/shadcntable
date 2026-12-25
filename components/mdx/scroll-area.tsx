import { cn } from '@/lib/utils'

/** Scrolls what is too wide for the page, also with the arrow keys. */
export function ScrollArea({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      role='group'
      aria-label='Table'
      // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      tabIndex={0}
      className={cn('overflow-x-auto', className)}
      {...props}
    />
  )
}
