import type { PropDefinition } from './props-table'

export const propsTables = {
  useDataTable: [
    {
      name: 'features',
      type: 'DataTableFeatures',
      default: 'Required',
      description: 'The features of the table, built with dataTableFeatures.',
    },
    {
      name: 'data',
      type: 'TData[]',
      default: 'Required',
      description: 'Rows to display. Keep the reference stable between renders.',
    },
    {
      name: 'columns',
      type: 'DataTableColumnDef<TFeatures, TData>[]',
      default: 'Required',
      description: 'Column definitions, usually built with createDataTableColumnHelper.',
    },
    {
      name: 'initialState',
      type: 'Partial<TableState>',
      description: 'Starting state, e.g. the page size or a default sort.',
    },
    {
      name: 'state',
      type: 'Partial<TableState>',
      description: 'Controlled state slices. Pair each one with its on[Slice]Change.',
    },
    {
      name: 'manualPagination / manualSorting / manualFiltering',
      type: 'boolean',
      default: 'false',
      description: 'Leave that step to your server and render data as given.',
    },
    {
      name: 'rowCount',
      type: 'number',
      description: 'Total rows on the server, used for the page count in manual mode.',
    },
    {
      name: 'enableRowSelection',
      type: 'boolean | (row) => boolean',
      default: 'true',
      description: 'Which rows can be selected. Needs the selection feature.',
    },
    {
      name: 'getRowId',
      type: '(row, index) => string',
      description: 'Stable row ids, so selection survives data changes.',
    },
  ],
  dataTable: [
    {
      name: 'table',
      type: 'DataTableInstance<TFeatures, TData>',
      default: 'Required',
      description: 'The instance returned by useDataTable.',
    },
    {
      name: 'isLoading',
      type: 'boolean',
      default: 'false',
      description: 'Shows skeleton rows instead of data.',
    },
    {
      name: 'isFetching',
      type: 'boolean',
      default: 'false',
      description: 'Shows a spinner over the current rows.',
    },
    {
      name: 'emptyState',
      type: 'ReactNode',
      description: 'Replaces the default "No results." message.',
    },
    {
      name: 'error',
      type: 'ReactNode',
      description:
        'Shows that loading failed, in place of the rows or above them. true shows a default message.',
    },
    {
      name: 'onRetry',
      type: '() => void',
      description: 'Adds a "Try again" button to the error.',
    },
    {
      name: 'infiniteScroll',
      type: '{ hasMore, isLoading, error?, onLoadMore }',
      description: 'Loads more rows when the last ones come close to view.',
    },
    {
      name: 'onRowClick',
      type: '(row: DataTableRow<TFeatures, TData>) => void',
      description:
        'Makes rows clickable and focusable. Clicks on buttons, links and checkboxes are ignored.',
    },
    {
      name: 'renderDetail',
      type: '(row: DataTableRow<TFeatures, TData>) => ReactNode',
      description: 'The panel below an open row. Needs expanding and getRowCanExpand.',
    },
    {
      name: 'skeletonRowCount',
      type: 'number',
      default: '5',
      description: 'Number of skeleton rows while loading.',
    },
    {
      name: 'stickyHeader',
      type: "'table' | 'page'",
      description:
        'Keeps the header in view in a table with its own height, or on the page.',
    },
    {
      name: 'className',
      type: 'string',
      description: 'Classes for the frame around the table, such as its height.',
    },
  ],
  dataGrid: [
    {
      name: 'table',
      type: 'DataTableInstance<TFeatures, TData>',
      default: 'Required',
      description: 'The instance returned by useDataTable.',
    },
    {
      name: 'aria-label / aria-labelledby',
      type: 'string',
      default: 'One is required',
      description: 'What a screen reader calls the grid.',
    },
    {
      name: 'virtual',
      type: 'boolean',
      default: 'true from 100 rows',
      description: 'Renders only the rows in view.',
    },
    {
      name: 'rowHeight',
      type: 'number',
      default: '40',
      description: 'Pixels per row. With measureRows, the smallest height.',
    },
    {
      name: 'measureRows',
      type: 'boolean',
      default: 'false',
      description: 'Lets rows grow with their content.',
    },
    {
      name: 'error',
      type: 'ReactNode',
      description:
        'Shows that loading failed, in place of the rows or above them. true shows a default message.',
    },
    {
      name: 'onRetry',
      type: '() => void',
      description: 'Adds a "Try again" button to the error.',
    },
    {
      name: 'infiniteScroll',
      type: '{ hasMore, isLoading, error?, onLoadMore }',
      description: 'Loads more rows when the last ones come close to view.',
    },
    {
      name: 'onRowClick',
      type: '(row: DataTableRow<TFeatures, TData>) => void',
      description: 'Runs on a click, and on Enter or Space in a cell without a control.',
    },
    {
      name: 'renderDetail',
      type: '(row: DataTableRow<TFeatures, TData>) => ReactNode',
      description: 'The panel below an open row. Needs expanding and getRowCanExpand.',
    },
    {
      name: 'isLoading / isFetching / emptyState / skeletonRowCount',
      type: 'See DataTable',
      description: 'The same as on DataTable.',
    },
    {
      name: 'grid',
      type: 'GridPrimitive',
      description:
        'A grid with more behavior, such as cellSelectionGrid or cellEditingGrid.',
    },
    {
      name: 'className',
      type: 'string',
      description: 'Classes for the frame around the grid, such as its height.',
    },
  ],
  toolbar: [
    {
      name: 'table',
      type: 'DataTableInstance<TFeatures, TData>',
      default: 'Required',
      description: 'The instance returned by useDataTable.',
    },
    {
      name: 'showSearch',
      type: 'boolean',
      default: 'true',
      description: 'Shows the global search input.',
    },
    {
      name: 'showViewOptions',
      type: 'boolean',
      default: 'true',
      description: 'Shows the column visibility menu.',
    },
    {
      name: 'children',
      type: 'ReactNode',
      description: 'Extra filters or actions, placed after the search input.',
    },
  ],
  pagination: [
    {
      name: 'table',
      type: 'DataTableInstance<TFeatures, TData>',
      default: 'Required',
      description: 'The instance returned by useDataTable.',
    },
    {
      name: 'pageSizeOptions',
      type: 'number[]',
      default: '[10, 20, 30, 40, 50]',
      description: 'Choices in the rows-per-page menu.',
    },
    {
      name: 'showSelectedCount',
      type: 'boolean',
      default: 'true with a selection column',
      description: 'Shows how many rows are selected.',
    },
  ],
  fullHeader: [
    {
      name: 'column',
      type: 'DataTableColumn<TFeatures, TData>',
      default: 'Required',
      description: 'The column from the header context.',
    },
    {
      name: 'title',
      type: 'string',
      default: 'meta.label ?? column.id',
      description: 'Text shown in the header.',
    },
  ],
  columnHeader: [
    {
      name: 'column',
      type: 'DataTableColumn<TFeatures, TData>',
      default: 'Required',
      description: 'The column from the header context.',
    },
    {
      name: 'title',
      type: 'string',
      default: 'meta.label ?? column.id',
      description: 'Text shown in the header.',
    },
    {
      name: 'children',
      type: 'ReactNode',
      description:
        'Menu items, with a separator between each child. Without any, the title is plain text.',
    },
    {
      name: 'icon',
      type: 'ReactNode',
      description: 'Shown after the title in the menu button.',
    },
    {
      name: 'actions',
      type: 'ReactNode',
      description: 'Shown next to the menu button, such as a filter.',
    },
  ],
  totals: [
    {
      name: 'column',
      type: 'DataTableColumn<TFeatures, TData>',
      default: 'Required',
      description: 'The column from the footer context.',
    },
    {
      name: 'rows',
      type: "'filtered' | 'all'",
      default: "'filtered'",
      description: 'Adds up the rows that match the filters, or all of them.',
    },
    {
      name: 'format',
      type: '(value: number, id: string) => ReactNode',
      description: 'Formats each total. id is its name, such as sum.',
    },
    {
      name: 'row',
      type: 'DataTableRow<TFeatures, TData>',
      description: 'The row of a group, to show its totals in an aggregatedCell.',
    },
  ],
  columnMeta: [
    {
      name: 'label',
      type: 'string',
      description: 'Readable column name for the header and the view options menu.',
    },
    {
      name: 'filter',
      type: 'DataTableFilter',
      description: 'The result of a filter function. Adds a filter to the column.',
    },
    {
      name: 'exportValue',
      type: '(value, row: TData) => unknown',
      description: 'What the column gives when its cells are copied or exported.',
    },
  ],
  views: [
    {
      name: 'table',
      type: 'DataTableInstance',
      description: 'The table from useDataTable.',
    },
    {
      name: 'storage',
      type: 'string | ViewStorage',
      description:
        'A name for the table, to keep its views on this device. Or your own storage, with load and save.',
    },
    { name: 'className', type: 'string', description: 'Classes for the button.' },
  ],
  export: [
    {
      name: 'table',
      type: 'DataTableInstance',
      description: 'The table from useDataTable.',
    },
    {
      name: 'fileName',
      type: 'string',
      description: 'The name of the file, without its extension.',
    },
    {
      name: 'formats',
      type: 'ExportFormat[]',
      default: '[csvFormat]',
      description: 'The files people can choose from.',
    },
    {
      name: 'fetchRows',
      type: "(rows: 'selected' | 'filtered' | 'all') => Promise<TData[]>",
      description:
        'Gets the rows from your server when the table has only a page of them.',
    },
    { name: 'className', type: 'string', description: 'Classes for the button.' },
  ],
  filterOptions: [
    {
      name: 'title',
      type: 'string',
      description: 'Heading at the top of the filter popover.',
    },
    {
      name: 'description',
      type: 'string',
      description: 'Helper text under the title.',
    },
    {
      name: 'placeholder',
      type: 'string',
      description: 'Placeholder of textFilter and selectFilter.',
    },
    {
      name: 'options',
      type: 'FilterOption[]',
      description:
        'Choices of selectFilter and multiSelectFilter: { label, value, icon? }. Without them, the choices are the values that the faceting feature counts.',
    },
    {
      name: 'debounceMs',
      type: 'number',
      default: '300',
      description: 'Delay before textFilter applies.',
    },
  ],
} satisfies Record<string, PropDefinition[]>

export type PropsTableId = keyof typeof propsTables
