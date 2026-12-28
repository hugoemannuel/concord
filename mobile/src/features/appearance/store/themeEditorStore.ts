import { create } from 'zustand'
import type { CustomTheme } from '../lib/customThemes'
import { record, redo, startHistory, undo, type History } from '../lib/editHistory'

/** O tema em edição (isNew: ainda não foi salvo). */
export interface Draft extends CustomTheme {
  isNew: boolean
}

/** Muda o rascunho; `key` junta mudanças seguidas do mesmo controle num passo só do desfazer. */
export type UpdateDraft = (patch: Partial<Draft>, key: string) => void

/** O editor de tema próprio: o rascunho com desfazer e refazer. */
interface ThemeEditorState {
  /** null = editor fechado. */
  history: History<Draft> | null
  open: (draft: Draft) => void
  update: UpdateDraft
  undo: () => void
  redo: () => void
  close: () => void
}

export const useThemeEditorStore = create<ThemeEditorState>()((set) => {
  const step = (move: (h: History<Draft>) => History<Draft>): void => set((s) => (s.history ? { history: move(s.history) } : s))
  return {
    history: null,
    open: (draft) => set({ history: startHistory(draft) }),
    update: (patch, key) => step((h) => record(h, { ...h.present, ...patch }, key, Date.now())),
    undo: () => step(undo),
    redo: () => step(redo),
    close: () => set({ history: null })
  }
})
