import { create } from 'zustand'

export interface PostText {
  title: string
  content: string
}

const EMPTY: PostText = { title: '', content: '' }

interface PostDraftState {
  byForum: Record<string, PostText>
  keep: (channelId: string, text: PostText) => void
  clear: (channelId: string) => void
  reset: () => void
}

/** O que se escrevia num post novo, por fórum, enquanto o app está aberto: um erro (ou voltar sem querer) não o apaga. */
export const usePostDraftStore = create<PostDraftState>()((set) => ({
  byForum: {},
  keep: (channelId, text) => set((s) => ({ byForum: { ...s.byForum, [channelId]: text } })),
  clear: (channelId) =>
    set((s) => {
      const { [channelId]: _sent, ...byForum } = s.byForum
      return { byForum }
    }),
  reset: () => set({ byForum: {} })
}))

export const postDraftOf = (channelId: string): PostText => usePostDraftStore.getState().byForum[channelId] ?? EMPTY
