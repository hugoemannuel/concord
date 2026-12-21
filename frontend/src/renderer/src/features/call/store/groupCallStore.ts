import { create } from 'zustand'
import {
  applyGroupCall,
  groupCallsFrom,
  type GroupCallPayload,
  type GroupCalls
} from '../lib/groupCalls'

interface GroupCallState {
  /** conversationId -> chamada em andamento no grupo. */
  calls: GroupCalls
  apply: (payload: GroupCallPayload) => void
  replaceAll: (list: GroupCallPayload[]) => void
}

/** As chamadas em andamento nos meus grupos, esteja eu nelas ou não. */
export const useGroupCallStore = create<GroupCallState>()((set) => ({
  calls: {},
  apply: (payload) => set((s) => ({ calls: applyGroupCall(s.calls, payload) })),
  replaceAll: (list) => set({ calls: groupCallsFrom(list) })
}))
