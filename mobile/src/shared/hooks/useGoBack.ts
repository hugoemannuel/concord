import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import { goBack, type BackTarget } from '../lib/goBack'

/** O voltar de toda rota do app: a tela de trás ou, sem nenhuma, o início (`fallback`). */
export function useGoBack(fallback: BackTarget = '/'): () => void {
  const router = useRouter()
  return useCallback(() => goBack(router, fallback), [router, fallback])
}
