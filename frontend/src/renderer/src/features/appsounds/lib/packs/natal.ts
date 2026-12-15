import { SOUND_EVENTS, type SoundEvent } from '../events'
import type { ClipLoader, SoundPack } from './types'
import { bell, midi, seq } from './voices'

// Natal (temporada, ADR 0101): o único pacote com clipes gravados. As notas de
// sino, celesta e guizos foram geradas no ElevenLabs e montadas em lá maior, no
// mesmo volume percebido do pacote padrão (assets/natal/sons). As notas
// sintetizadas abaixo repetem os mesmos desenhos e ficam de reserva: tocam se o
// clipe não carregar.

export const NATAL_PACK_ID = 'natal'

const ring = (d: number, v: number) => (f: number, at: number) => bell(f, at, d, v)

const A5 = midi(81)
const Cs6 = midi(85)
const E6 = midi(88)
const A6 = midi(93)
const B6 = midi(95)
const Cs7 = midi(97)
const E7 = midi(100)
const A7 = midi(105)

/** Os clipes entram no app como data URL (?inline) e só carregam quando tocam. */
const files = import.meta.glob<string>('../../../../assets/natal/sons/*.mp3', {
  query: '?inline',
  import: 'default'
})

function clips(): Partial<Record<SoundEvent, ClipLoader>> {
  const out: Partial<Record<SoundEvent, ClipLoader>> = {}
  for (const event of SOUND_EVENTS) {
    const load = files[`../../../../assets/natal/sons/${event}.mp3`]
    if (load) out[event] = load
  }
  return out
}

export const natal: SoundPack = {
  id: NATAL_PACK_ID,
  label: 'Natal',
  description: 'Sinos, guizos e caixinha de música.',
  sounds: {
    message: seq(ring(0.5, 0.11), [E6, A6], 0.11),
    mention: seq(ring(0.5, 0.09), [E6, A6, Cs7], 0.1),
    ring: seq(ring(0.4, 0.09), [E7, Cs7, E7, Cs7, A6], 0.2),
    join: seq(ring(0.4, 0.12), [A6, E7], 0.1),
    leave: seq(ring(0.4, 0.12), [E7, A6], 0.1),
    userJoin: seq(ring(0.3, 0.09), [B6, E7, A7], 0.11),
    userLeave: seq(ring(0.35, 0.12), [E7, B6], 0.11),
    mute: seq(ring(0.12, 0.12), [Cs7, A6], 0.075),
    unmute: seq(ring(0.12, 0.12), [A6, Cs7], 0.075),
    deafen: seq(ring(0.14, 0.12), [A6, E6], 0.085),
    undeafen: seq(ring(0.14, 0.12), [E6, A6], 0.085),
    liveStart: seq(ring(0.35, 0.07), [A6, Cs7, E7, A7], 0.07),
    liveEnd: seq(ring(0.35, 0.07), [A7, E7, Cs7, A6], 0.07),
    liveJoin: bell(A7, 0, 0.24, 0.11),
    lock: seq(ring(0.14, 0.13), [Cs6, A5], 0.07),
    unlock: seq(ring(0.14, 0.13), [A5, Cs6], 0.07),
    knock: seq(ring(0.16, 0.13), [A5, A5, E6], 0.18),
    update: seq(ring(0.45, 0.08), [A6, Cs7, E7, A7], 0.13)
  },
  clips: clips()
}
