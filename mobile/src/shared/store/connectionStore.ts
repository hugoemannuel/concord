import { create } from 'zustand'
import { INITIAL_WS_STATUS, wsStatusReducer, type WsStatus, type WsStatusEvent } from '../lib/wsStatus'
import { useNetworkStore } from './networkStore'

interface ConnectionState {
  /** A conexão ao vivo com o servidor, para o aviso no topo. */
  ws: WsStatus
  wsEvent: (event: WsStatusEvent) => void
}

export const useConnectionStore = create<ConnectionState>()((set, get) => ({
  ws: INITIAL_WS_STATUS,
  wsEvent: (event) => set({ ws: wsStatusReducer(get().ws, event, Date.now(), useNetworkStore.getState().online) })
}))
