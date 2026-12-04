import { useRouter } from 'expo-router'
import { useCallback } from 'react'

/** Abre o cartão de perfil de uma pessoa (rota `/perfil/<id>`); de um servidor, leva o servidor (apelido e cargos de lá). */
export function useOpenProfile(serverId?: string): (userId: string) => void {
  const router = useRouter()
  return useCallback(
    (userId) => router.push({ pathname: '/perfil/[id]', params: serverId ? { id: userId, servidor: serverId } : { id: userId } }),
    [router, serverId]
  )
}
