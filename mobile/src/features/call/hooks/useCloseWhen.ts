import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback } from 'react'

/**
 * Fecha a tela quando o motivo dela acaba, só com ela na frente: com outra por cima (o chat, um perfil), o "voltar"
 * tiraria a que a pessoa está usando; esta fecha quando ela voltar.
 */
export function useCloseWhen(over: boolean): void {
  const router = useRouter()
  useFocusEffect(
    useCallback(() => {
      if (!over) return
      if (router.canGoBack()) router.back()
      else router.replace('/')
    }, [over, router])
  )
}
