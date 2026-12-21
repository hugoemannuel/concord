import { create } from 'zustand'

/** De que canal é a lista de tópicos aberta (o botão da barra do canal e o "Ver mais" da lateral). */
interface TopicListState {
  channelId: string | null
  show: (channelId: string) => void
  toggle: (channelId: string) => void
  close: () => void
}

export const useTopicListStore = create<TopicListState>((set, get) => ({
  channelId: null,
  show: (channelId) => set({ channelId }),
  toggle: (channelId) => set({ channelId: get().channelId === channelId ? null : channelId }),
  close: () => set({ channelId: null })
}))
