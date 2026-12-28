import { create, type StoreApi, type UseBoundStore } from 'zustand'
import { useAuthStore } from '../../auth/store/authStore'
import { roomUpdate, roomValue, type RoomMap } from '../lib/roomState'

export interface RoomStoreState<T> {
  byRoom: RoomMap<T>
  update: (room: string, next: T | ((prev: T) => T)) => void
  clear: () => void
}

export interface RoomStore<T> {
  /** O store cru (testes e quem precisa assinar tudo). */
  store: UseBoundStore<StoreApi<RoomStoreState<T>>>
  /** O valor da sala, acompanhando as mudanças. Sem sala (null), o inicial. */
  use: (room: string | null) => T
  get: (room: string) => T
  update: RoomStoreState<T>['update']
}

/**
 * Um valor por sala, só em memória: volta quando a pessoa reabre a sala, como no Discord e no desktop. Trocar de
 * conta apaga tudo (o rascunho de uma conta não passa para a próxima).
 */
export function createRoomStore<T>(initial: T): RoomStore<T> {
  const store = create<RoomStoreState<T>>()((set) => ({
    byRoom: {},
    update: (room, next) =>
      set((s) => {
        const byRoom = roomUpdate(s.byRoom, room, initial, next)
        return byRoom === s.byRoom ? s : { byRoom }
      }),
    clear: () => set({ byRoom: {} })
  }))
  useAuthStore.subscribe((state, prev) => {
    if (state.user?.id !== prev.user?.id) store.getState().clear()
  })
  return {
    store,
    use: (room) => store((s) => (room === null ? initial : roomValue(s.byRoom, room, initial))),
    get: (room) => roomValue(store.getState().byRoom, room, initial),
    update: (room, next) => store.getState().update(room, next)
  }
}
