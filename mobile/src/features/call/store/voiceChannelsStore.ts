import { create } from 'zustand'
import type { CallStateResponse } from '../api/calls'
import { applyVoiceEvent, replaceServerVoice, type VoiceChannels } from '../lib/voiceChannels'

interface VoiceChannelsState {
  /** Canal de voz -> a chamada dele e quem está nela. */
  channels: VoiceChannels
  replace: (serverId: string, states: CallStateResponse[]) => void
  handleWsEvent: (event: { type: string; payload?: unknown }) => void
  reset: () => void
}

export const useVoiceChannelsStore = create<VoiceChannelsState>()((set) => ({
  channels: {},
  replace: (serverId, states) => set((s) => ({ channels: replaceServerVoice(s.channels, serverId, states) })),
  handleWsEvent: (event) =>
    set((s) => {
      const channels = applyVoiceEvent(s.channels, event)
      return channels === s.channels ? s : { channels }
    }),
  reset: () => set({ channels: {} })
}))
