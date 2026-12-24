// Cópia do desktop (frontend/src/renderer/src/features/appsounds/lib/packs/types.ts): aqui sem clipes gravados.
import type { Note } from '../../../call/lib/sounds/soundNotes'
import type { SoundEvent } from '../events'

export interface SoundPack {
  id: string
  label: string
  /** Uma linha para a pessoa saber o clima antes de ouvir. */
  description: string
  sounds: Record<SoundEvent, Note[]>
}
