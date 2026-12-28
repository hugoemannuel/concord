import { create } from 'zustand'
import { onWsEvent, type WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import type { ExpressionItem, ItemGroup } from '../lib/pickerSections'

export interface ExpressionState<T extends ExpressionItem> {
  /** Os itens de todos os meus servidores, por servidor. */
  groups: ItemGroup<T>[]
  status: 'idle' | 'loading' | 'ready' | 'failed'
  /** Relê ao abrir o seletor; sem rede, fica o que já tinha. */
  load: () => Promise<void>
  add: (item: T) => void
  replace: (item: T) => void
  remove: (id: string) => void
}

const editItems = <T extends ExpressionItem>(groups: ItemGroup<T>[], edit: (items: T[]) => T[]): ItemGroup<T>[] =>
  groups.map((g) => {
    const items = edit(g.items)
    return items === g.items ? g : { ...g, items }
  })

/** Emojis ou figurinhas dos meus servidores: uma carga ao abrir o seletor e, daí, os avisos do servidor (`<kind>:*`). */
export function createExpressionStore<T extends ExpressionItem>(kind: 'emoji' | 'sticker', fetch: () => Promise<ItemGroup<T>[]>) {
  let listening = false

  const store = create<ExpressionState<T>>()((set, get) => ({
    groups: [],
    status: 'idle',
    load: async () => {
      listen()
      if (get().status !== 'ready') set({ status: 'loading' })
      try {
        set({ groups: await fetch(), status: 'ready' })
      } catch {
        if (get().status !== 'ready') set({ status: 'failed' })
      }
    },
    add: (item) => {
      const { groups } = get()
      if (!groups.some((g) => g.server.id === item.server_id)) return void get().load()
      set({ groups: groups.map((g) => (g.server.id === item.server_id && !g.items.some((x) => x.id === item.id) ? { ...g, items: [...g.items, item] } : g)) })
    },
    replace: (item) => set((s) => ({ groups: editItems(s.groups, (items) => (items.some((x) => x.id === item.id) ? items.map((x) => (x.id === item.id ? item : x)) : items)) })),
    remove: (id) => set((s) => ({ groups: editItems(s.groups, (items) => (items.some((x) => x.id === id) ? items.filter((x) => x.id !== id) : items)) }))
  }))

  function onEvent(event: WsEvent): void {
    const payload = (event.payload ?? {}) as Record<string, unknown>
    const item = payload[kind] as T | undefined
    const { add, replace, remove } = store.getState()
    if (event.type === `${kind}:created` && item) add(item)
    if (event.type === `${kind}:updated` && item) replace(item)
    if (event.type === `${kind}:deleted`) remove(String(payload[`${kind}_id`]))
  }

  function listen(): void {
    if (listening) return
    listening = true
    onWsEvent(onEvent)
  }

  // Trocou de conta: os servidores são outros.
  useAuthStore.subscribe((state, prev) => {
    if (state.user?.id !== prev.user?.id) store.setState({ groups: [], status: 'idle' })
  })
  return store
}
