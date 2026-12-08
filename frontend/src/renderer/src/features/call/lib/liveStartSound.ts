// Som da live (ADR 0089): quando outra pessoa abre transmissão na minha call,
// toca o som que ela escolheu no perfil no lugar do "Live começou". Quem ouve
// manda: se trocou ou desligou o "Live começou" nos sons do app, vale a escolha
// dele; ensurdecido, pessoa silenciada, mesa no zero ou falha tocam o padrão.

import type { CallSoundUser } from './profileSound'
import { playProfileSound, type ProfileSoundDeps } from './profileSoundListener'

export interface LiveStartSoundDeps extends ProfileSoundDeps {
  /** Quem ouve escolheu o próprio som (ou nenhum) para o "Live começou". */
  listenerChoseOwn: () => boolean
  deafened: () => boolean
}

/** Quem abriu a live, pelo call:screen (o UserInfo do backend), ou null. */
export function liveStarterOf(event: { type: string; payload: unknown }): CallSoundUser | null {
  if (event.type !== 'call:screen') return null
  const p = event.payload as { active?: boolean; user?: CallSoundUser } | null
  return p?.active === true && p.user?.id ? p.user : null
}

/** O "Live começou" do evento: o som da live de quem abriu ou o padrão. */
export async function playLiveStartSound(
  event: { type: string; payload: unknown },
  deps: LiveStartSoundDeps
): Promise<void> {
  const user = liveStarterOf(event)
  if (!user || deps.listenerChoseOwn()) {
    deps.playDefault('live')
    return
  }
  await playProfileSound('live', user, deps, deps.deafened())
}
