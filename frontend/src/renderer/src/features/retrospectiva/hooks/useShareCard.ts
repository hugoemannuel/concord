import { useEffect, useRef, useState, type RefObject } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import type { RetroStory } from '../api/retrospectiva'
import { canShareImage, copyCard, paintShareCard, saveCard, shareCard } from '../lib/shareImage'

type CardState = 'desenhando' | 'pronto' | 'falhou'

interface ShareCard {
  canvas: RefObject<HTMLCanvasElement | null>
  state: CardState
  save: () => void
  copy: () => void
  /** null = este aparelho não compartilha arquivo. */
  share: (() => void) | null
}

/** O cartão desenhado no canvas e o que dá para fazer com ele. */
export function useShareCard(story: RetroStory, year: number): ShareCard {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [state, setState] = useState<CardState>('desenhando')
  const [shareable] = useState(canShareImage)

  useEffect(() => {
    let alive = true
    paintShareCard(canvas.current!, story).then(
      () => alive && setState('pronto'),
      () => alive && setState('falhou')
    )
    return () => {
      alive = false
    }
  }, [story])

  const run = (action: (c: HTMLCanvasElement) => Promise<unknown>, done: string | null, failed: string): void => {
    action(canvas.current!).then(
      () => done && showToast.success(done),
      () => showToast.error(failed)
    )
  }
  return {
    canvas,
    state,
    save: () => run((c) => saveCard(c, year), 'Imagem salva', 'Não deu para salvar a imagem.'),
    copy: () => run(copyCard, 'Imagem copiada', 'Não deu para copiar a imagem.'),
    share: shareable ? () => run((c) => shareCard(c, year), null, 'Não deu para compartilhar.') : null
  }
}
