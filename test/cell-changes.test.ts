import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  type CellChange,
  type CellChanges,
  type CellsChangeHandler,
  createCellChanges,
} from '@/registry/components/shadcntable/lib/cell-changes'

let data: Record<string, unknown>
let changes: CellChanges
let handler: ReturnType<typeof vi.fn<CellsChangeHandler>>
/** Ends the saves in the order they started. */
let saves: { sent: CellChange[]; resolve: () => void; reject: () => void }[]

const cell = (rowId: string, value: unknown) => ({ rowId, columnId: 'name', value })
const shown = (rowId = 'a') => changes.show(rowId, 'name', data[rowId])
const write = (sent: CellChange[]) => {
  for (const { rowId, value } of sent) data[rowId] = value
}
const settle = () => vi.advanceTimersByTimeAsync(0)

beforeEach(() => {
  vi.useFakeTimers()
  data = { a: 1, b: 1 }
  saves = []
  handler = vi.fn<CellsChangeHandler>(
    (sent) =>
      new Promise<void>((resolve, reject) => {
        saves.push({
          sent,
          resolve: () => {
            write(sent)
            resolve()
          },
          reject: () => reject(new Error('no')),
        })
      }),
  )
  changes = createCellChanges({
    read: (rowId) => (rowId in data ? { value: data[rowId] } : undefined),
    save: () => handler,
  })
})

describe('saving', () => {
  it('shows a value while it saves, and the data after that', async () => {
    const saved = changes.change([cell('a', 2)])
    expect(handler).toHaveBeenCalledWith([{ ...cell('a', 2), previousValue: 1 }])
    expect(shown()).toBe(2)
    expect(data.a).toBe(1)
    saves[0].resolve()
    await expect(saved).resolves.toBe(true)
    expect(shown()).toBe(2)
    data.a = 9
    expect(shown()).toBe(9)
  })

  it('works with a handler that saves right away', async () => {
    handler.mockImplementation(write)
    await changes.change([cell('a', 2)])
    expect(data.a).toBe(2)
    expect(changes.canUndo()).toBe(true)
    changes.undo()
    expect(data.a).toBe(1)
  })

  it('keeps the saved value until the data has it, but not for long', async () => {
    handler.mockResolvedValue(undefined)
    await changes.change([cell('a', 2)])
    expect(shown()).toBe(2)
    await vi.advanceTimersByTimeAsync(1000)
    expect(shown()).toBe(1)
  })

  it('does nothing for a value that is the same', async () => {
    data.a = new Date(5)
    await changes.change([cell('a', new Date(5)), cell('b', 1)])
    expect(handler).not.toHaveBeenCalled()
    expect(changes.canUndo()).toBe(false)
  })

  it('puts every old value back when a save fails, and forgets the step', async () => {
    const failed = vi.fn()
    changes.subscribeToFailures(failed)
    const saved = changes.change([cell('a', 2), cell('b', 3)])
    saves[0].reject()
    await expect(saved).resolves.toBe(false)
    expect([shown('a'), shown('b')]).toEqual([1, 1])
    expect(failed).toHaveBeenCalledOnce()
    expect(changes.hasFailed('a', 'name')).toBe(true)
    expect(changes.canUndo()).toBe(false)
    changes.clearFailures()
    expect(changes.hasFailed('a', 'name')).toBe(false)
  })

  it('treats an error in the handler as a failed save', async () => {
    handler.mockImplementation(() => {
      throw new Error('no')
    })
    await expect(changes.change([cell('a', 2)])).resolves.toBe(false)
    expect(shown()).toBe(1)
  })
})

