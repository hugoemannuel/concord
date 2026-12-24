import type { SoundName } from '../../call/lib/sounds/soundNotes'
import type { SoundSource } from '../../call/lib/sounds/soundPlayer'
import { resolveSound, type AppSoundSettings, type CustomSounds } from './choice'
import { isSoundEvent } from './events'

/** O som que a pessoa escolheu para o evento; null = sem som. */
export function chooseSound(name: SoundName, settings: AppSoundSettings, custom: CustomSounds, apiBase: string): SoundSource | null {
  if (!isSoundEvent(name)) return null
  const sound = resolveSound(name, settings, custom, apiBase)
  if (sound.kind === 'off') return null
  if (sound.kind === 'file') return { key: `${sound.src}:${sound.gain}`, uri: sound.src, gain: sound.gain }
  return { key: `${settings.events[name] ?? ''}:${settings.pack}:${name}:${sound.gain}`, notes: sound.notes, gain: sound.gain }
}
