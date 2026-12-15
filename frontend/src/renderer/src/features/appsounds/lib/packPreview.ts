import type { Note } from '../../call/lib/sounds'
import { packClipKey, type ClipLoader, type SoundPack } from './packs'

export interface PackPreviewDeps {
  playNotes: (notes: Note[], opts: { gain: number }) => void
  playClip: (key: string, src: string, gain: number, load?: ClipLoader) => Promise<boolean>
}

/**
 * Prévia de um pacote (Configurações → Notificações): a menção mostra bem o
 * clima de cada um. Pacote com clipe gravado toca o clipe; se não der, as notas.
 */
export function previewPack(pack: SoundPack, gain: number, deps: PackPreviewDeps): void {
  const notes = pack.sounds.mention
  const load = pack.clips?.mention
  if (!load) {
    deps.playNotes(notes, { gain })
    return
  }
  void deps.playClip('preview', packClipKey(pack.id, 'mention'), gain, load).then((ok) => {
    if (!ok) deps.playNotes(notes, { gain })
  })
}