describe('races', () => {
  it('saves one cell twice in order, and the last value wins', async () => {
    void changes.change([cell('a', 2)])
    void changes.change([cell('a', 3)])
    expect(saves).toHaveLength(1)
    expect(shown()).toBe(3)
    saves[0].reject()
    await settle()
    expect(shown()).toBe(3)
    expect(changes.hasFailed('a', 'name')).toBe(false)
    // The value that failed was never there.
    expect(saves[1].sent).toEqual([{ ...cell('a', 3), previousValue: 1 }])
    saves[1].resolve()
    await settle()
    expect(shown()).toBe(3)
    changes.undo()
    expect(shown()).toBe(1)
    expect(changes.canUndo()).toBe(false)
  })

  it('goes back to the first value when only the second save fails', async () => {
    void changes.change([cell('a', 2)])
    void changes.change([cell('a', 3)])
    saves[0].resolve()
    await settle()
    saves[1].reject()
    await settle()
    expect(shown()).toBe(2)
    expect(changes.hasFailed('a', 'name')).toBe(true)
  })

  it('saves different cells at the same time', () => {
    void changes.change([cell('a', 2)])
    void changes.change([cell('b', 2)])
    expect(saves).toHaveLength(2)
  })

  it('keeps showing the new value when the data refreshes during a save', async () => {
    void changes.change([cell('a', 2)])
    data = { a: 7, b: 7 }
    expect(shown()).toBe(2)
    saves[0].reject()
    await settle()
    expect(shown()).toBe(7)
  })

  it('takes the value of the server when it differs', async () => {
    void changes.change([cell('a', ' x ')])
    data.a = 'x'
    saves[0].resolve()
    data.a = 'x'
    await settle()
    expect(shown()).toBe('x')
  })

  it('copes with a row that is gone', async () => {
    void changes.change([cell('a', 2)])
    delete data.a
    saves[0].reject()
    await settle()
    expect(changes.canUndo()).toBe(false)
    expect(shown('b')).toBe(1)
  })
})

describe('undo and redo', () => {
  const save = async (rowId: string, value: unknown) => {
    void changes.change([cell(rowId, value)])
    saves.at(-1)?.resolve()
    await settle()
  }

  it('goes one step at a time, through the same handler', async () => {
    await save('a', 2)
    await save('a', 3)
    expect(changes.undo()).toHaveLength(1)
    expect(saves[2].sent).toEqual([{ ...cell('a', 2), previousValue: 3 }])
    expect(shown()).toBe(2)
    saves[2].resolve()
    await settle()
    changes.undo()
    saves[3].resolve()
    await settle()
    expect(shown()).toBe(1)
    expect(changes.undo()).toBeUndefined()
    changes.redo()
    expect(shown()).toBe(2)
  })

  it('undoes several cells of one change together', async () => {
    void changes.change([cell('a', 2), cell('b', 3)])
    saves[0].resolve()
    await settle()
    changes.undo()
    expect([shown('a'), shown('b')]).toEqual([1, 1])
    expect(handler).toHaveBeenCalledTimes(2)
  })

  it('drops the redo steps after a new change', async () => {
    await save('a', 2)
    changes.undo()
    saves[1].resolve()
    await settle()
    expect(changes.canRedo()).toBe(true)
    await save('b', 2)
    expect(changes.canRedo()).toBe(false)
  })

  it('keeps the step when undo or redo fails', async () => {
    await save('a', 2)
    changes.undo()
    expect([changes.canUndo(), changes.canRedo()]).toEqual([false, true])
    saves[1].reject()
    await settle()
    expect(shown()).toBe(2)
    expect([changes.canUndo(), changes.canRedo()]).toEqual([true, false])
  })

  it('undoes a change that is still saving', async () => {
    void changes.change([cell('a', 2)])
    changes.undo()
    expect(shown()).toBe(1)
    saves[0].resolve()
    await settle()
    expect(saves[1].sent).toEqual([{ ...cell('a', 1), previousValue: 2 }])
  })

  it('does not undo a change that failed in the meantime', async () => {
    void changes.change([cell('a', 2)])
    changes.undo()
    saves[0].reject()
    await settle()
    expect(handler).toHaveBeenCalledOnce()
    expect(shown()).toBe(1)
    expect([changes.canUndo(), changes.canRedo()]).toEqual([false, false])
  })

  it('remembers 100 steps', () => {
    handler.mockImplementation(write)
    for (let value = 2; value <= 121; value++) void changes.change([cell('a', value)])
    let count = 0
    while (changes.undo()) count += 1
    expect(count).toBe(100)
    expect(data.a).toBe(21)
  })
})

