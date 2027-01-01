import { useState } from 'react'
import type { Size } from '../lib/cropBox'
import type { EditState } from '../lib/editState'
import { itemSize } from '../lib/itemCanvas'
import type { TextLayer } from '../lib/layers'
import { newText, writtenText } from '../lib/texts'
import { viewportOf } from '../lib/viewport'
import type { Items } from './useItems'

export type TextStyle = Pick<TextLayer, 'color' | 'filled'>

export interface TextTool {
  /** O texto sendo escrito; null = não está escrevendo. */
  draft: TextLayer | null
  start: (layer?: TextLayer) => void
  change: (patch: Partial<TextLayer>) => void
  /** Põe o texto na foto; vazio, apaga. */
  finish: () => void
  cancel: () => void
}

/** Escrever por cima da foto: texto novo (com a última cor usada) ou um que já está nela. */
export function useTextTool(natural: Size | undefined, now: EditState, items: Items): TextTool {
  const [draft, setDraft] = useState<TextLayer | null>(null)
  const [style, setStyle] = useState<TextStyle>({ color: '#ffffff', filled: false })
  if (!natural) return { draft: null, start: () => {}, change: () => {}, finish: () => {}, cancel: () => {} }
  const { image, view } = viewportOf(natural, now, natural, false)

  const finish = (): void => {
    if (!draft) return
    setDraft(null)
    const written = writtenText(draft, (layer) => itemSize(layer, image), view)
    if (!written) return items.remove(draft.id)
    items.put(written)
    items.select(written.id)
  }
  return {
    draft,
    start: (layer) => setDraft(layer ?? newText(now.crop, view, image, style)),
    change: (patch) => {
      if (!draft) return
      const next = { ...draft, ...patch }
      setDraft(next)
      setStyle({ color: next.color, filled: next.filled })
    },
    finish,
    cancel: () => setDraft(null)
  }
}
