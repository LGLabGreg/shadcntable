import Link from '@/components/link'

interface Feature {
  title: string
  text: string
  links: [label: string, page: string][]
}

const features: Feature[] = [
  {
    title: 'Sort, search and filter',
    text: 'Filters for text, options, numbers, dates and yes or no, with rules such as "is not". Search can forgive typing mistakes.',
    links: [
      ['Sorting', 'components/sorting'],
      ['Search', 'components/search'],
      ['Filters', 'components/filters'],
      ['Filter bar', 'components/filter-bar'],
    ],
  },
  {
    title: 'Arrange columns and rows',
    text: 'People resize, pin, hide and move columns, by drag or with the keyboard. The table can remember it.',
    links: [
      ['Column sizing', 'components/column-sizing'],
      ['Column pinning', 'components/column-pinning'],
      ['Column order', 'components/column-order'],
      ['Row order', 'components/row-order'],
    ],
  },
  {
    title: 'Edit like in a spreadsheet',
    text: 'The data grid moves by arrow keys, copies cells to Excel, and pastes or fills many at once, with undo.',
    links: [
      ['Data grid', 'components/data-grid'],
      ['Cell editing', 'components/cell-editing'],
      ['Paste and fill', 'components/range-editing'],
    ],
  },
  {
    title: 'Group, total and pivot',
    text: 'Put rows in groups with their totals, show nested data as a tree, or build a pivot table by drag.',
    links: [
      ['Grouping', 'components/grouping'],
      ['Totals', 'components/totals'],
      ['Tree data', 'components/expanding-rows'],
      ['Pivot tables', 'components/pivot-tables'],
    ],
  },
  {
    title: 'Load rows from a server',
    text: 'One typed request has the sorting, filters, search and page, for any backend. It also does infinite scroll.',
    links: [
      ['Server mode', 'guides/server-mode'],
      ['Pagination', 'components/pagination'],
      ['Shareable links', 'components/shareable-links'],
    ],
  },
  {
    title: 'Save, export and select',
    text: 'Keep a view under a name, act on the selected rows, and save them as a CSV or Excel file.',
    links: [
      ['Saved views', 'components/saved-views'],
      ['Export', 'components/export'],
      ['Row selection', 'components/row-selection'],
      ['Bulk actions', 'components/bulk-actions'],
    ],
  },
]

const LINK = 'text-foreground underline underline-offset-4'

export function FeatureList() {
  return (
    <section className='mx-auto max-w-6xl pt-16 md:pt-24'>
      <h2 className='text-center text-2xl font-semibold tracking-tight text-balance md:text-3xl'>
        Pick the features your table needs
      </h2>
      <p className='mx-auto mt-3 max-w-2xl text-center text-balance text-muted-foreground'>
        TanStack Table handles the data, UI SDK handles the keyboard, menus and editing,
        and your shadcn theme gives it its look.{' '}
        <Link className={LINK} href='/docs/guides/ui-sdk-data-table'>
          How they fit together
        </Link>
      </p>
      <ul className='mt-10 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3'>
        {features.map(({ title, text, links }) => (
          <li key={title}>
            <h3 className='font-semibold'>{title}</h3>
            <p className='mt-1 text-sm text-muted-foreground'>{text}</p>
            <ul className='mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm'>
              {links.map(([label, page]) => (
                <li key={page}>
                  <Link className={LINK} href={`/docs/${page}`}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  )
}
