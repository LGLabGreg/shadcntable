import type { ComponentType } from 'react'

import { createLocaleSection } from './locale'

/** Any schema library that follows Standard Schema, such as Zod, Valibot or ArkType. */
export interface StandardSchema {
  readonly '~standard': {
    readonly version: 1
    readonly vendor: string
    readonly validate: (value: unknown) => SchemaResult | Promise<SchemaResult>
  }
}

type SchemaResult =
  | { readonly value: unknown; readonly issues?: undefined }
  | { readonly issues: ReadonlyArray<{ readonly message: string }> }

export interface CellEditorProps<TDraft> {
  /** What the field holds. The grid keeps it, also while the cell is out of view. */
  draft: TDraft
  onDraftChange: (draft: TDraft) => void
  /** Saves a draft right away, such as the option someone chose. */
  onSave: (draft: TDraft) => void
  /** For a popup that closes. The old value is back, unless another one was chosen. */
  onClose: () => void
  /**
   * For the element that takes focus: its name, and the message when it is wrong.
   * A button that opens a popup is pressed when the editor starts.
   */
  field: {
    'aria-label': string
    'aria-invalid'?: true
    'aria-describedby'?: string
    /** Only for an editor that is always open, in a cell that can't change. */
    disabled?: true
  }
}

export interface CellEditorOptions<TData = unknown> {
  /** Checks the value before it saves. Its first message shows below the cell. */
  schema?: StandardSchema
  /** Whether the cell of this row can change. `row` is the row of your data. */
  canEdit?: (row: TData) => boolean
}

/** One choice of an editor. */
export interface EditorOption {
  label: string
  value: string | number
  icon?: ComponentType<{ className?: string }>
}

/** Classes that make a field fill its cell. */
export const editorField =
  'h-full min-h-8 w-full rounded-none border-0 bg-background px-2 shadow-none focus-visible:ring-2 focus-visible:ring-inset aria-invalid:ring-2 aria-invalid:ring-destructive aria-invalid:ring-inset dark:aria-invalid:ring-destructive dark:bg-background'

/** A value to save, or the reason why there isn't one: a message, or a key of `editorErrorsLocale`. */
export type ParsedDraft = { value: unknown } | { error: string }

/** A draft made from text, or the reason why there isn't one, as in `ParsedDraft`. */
export type DraftFromText<TDraft = unknown> = { draft: TDraft } | { error: string }

/** The value of `meta.editor`. Usually made by a function such as `textEditor()`. */
export interface DataTableEditor {
  /** A name for this kind of editor. */
  variant: string
  component: ComponentType<CellEditorProps<unknown>>
  toDraft: (value: unknown) => unknown
  parse: (draft: unknown, previousValue: unknown) => ParsedDraft
  /** The draft to start with when someone types on the cell. Without it, typing does nothing. */
  emptyDraft?: unknown
  /**
   * Reads pasted text. Empty text clears the cell. `isPlain` is for text that a grid
   * copied, which has numbers such as 1.5 in every language. Without it, the text is
   * the draft when `emptyDraft` is a string, and other cells take no text.
   */
  fromText?(text: string, isPlain: boolean): DraftFromText
  /** Shows the editor all the time, such as a checkbox. */
  isAlwaysOpen?: boolean
  schema?: StandardSchema
  canEdit?(row: unknown): boolean
}

/** The messages of the editors. A message that isn't here shows as it is. */
export const editorErrorsLocale = createLocaleSection('editorErrors', {
  notANumber: 'Enter a number.',
  /** These are for pasted text. */
  notADate: 'Enter a date such as 2026-03-14.',
  notAnOption: 'This is not one of the options.',
  notYesOrNo: 'Enter true or false.',
  noText: 'This cell does not take text.',
  checkFailed: 'Could not check this value.',
})

type EditorProps<TProps> = Omit<TProps, keyof CellEditorProps<unknown>>

/**
 * Makes a value for `meta.editor`. The component gets `options` as props, next to
 * the props of `CellEditorProps`.
 *
 * @example
 * const ratingEditor = defineEditor({
 *   variant: 'rating',
 *   component: Stars,
 *   toDraft: (value: number) => value,
 *   parse: (draft) => ({ value: draft }),
 * })
 */
export function defineEditor<TValue, TDraft, TProps extends CellEditorProps<TDraft>>(
  definition: {
    variant: string
    component: ComponentType<TProps>
    toDraft: (value: TValue) => TDraft
    parse: (draft: TDraft, previousValue: TValue) => ParsedDraft
    emptyDraft?: TDraft
    fromText?: (text: string, isPlain: boolean) => DraftFromText<TDraft>
    isAlwaysOpen?: boolean
  },
  options?: CellEditorOptions<never> & EditorProps<NoInfer<TProps>>,
): DataTableEditor {
  // The grid only knows the value as `unknown`. The parts of an editor are
  // defined together, so they agree on the real types.
  return { ...options, ...definition } as unknown as DataTableEditor
}

type Checked = ParsedDraft | Promise<ParsedDraft>

/** Turns a draft into a value to save. It only waits when the schema does. */
export function checkDraft(
  editor: DataTableEditor,
  draft: unknown,
  previousValue: unknown,
): Checked {
  const parsed = editor.parse(draft, previousValue)
  return 'error' in parsed ? parsed : checkValue(editor, parsed.value)
}

/** Turns text into a value to save, the way typing it would. */
export function checkText(
  editor: DataTableEditor,
  text: string,
  isPlain: boolean,
  previousValue: unknown,
): Checked {
  const read =
    editor.fromText?.(text, isPlain) ??
    (typeof editor.emptyDraft === 'string' ? { draft: text } : { error: 'noText' })
  return 'error' in read ? read : checkDraft(editor, read.draft, previousValue)
}

/** Runs the schema on a value that needs no parsing. */
export function checkValue({ schema }: DataTableEditor, value: unknown): Checked {
  if (!schema) return { value }
  const read = (result: SchemaResult): ParsedDraft =>
    result.issues ? { error: result.issues[0]?.message ?? '' } : { value: result.value }
  const result = schema['~standard'].validate(value)
  return 'then' in result ? result.then(read) : read(result)
}
