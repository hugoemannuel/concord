import { fullscreenElement } from './streamFullscreen'

export type FocusedStageKeyAction = { type: 'exit' } | { type: 'focus'; userId: string }

const INPUT_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

export interface KeyboardBlockContext {
  tagName?: string
  isContentEditable?: boolean
  hasFullscreen?: boolean
  hasDialog?: boolean
}

/** Evita roubar teclas quando digitando, em tela cheia ou com diálogo aberto. */
export function isStageKeyboardBlocked(ctx: KeyboardBlockContext): boolean {
  if (ctx.hasFullscreen || ctx.hasDialog || ctx.isContentEditable) return true
  return Boolean(ctx.tagName && INPUT_TAGS.has(ctx.tagName))
}

/**
 * Atalhos de teclado no modo foco (estilo Discord): Esc volta para a grade e
 * setas esquerda/direita alternam entre as lives assistidas.
 */
export function focusedStageKeyAction(input: {
  key: string
  watchedIds: string[]
  focusedId: string
  blocked: boolean
}): FocusedStageKeyAction | null {
  if (input.blocked) return null
  if (input.key === 'Escape') return { type: 'exit' }
  if (input.watchedIds.length < 2) return null
  if (input.key !== 'ArrowRight' && input.key !== 'ArrowLeft') return null
  const current = input.watchedIds.indexOf(input.focusedId)
  if (current === -1) return null
  const step = input.key === 'ArrowRight' ? 1 : -1
  const nextIndex = (current + step + input.watchedIds.length) % input.watchedIds.length
  return { type: 'focus', userId: input.watchedIds[nextIndex] }
}

/** Lê o contexto do DOM e aplica a ação no palco em foco, se houver. */
export function dispatchFocusedStageKey(
  e: Pick<KeyboardEvent, 'key' | 'preventDefault'>,
  opts: {
    watchedIds: string[]
    focusedId: string
    drawing: boolean
    setFocused: (id: string | null) => void
  }
): void {
  const active = document.activeElement as HTMLElement | null
  const blocked =
    opts.drawing ||
    isStageKeyboardBlocked({
      tagName: active?.tagName,
      isContentEditable: active?.isContentEditable,
      hasFullscreen: fullscreenElement() !== null,
      hasDialog: Boolean(document.querySelector('[role="dialog"]'))
    })
  const action = focusedStageKeyAction({
    key: e.key,
    watchedIds: opts.watchedIds,
    focusedId: opts.focusedId,
    blocked
  })
  if (!action) return
  e.preventDefault()
  opts.setFocused(action.type === 'exit' ? null : action.userId)
}
