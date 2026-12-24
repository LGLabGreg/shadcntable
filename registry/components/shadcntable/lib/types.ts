import type {
  CellData,
  Column,
  ColumnDef,
  Header,
  ReactTable,
  Row,
  RowData,
  StockFeatures,
  TableFeatures,
} from '@tanstack/react-table'

export type DataTableInstance<
  TFeatures extends TableFeatures,
  TData extends RowData,
> = ReactTable<TFeatures, TData>
export type DataTableColumnDef<
  TFeatures extends TableFeatures,
  TData extends RowData,
  TValue extends CellData = unknown,
> = ColumnDef<TFeatures, TData, TValue>
export type DataTableColumn<
  TFeatures extends TableFeatures,
  TData extends RowData,
  TValue extends CellData = unknown,
> = Column<TFeatures, TData, TValue>
export type DataTableHeader<
  TFeatures extends TableFeatures,
  TData extends RowData,
  TValue extends CellData = unknown,
> = Header<TFeatures, TData, TValue>
export type DataTableRow<TFeatures extends TableFeatures, TData extends RowData> = Row<
  TFeatures,
  TData
>

/**
 * The TanStack features a component needs. Use it as the constraint of a
 * component's `TFeatures`, so a table without them is a type error.
 */
export type WithFeatures<TName extends keyof StockFeatures> = Pick<StockFeatures, TName>
