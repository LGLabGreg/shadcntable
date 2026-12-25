import type { EditingColumnMeta, EditingFeatures } from '../features/editing'
import type { AgentEditing } from '../lib/agent-turn'
import { toText } from '../lib/cell-text'
import { editorErrorsLocale } from '../lib/editor'
import { narrowFeatures } from '../lib/features'
import { asList, asRecord } from '../lib/saved-columns'
import type { SelectionCell, SelectionTable } from './copy-cells'
import { type CellEdit, checkEdits } from './edit-cells'
import { type EditedTable, findCell } from './edit-session'

const getChanges = (table: object) => narrowFeatures<EditedTable>(table).cellChanges
const messages: Record<string, string> = editorErrorsLocale.defaults

/**
 * Lets an agent change cells of a `DataGrid`. The editor, the schema and `canEdit` of
 * each cell check what it writes, and Ctrl+Z takes it back too.
 *
 * @example
 * <DataTableAgent table={table} editing={agentEditing} aria-label='Invoices'>
 */
export const agentEditing: AgentEditing<EditingFeatures> = {
  describe(column) {
    const { columnDef } = narrowFeatures<{ columnDef: { meta?: EditingColumnMeta } }>(
      column,
    )
    const editor = columnDef.meta?.editor
    if (!editor) return undefined
    const values = asList(asRecord(editor).options).map(
      (option) => asRecord(option).value,
    )
    return values.length > 0 ? `${editor.variant}: ${values.join(', ')}` : editor.variant
  },

  async edit(table, edits) {
    const target = narrowFeatures<EditedTable>(table)
    const refused: Awaited<ReturnType<AgentEditing['edit']>>['refused'] = []
    const wanted = edits.flatMap(({ rowId, columnId, value }): CellEdit[] => {
      const cell = findCell(target, { rowId, columnId })
      if (!cell) {
        refused.push({ rowId, columnId, error: 'This row is gone.' })
        return []
      }
      // As text, it goes through the editor, like a value that someone pastes.
      const text = toText(value)
      return [{ cell: narrowFeatures<SelectionCell>(cell), text, isPlain: true }]
    })
    const { values, rejected, readOnly } = await checkEdits(
      narrowFeatures<SelectionTable>(table),
      wanted,
    )
    for (const { rowId, columnId, error } of rejected) {
      refused.push({ rowId, columnId, error: messages[error] ?? error })
    }
    for (const { column, row } of readOnly) {
      refused.push({ rowId: row.id, columnId: column.id, error: 'Read-only.' })
    }
    const cells = values.map(({ rowId, columnId, value }) => ({
      rowId,
      columnId,
      before: findCell(target, { rowId, columnId })?.getValue(),
      after: value,
    }))
    return { cells, refused, saved: getChanges(table).change(values) }
  },

  read: (table, { rowId, columnId }) =>
    findCell(narrowFeatures<EditedTable>(table), { rowId, columnId })?.getValue(),
  write: (table, cells) => void getChanges(table).change(cells),
  highlight: (table, cells) => getChanges(table).highlight(cells),
  subscribe: (table, listener) => getChanges(table).subscribe(listener),
  version: (table) => getChanges(table).version(),
}
