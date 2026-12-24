import type { MediaChange } from '../../profile/lib/profileValidation'

/** A imagem que a tela mostra: a escolhida agora, nenhuma ou a salva. */
export function shownImage(change: MediaChange, saved: string | null | undefined): string | null {
  if (change.kind === 'set') return change.previewUrl
  return change.kind === 'remove' ? null : (saved ?? null)
}
