import { useEffect } from 'react'
import { Pressable, StyleSheet, Text } from 'react-native'
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated'
import { useToastStore, type ToastAction } from '../store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../theme/tokens'

/** Quanto o aviso fica na tela. */
export const TOAST_MS = 2500
/** Com botão: dá tempo de ler e tocar nele. */
export const TOAST_ACTION_MS = 8000

function ToastButton({ toastId, action }: { toastId: number; action: ToastAction }) {
  const press = (): void => {
    useToastStore.getState().dismiss(toastId)
    action.run()
  }
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={action.label} onPress={press} style={styles.button}>
      <Text style={styles.buttonText}>{action.label}</Text>
    </Pressable>
  )
}

/** Mostra o aviso do toastStore no rodapé, por cima de tudo; tocar fecha. */
export function ToastHost() {
  const toast = useToastStore((s) => s.current)
  const dismiss = useToastStore((s) => s.dismiss)

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => dismiss(toast.id), toast.action ? TOAST_ACTION_MS : TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast, dismiss])

  if (!toast) return null
  return (
    <Animated.View key={toast.id} entering={FadeInDown.duration(160)} exiting={FadeOutDown.duration(160)} style={styles.wrap} pointerEvents="box-none">
      <Pressable accessibilityRole="alert" onPress={() => dismiss(toast.id)} style={[styles.toast, toast.tone === 'error' && styles.error]}>
        <Text style={[styles.text, toast.action && styles.withAction]}>{toast.text}</Text>
        {toast.action ? <ToastButton toastId={toast.id} action={toast.action} /> : null}
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: 96, alignItems: 'center' },
  toast: {
    maxWidth: 480,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.bgFloating,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.borderNormal,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    elevation: 8
  },
  withAction: { flexShrink: 1, textAlign: 'left' },
  button: { minHeight: MIN_TOUCH, justifyContent: 'center', paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgAccent },
  buttonText: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '700' },
  error: { borderColor: colors.red },
  text: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600', textAlign: 'center' }
})
