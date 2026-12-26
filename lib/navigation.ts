export interface NavigationItem {
  title: string
  href: string
  target?: string
}

/** The sidebar of the docs. `test/site.test.ts` checks that every page is in it. */
export const navigation: Array<{ title: string; items: NavigationItem[] }> = [
  {
    title: 'Getting Started',
    items: [
      { title: 'Installation', href: '/docs/getting-started/installation' },
      { title: 'Quick Start', href: '/docs/getting-started/quick-start' },
      { title: 'Coding Agents', href: '/docs/getting-started/coding-agents' },
    ],
  },
  {
    title: 'Guides',
    items: [
      { title: 'Server Mode', href: '/docs/guides/server-mode' },
      { title: 'Speed', href: '/docs/guides/speed' },
      { title: 'Accessibility', href: '/docs/guides/accessibility' },
      { title: 'Moving from 0.3', href: '/docs/guides/moving-from-0-3' },
    ],
  },
  {
    title: 'Components',
    items: [
      { title: 'DataTable', href: '/docs/components/data-table' },
      { title: 'DataGrid', href: '/docs/components/data-grid' },
      { title: 'Sorting', href: '/docs/components/sorting' },
      { title: 'Search', href: '/docs/components/search' },
      { title: 'Fuzzy Search', href: '/docs/components/fuzzy-search' },
      { title: 'Pagination', href: '/docs/components/pagination' },
      { title: 'Row Selection', href: '/docs/components/row-selection' },
      { title: 'Bulk Actions', href: '/docs/components/bulk-actions' },
      { title: 'Filters', href: '/docs/components/filters' },
      { title: 'Filter Bar', href: '/docs/components/filter-bar' },
      { title: 'Filter Drawer', href: '/docs/components/filter-drawer' },
      { title: 'Filter Counts', href: '/docs/components/filter-counts' },
      { title: 'Column Visibility', href: '/docs/components/column-visibility' },
      { title: 'Column Sizing', href: '/docs/components/column-sizing' },
      { title: 'Column Pinning', href: '/docs/components/column-pinning' },
      { title: 'Column Order', href: '/docs/components/column-order' },
      { title: 'Row Order', href: '/docs/components/row-order' },
      { title: 'Row Pinning', href: '/docs/components/row-pinning' },
      { title: 'Context Menu', href: '/docs/components/context-menu' },
      { title: 'Density', href: '/docs/components/density' },
      { title: 'Cards', href: '/docs/components/cards' },
      { title: 'Cell Selection', href: '/docs/components/cell-selection' },
      { title: 'Cell Editing', href: '/docs/components/cell-editing' },
      { title: 'Range Editing', href: '/docs/components/range-editing' },
      { title: 'Merged Cells', href: '/docs/components/merged-cells' },
      { title: 'Expanding Rows', href: '/docs/components/expanding-rows' },
      { title: 'Grouping', href: '/docs/components/grouping' },
      { title: 'Pivot Tables', href: '/docs/components/pivot-tables' },
      { title: 'Totals', href: '/docs/components/totals' },
      { title: 'Shareable Links', href: '/docs/components/shareable-links' },
      { title: 'Saved Views', href: '/docs/components/saved-views' },
      { title: 'Column Memory', href: '/docs/components/column-memory' },
      { title: 'Export', href: '/docs/components/export' },
      { title: 'Agent', href: '/docs/components/agent' },
    ],
  },
  {
    title: 'Help',
    items: [
      {
        title: 'Report issues',
        href: 'https://github.com/LGLabGreg/shadcntable/issues',
        target: '_blank',
      },
    ],
  },
]
