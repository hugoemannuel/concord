import type { Note } from '../../../call/lib/sounds'
import type { SoundEvent } from '../events'

/** Carrega um clipe gravado que vem no app: uma data URL de áudio, sob demanda. */
export type ClipLoader = () => Promise<string>

export interface SoundPack {
  id: string
  label: string
  /** Uma linha para a pessoa saber o clima antes de ouvir. */
  description: string
  sounds: Record<SoundEvent, Note[]>
  /**
   * Clipes gravados que tocam no lugar das notas (pacote Natal). Evento sem
   * clipe, ou clipe que não tocou, fica com as notas de `sounds`.
   */
  clips?: Partial<Record<SoundEvent, ClipLoader>>
}
