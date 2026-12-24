import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, type StyleProp, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

/** Tela inteira que encolhe com o teclado: o campo com o cursor não fica atrás dele. */
export function KeyboardScreen({ style, children }: { style: StyleProp<ViewStyle>; children: ReactNode }) {
  // O layout do app já desceu a tela pela área segura, e o KeyboardAvoidingView mede a posição relativa ao pai.
  const { top } = useSafeAreaInsets()
  return (
    <KeyboardAvoidingView style={style} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={top}>
      {children}
    </KeyboardAvoidingView>
  )
}
