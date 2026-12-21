import { create } from 'zustand'
import type { Message } from '../../chat/api/messages'
import type { Topic } from '../api/topics'

/** O diálogo de tópico aberto: criar, ou uma ação do menu num que existe. */
export type TopicDialog =
  | { kind: 'create'; channelId: string; source?: Message }
  | { kind: 'rename' | 'archive' | 'members' | 'tags' | 'delete'; topic: Topic }

interface TopicDialogState {
  dialog: TopicDialog | null
  open: (dialog: TopicDialog) => void
  close: () => void
}

export const useTopicDialogStore = create<TopicDialogState>((set) => ({
  dialog: null,
  open: (dialog) => set({ dialog }),
  close: () => set({ dialog: null })
}))
