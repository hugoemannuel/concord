import { useFocusEffect } from 'expo-router'
import { useCallback } from 'react'
import { useGoBack } from '../../../shared/hooks/useGoBack'

/**
 * Fecha a tela quando o motivo dela acaba, só com ela na frente: com outra por cima (o chat, um perfil), o "voltar"
 * tiraria a que a pessoa está usando; esta fecha quando ela voltar.
 */
export function useCloseWhen(over: boolean): void {
  const goBack = useGoBack()
  useFocusEffect(
    useCallback(() => {
      if (over) goBack()
    }, [over, goBack])
  )
}
