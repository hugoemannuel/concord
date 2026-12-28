import { create } from 'zustand'
import type { CallStateResponse } from '../api/calls'
import { applyVoiceEvent, replaceServerVoice, type VoiceChannels } from '../lib/voiceChannels'

interface VoiceChannelsState {
  /** Canal de voz -> a chamada dele e quem está nela. */
  channels: VoiceChannels
  /** A última lista lida inteira; um objeto novo a cada leitura (quem compara com a de antes sabe que é outra). */
  lastRead: { serverId: string } | null
  replace: (serverId: string, states: CallStateResponse[]) => void
  handleWsEvent: (event: { type: string; payload?: unknown }) => void
  reset: () => void
}

export const useVoiceChannelsStore = create<VoiceChannelsState>()((set) => ({
  channels: {},
  lastRead: null,
  replace: (serverId, states) => set((s) => ({ channels: replaceServerVoice(s.channels, serverId, states), lastRead: { serverId } })),
  handleWsEvent: (event) =>
    set((s) => {
      const channels = applyVoiceEvent(s.channels, event)
      return channels === s.channels ? s : { channels }
    }),
  reset: () => set({ channels: {}, lastRead: null })
}))
