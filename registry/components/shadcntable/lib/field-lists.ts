import {
  type TransferDraft,
  type TransferLists,
  type TransferMessage,
  createChange,
  createRovingFocus,
  createTransfer,
  definePrimitive,
  spatialMove,
} from '@ui-sdk/core'

interface FieldListsOptions {
  /** The keys of the items in each list. A key is in one list only. */
  lists: TransferLists
  onListsChange: (lists: TransferLists) => void
  label: (key: string) => string
  listLabel: (list: string) => string
  message: (message: TransferMessage) => string
  /** A list that has an order of its own. */
  sortedList: string
}

interface FieldListsState {
  lists: TransferLists
  focused: string | null
  moving: TransferDraft | null
}

/** Lists that people move items between, by drag and with the keyboard. */
export const fieldLists = definePrimitive({
  name: 'field-lists',
  options: {
    lists: 'value',
    onListsChange: 'callback',
    label: 'callback',
    listLabel: 'callback',
    message: 'callback',
    sortedList: 'string',
  },
  controlled: ['lists'],
  state: ({ lists }: FieldListsOptions): FieldListsState => ({
    lists,
    focused: null,
    moving: null,
  }),
  sync: ({ lists }) => ({ lists }),
  api: (context) => {
    const change = createChange(context)
    return {
      roving: createRovingFocus<FieldListsState, { value: string }>(context, {
        slot: 'handle',
        key: 'focused',
        move: spatialMove(),
      }),
      transfer: createTransfer<FieldListsState>(context, {
        key: 'lists',
        draft: 'moving',
        set: (lists, details) => {
          const { sortedList } = context.options()
          if (details.from === sortedList && details.to === sortedList) return false
          return change('lists', lists, details)
        },
        label: (key) => context.options().label(key),
        listLabel: (list) => context.options().listLabel(list),
        message: (message) => context.options().message(message),
      }),
    }
  },
  slots: (slot) => ({
    root: slot<object, { lists: TransferLists }>({
      state: (state, { api }) => ({ lists: api.transfer.lists(state) }),
    }),
    list: slot<{ value: string }>({
      props: { value: 'string' },
      attrs: () => ({ role: 'group' }),
      bind: (element, { api, key }) => api.transfer.bindList(element, key),
    }),
    item: slot<{ value: string }>({
      props: { value: 'string' },
      attrs: (state, { api, key }) => ({
        'data-moving': api.transfer.moving(state, key) ? '' : undefined,
        'data-dragging': api.transfer.dragging(state, key) ? '' : undefined,
      }),
      bind: (element, { api, key }) => api.transfer.bindItem(element, key),
    }),
    // Give the part of it that drags on a touch screen `touch-action: none`.
    handle: slot<{ value: string }>({
      props: { value: 'string' },
      attrs: (state, part) => ({
        type: 'button',
        tabindex: part.api.roving.tabIndex(state, part),
        style: 'user-select:none',
      }),
      on: {
        keydown: (event, { el, api, key }) =>
          api.transfer.keydown(event, key) || api.roving.keydown(event, el!),
        pointerdown: (event, { api, key }) => api.transfer.pointerdown(event, key),
      },
      bind: (element, part) => part.api.roving.bind(element, part),
    }),
  }),
})
