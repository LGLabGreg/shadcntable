import { usePageLocale } from './locale'

/** How many rows match an option. Shows nothing without the `faceting` feature. */
export function FilterCount({ count }: { count: number | undefined }) {
  const pageLocale = usePageLocale()
  if (count === undefined) return null
  return (
    <span className='flex-1 ps-2 text-end text-xs text-muted-foreground tabular-nums'>
      {' '}
      {count.toLocaleString(pageLocale)}
    </span>
  )
}
