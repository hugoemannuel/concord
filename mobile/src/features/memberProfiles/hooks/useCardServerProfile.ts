import { useState } from 'react'
import { overlayProfile, type MemberProfile } from '../lib/memberProfile'
import { useServerProfiles } from './useServerProfiles'

export interface CardServerProfile {
  /** O perfil próprio da pessoa neste servidor (undefined = só tem o global). */
  own?: MemberProfile
  showingGlobal: boolean
  /** Servidor do cartão (apelido, cargos); undefined ao olhar o global. */
  cardServerId?: string
  /** Servidor cujo perfil está na tela agora (undefined = o global). */
  shownServerId?: string
}

/** O que o cartão mostra de quem foi aberto num servidor. */
export function cardServerProfile(
  serverId: string | undefined,
  own: MemberProfile | undefined,
  wantsGlobal: boolean
): CardServerProfile {
  if (!own) return { showingGlobal: false, cardServerId: serverId }
  const shown = wantsGlobal ? undefined : serverId
  return { own, showingGlobal: wantsGlobal, cardServerId: shown, shownServerId: shown }
}

type Shown = Parameters<typeof overlayProfile>[0]

/** Cartão de perfil: o perfil do servidor aberto e o "ver o global". */
export function useCardServerProfile(userId: string, serverId: string | undefined) {
  const own = useServerProfiles(serverId)[userId]
  const [wantsGlobal, setWantsGlobal] = useState(false)
  const card = cardServerProfile(serverId, own, wantsGlobal)
  return {
    ...card,
    toggle: () => setWantsGlobal((g) => !g),
    look: <T extends Shown>(profile: T): T => (card.showingGlobal ? profile : overlayProfile(profile, own))
  }
}
