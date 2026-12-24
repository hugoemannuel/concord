import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import type { ProfileData } from '../lib/profileTypes'
import { applyUserUpdate } from '../lib/userUpdate'

/** Alguém mudou nome, foto ou perfil: atualiza onde a pessoa aparece. */
export function useUserUpdates(): void {
  useEffect(
    () =>
      onWsEvent((event) => {
        if (event.type !== 'user:update') return
        const profile = (event.payload as { user?: ProfileData } | null)?.user
        if (profile?.id) applyUserUpdate(profile)
      }),
    []
  )
}