describe('changes that save together', () => {
  beforeEach(() => {
    changes = createCellChanges({
      read: (rowId) => (rowId in data ? { value: data[rowId] } : undefined),
      save: () => handler,
      isCollecting: () => true,
    })
  })

  it('keeps them until `save`, which sends each cell once', async () => {
    void changes.change([cell('a', 2)])
    void changes.change([cell('a', 3), cell('b', 4)])
    expect(handler).not.toHaveBeenCalled()
    expect([shown('a'), shown('b'), changes.unsavedCount()]).toEqual([3, 4, 2])
    const saving = changes.save()
    expect(changes.isSaving()).toBe(true)
    expect(saves[0].sent).toEqual([
      { ...cell('a', 3), previousValue: 1 },
      { ...cell('b', 4), previousValue: 1 },
    ])
    saves[0].resolve()
    expect(await saving).toBe(true)
    expect([changes.isSaving(), changes.unsavedCount(), shown()]).toEqual([false, 0, 3])
    expect(handler).toHaveBeenCalledOnce()
  })

  it('forgets a change that is back to the value of the data', () => {
    void changes.change([cell('a', 2)])
    expect(changes.isUnsaved('a', 'name')).toBe(true)
    changes.undo()
    expect([shown(), changes.isUnsaved('a', 'name')]).toEqual([1, false])
    changes.redo()
    expect([shown(), changes.unsavedCount()]).toEqual([2, 1])
  })

  it('discards them all, as one step of undo', () => {
    void changes.change([cell('a', 2)])
    void changes.change([cell('b', 3)])
    void changes.discard()
    expect([shown('a'), shown('b'), changes.unsavedCount()]).toEqual([1, 1, 0])
    changes.undo()
    expect([shown('a'), shown('b'), changes.unsavedCount()]).toEqual([2, 3, 2])
    expect(handler).not.toHaveBeenCalled()
  })

  it.each(['rejects', 'throws'])('keeps them when the handler %s', async (how) => {
    if (how === 'throws') {
      handler.mockImplementation(() => {
        throw new Error('no')
      })
    }
    const onFailure = vi.fn()
    changes.subscribeToFailures(onFailure)
    void changes.change([cell('a', 2)])
    const saving = changes.save()
    saves[0]?.reject()
    expect(await saving).toBe(false)
    expect([shown(), changes.unsavedCount(), changes.isSaving()]).toEqual([2, 1, false])
    expect(onFailure).toHaveBeenCalledOnce()
  })

  it('keeps what changed while it saved', async () => {
    void changes.change([cell('a', 2), cell('b', 2)])
    const saving = changes.save()
    void changes.change([cell('a', 3)])
    void changes.change([cell('b', 1)])
    saves[0].resolve()
    await saving
    expect([shown('a'), shown('b'), changes.unsavedCount()]).toEqual([3, 1, 2])
    void changes.save()
    expect(saves[1].sent).toEqual([
      { ...cell('a', 3), previousValue: 2 },
      { ...cell('b', 1), previousValue: 2 },
    ])
  })

  it('undoes a change after it was saved', async () => {
    void changes.change([cell('a', 2)])
    const saving = changes.save()
    saves[0].resolve()
    await saving
    changes.undo()
    expect([shown(), changes.unsavedCount()]).toEqual([1, 1])
    void changes.save()
    expect(saves[1].sent).toEqual([{ ...cell('a', 1), previousValue: 2 }])
  })
})

describe('cells that did not take a value', () => {
  const reason = (rowId: string) => changes.rejectionOf(rowId, 'name')

  it('keeps the reasons of the last time only', () => {
    changes.reject([{ rowId: 'a', columnId: 'name', error: 'Wrong' }])
    expect(reason('a')).toBe('Wrong')
    changes.reject([{ rowId: 'b', columnId: 'name', error: 'Bad' }])
    expect([reason('a'), reason('b')]).toEqual([undefined, 'Bad'])
    void changes.change([cell('b', 5)])
    expect(reason('b')).toBeUndefined()
  })

  it('tells about many changes once', () => {
    const listener = vi.fn()
    changes.subscribe(listener)
    void changes.change([cell('a', 2), cell('b', 3)])
    expect(listener).toHaveBeenCalledOnce()
  })
})
