import { create } from 'zustand'
import { sessionGuard } from '../../auth/lib/sessionGuard'
import { getForum, saveForum, type ForumSettings, type ForumSettingsInput } from '../api/forum'

/** Ajustes dos fóruns abertos: diretrizes, etiquetas e ordem. */
interface ForumSettingsState {
  byForum: Record<string, ForumSettings>
  /** O modal de ajustes aberto (id do canal), pelo menu do canal ou pela tela do fórum. */
  editing: string | null
  load: (channelId: string) => Promise<void>
  save: (channelId: string, input: ForumSettingsInput) => Promise<void>
  receive: (settings: ForumSettings) => void
  edit: (channelId: string | null) => void
  reset: () => void
}

export const useForumSettingsStore = create<ForumSettingsState>()((set, get) => ({
  byForum: {},
  editing: null,
  load: async (channelId) => {
    const sameSession = sessionGuard()
    const settings = await getForum(channelId)
    if (sameSession()) get().receive(settings)
  },
  save: async (channelId, input) => get().receive(await saveForum(channelId, input)),
  receive: (settings) =>
    set((s) => ({ byForum: { ...s.byForum, [settings.channel_id]: settings } })),
  edit: (channelId) => set({ editing: channelId }),
  reset: () => set({ byForum: {}, editing: null })
}))
