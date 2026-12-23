import type { RetroStory } from '../../api/retrospectiva'

export interface TelaProps {
  story: RetroStory
  year: number
  /** Volta para a primeira tela (só o cartão usa). */
  onRestart: () => void
}
