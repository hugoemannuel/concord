import { useRouter } from 'expo-router'
import { useCallback } from 'react'

/** Volta para a tela anterior; aberta direto por um link, vai para o início. */
export function useGoBack(): () => void {
  const router = useRouter()
  return useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), [router])
}
