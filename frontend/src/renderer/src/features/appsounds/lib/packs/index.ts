import { SOUNDS } from '../../../call/lib/sounds'
import { natalSeasonOpen } from '../../../seasonal/lib/natalSeason'
import { SOUND_EVENTS, type SoundEvent } from '../events'
import { bolhas } from './bolhas'
import { cristal } from './cristal'
import { discreto } from './discreto'
import { espacial } from './espacial'
import { fliperama } from './fliperama'
import { marimba } from './marimba'
import { natal, NATAL_PACK_ID } from './natal'
import type { ClipLoader, SoundPack } from './types'

export type { ClipLoader, SoundPack } from './types'

export const DEFAULT_PACK_ID = 'salinha'

/** Os sons de sempre do app (call/lib/sounds), como um pacote. */
const salinha: SoundPack = {
  id: DEFAULT_PACK_ID,
  label: 'Padrão Salinha',
  description: 'Os sons de sempre do app.',
  sounds: Object.fromEntries(SOUND_EVENTS.map((e) => [e, SOUNDS[e]])) as SoundPack['sounds']
}

/**
 * Pacotes na ordem da tela. Todos sintetizados aqui, menos o Natal, que também
 * traz clipes gravados (gerados para a Salinha: nenhum arquivo de terceiros).
 */
export const SOUND_PACKS: SoundPack[] = [salinha, natal, fliperama, marimba, espacial, cristal, bolhas, discreto]

/**
 * Os pacotes que a pessoa pode escolher agora: o Natal só existe durante a
 * temporada (ADR 0101). Depois dela sai da lista e quem o tinha escolhido volta
 * ao padrão, sem nada para desfazer.
 */
export function listedPacks(): SoundPack[] {
  return natalSeasonOpen() ? SOUND_PACKS : SOUND_PACKS.filter((p) => p.id !== NATAL_PACK_ID)
}

/** O pacote do id; desconhecido (saiu, fora de temporada ou de uma versão nova) cai no padrão. */
export function findPack(id: string): SoundPack {
  return listedPacks().find((p) => p.id === id) ?? salinha
}

export function packSound(packId: string, event: SoundEvent) {
  return findPack(packId).sounds[event]
}

/** O clipe gravado do evento nesse pacote, se ele tiver. */
export function packClip(packId: string, event: SoundEvent): ClipLoader | undefined {
  return findPack(packId).clips?.[event]
}

/** Como o tocador de clipes identifica (e guarda) o clipe de um pacote. */
export function packClipKey(packId: string, event: SoundEvent): string {
  return `pack:${packId}:${event}`
}
