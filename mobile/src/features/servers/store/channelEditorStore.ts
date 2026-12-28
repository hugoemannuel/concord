import { create } from 'zustand'
import type { Channel, ChannelCategory, ChannelType } from '../api/channels'

/** O que está aberto na edição dos canais: um menu, um formulário ou uma confirmação. */
export type ChannelEditorDialog =
  | { kind: 'channel-menu'; serverId: string; channel: Channel }
  | { kind: 'invite'; serverId: string }
  | { kind: 'category-menu'; serverId: string; category: ChannelCategory }
  | { kind: 'create-channel'; serverId: string; categoryId?: string; type?: ChannelType }
  | { kind: 'edit-channel'; serverId: string; channel: Channel }
  | { kind: 'delete-channel'; serverId: string; channel: Channel }
  | { kind: 'create-category'; serverId: string }
  | { kind: 'edit-category'; serverId: string; category: ChannelCategory }
  | { kind: 'delete-category'; serverId: string; category: ChannelCategory }

interface ChannelEditorState {
  dialog: ChannelEditorDialog | null
  open: (dialog: ChannelEditorDialog) => void
  close: () => void
}

/** Os menus e formulários de canal e categoria (abertos da lista de canais e do menu do servidor). */
export const useChannelEditorStore = create<ChannelEditorState>()((set) => ({
  dialog: null,
  open: (dialog) => set({ dialog }),
  close: () => set({ dialog: null })
}))
