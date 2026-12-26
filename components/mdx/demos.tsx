'use client'

import dynamic from 'next/dynamic'

// Each page downloads only the examples it shows. The imports have to be in a
// client component: from a server component, Next.js doesn't split them.

export const AgentDemo = dynamic(() =>
  import('@/components/agent-demo').then((module) => module.AgentDemo),
)
export const BulkActionsDemo = dynamic(() =>
  import('@/components/bulk-actions-demo').then((module) => module.BulkActionsDemo),
)
export const CardsDemo = dynamic(() =>
  import('@/components/cards-demo').then((module) => module.CardsDemo),
)
export const CellEditingDemo = dynamic(() =>
  import('@/components/editing-demo').then((module) => module.CellEditingDemo),
)
export const CellSelectionDemo = dynamic(() =>
  import('@/components/cell-selection-demo').then((module) => module.CellSelectionDemo),
)
export const ColumnMemoryDemo = dynamic(() =>
  import('@/components/column-memory-demo').then((module) => module.ColumnMemoryDemo),
)
export const ColumnOrderDemo = dynamic(() =>
  import('@/components/column-order-demo').then((module) => module.ColumnOrderDemo),
)
export const ContextMenuDemo = dynamic(() =>
  import('@/components/context-menu-demo').then((module) => module.ContextMenuDemo),
)
export const DensityDemo = dynamic(() =>
  import('@/components/density-demo').then((module) => module.DensityDemo),
)
export const DetailDemo = dynamic(() =>
  import('@/components/expanding-demos').then((module) => module.DetailDemo),
)
export const ExportDemo = dynamic(() =>
  import('@/components/export-demo').then((module) => module.ExportDemo),
)
export const FilterBarDemo = dynamic(() =>
  import('@/components/filter-bar-demo').then((module) => module.FilterBarDemo),
)
export const FilterCountsDemo = dynamic(() =>
  import('@/components/filter-counts-demo').then((module) => module.FilterCountsDemo),
)
export const FilterDrawerDemo = dynamic(() =>
  import('@/components/filter-drawer-demo').then((module) => module.FilterDrawerDemo),
)
export const FiltersDemo = dynamic(() =>
  import('@/components/filters-demo').then((module) => module.FiltersDemo),
)
export const FuzzySearchDemo = dynamic(() =>
  import('@/components/fuzzy-search-demo').then((module) => module.FuzzySearchDemo),
)
export const GridDemo = dynamic(() =>
  import('@/components/grid-demo').then((module) => module.GridDemo),
)
export const GroupingDemo = dynamic(() =>
  import('@/components/grouping-demo').then((module) => module.GroupingDemo),
)
export const LinksDemo = dynamic(() =>
  import('@/components/links-demo').then((module) => module.LinksDemo),
)
export const MergedCellsDemo = dynamic(() =>
  import('@/components/merged-cells-demo').then((module) => module.MergedCellsDemo),
)
export const PaginationDemo = dynamic(() =>
  import('@/components/pagination-demo').then((module) => module.PaginationDemo),
)
export const PinningDemo = dynamic(() =>
  import('@/components/pinning-demo').then((module) => module.PinningDemo),
)
export const PivotDemo = dynamic(() =>
  import('@/components/pivot-demos').then((module) => module.PivotDemo),
)
export const RangeEditingDemo = dynamic(() =>
  import('@/components/range-editing-demo').then((module) => module.RangeEditingDemo),
)
export const RowOrderDemo = dynamic(() =>
  import('@/components/row-order-demo').then((module) => module.RowOrderDemo),
)
export const RowPinningDemo = dynamic(() =>
  import('@/components/row-pinning-demo').then((module) => module.RowPinningDemo),
)
export const RowSelectionDemo = dynamic(() =>
  import('@/components/row-selection-demo').then((module) => module.RowSelectionDemo),
)
export const SearchDemo = dynamic(() =>
  import('@/components/search-demo').then((module) => module.SearchDemo),
)
export const ServerSideDemo = dynamic(() =>
  import('@/components/server-side-demo').then((module) => module.ServerSideDemo),
)
export const SizingDemo = dynamic(() =>
  import('@/components/sizing-demo').then((module) => module.SizingDemo),
)
export const SortingDemo = dynamic(() =>
  import('@/components/sorting-demo').then((module) => module.SortingDemo),
)
export const TableDemo = dynamic(() =>
  import('@/components/table-demo').then((module) => module.TableDemo),
)
export const TotalsDemo = dynamic(() =>
  import('@/components/totals-demo').then((module) => module.TotalsDemo),
)
export const TreeDemo = dynamic(() =>
  import('@/components/expanding-demos').then((module) => module.TreeDemo),
)
export const ViewsDemo = dynamic(() =>
  import('@/components/views-demo').then((module) => module.ViewsDemo),
)
export const VisibilityDemo = dynamic(() =>
  import('@/components/visibility-demo').then((module) => module.VisibilityDemo),
)
