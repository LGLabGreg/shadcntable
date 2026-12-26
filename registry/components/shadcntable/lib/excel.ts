import { toText } from './cell-text'
import type { ExportFormat } from './export'

const DAY = 'yyyy-mm-dd'
const DAY_AND_TIME = 'yyyy-mm-dd hh:mm:ss'

// Excel has no dates before 1900, and counts a February 29 in that year that never was.
const FIRST_DATE = new Date(1900, 2, 1)

/** A cell with its real type, so Excel can sort and add it up. */
function toCell(value: unknown) {
  if (typeof value === 'boolean') return value
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (value instanceof Date && value >= FIRST_DATE) {
    const day = [value.getFullYear(), value.getMonth(), value.getDate()] as const
    const time = [
      value.getHours(),
      value.getMinutes(),
      value.getSeconds(),
      value.getMilliseconds(),
    ] as const
    // Excel has no time zones, and the writer uses UTC. This keeps the local time.
    return {
      value: new Date(Date.UTC(...day, ...time)),
      format: time.some((part) => part > 0) ? DAY_AND_TIME : DAY,
    }
  }
  // Text never runs as a formula in this kind of file.
  const text = toText(value)
  return text === '' ? null : text
}

/** An Excel file with real numbers and dates. The writer loads with the first export. */
export const excelFormat: ExportFormat = {
  name: 'Excel',
  extension: 'xlsx',
  write: async ({ titles, rows }) => {
    const { default: writeExcelFile } = await import('write-excel-file/browser')
    return writeExcelFile(
      [
        titles.map((title) => ({ value: title, fontWeight: 'bold' as const })),
        ...rows.map((row) => row.map(toCell)),
      ],
      {
        stickyRowsCount: 1,
        columns: titles.map((title) => ({ width: Math.max(title.length + 2, 14) })),
      },
      // Workers would need `blob:` in the page's security policy.
      { worker: false },
    ).toBlob()
  },
}
