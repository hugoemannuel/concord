import { useRef } from 'react'
import { Keyboard, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewProps } from 'react-native'
import { useStableCallback } from '../../../shared/hooks/useStableCallback'
import { draggedToOlder } from '../lib/keyboardDrag'

type ScrollEvent = NativeSyntheticEvent<NativeScrollEvent>

/**
 * Arrastar a conversa para baixo fecha o teclado, como no WhatsApp; voltar para as novas não. O `keyboardDismissMode` do
 * Android só sabe fechar nos dois sentidos.
 */
export function useDragClosesKeyboard(onScroll: (e: ScrollEvent) => void): Required<Pick<ScrollViewProps, 'onScroll' | 'onScrollBeginDrag' | 'onScrollEndDrag'>> {
  const from = useRef<number | null>(null)
  return {
    onScrollBeginDrag: useStableCallback((e: ScrollEvent) => {
      from.current = Keyboard.isVisible() ? e.nativeEvent.contentOffset.y : null
    }),
    onScrollEndDrag: useStableCallback(() => {
      from.current = null
    }),
    onScroll: useStableCallback((e: ScrollEvent) => {
      if (draggedToOlder(from.current, e.nativeEvent.contentOffset.y)) {
        from.current = null
        Keyboard.dismiss()
      }
      onScroll(e)
    })
  }
}
