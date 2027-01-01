import { useEffect } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useKeyboardOverlap } from '../hooks/useKeyboardOverlap'
import { useToastStore, type Toast, type ToastAction } from '../store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../theme/tokens'
import { SwipeAway } from './SwipeAway'
import { Touchable } from './Touchable'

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
    <Touchable accessibilityLabel={action.label} onPress={press} style={styles.button}>
      <Text style={styles.buttonText}>{action.label}</Text>
    </Touchable>
  )
}

/** Longe do rodapé: não cobre o campo de mensagem nem o painel de baixo. */
const ABOVE_FOOTER = 96

function ToastCard({ toast, onDismiss }: { toast: Toast; onDismiss: () => void }) {
  const { bottom } = useSafeAreaInsets()
  const { ref, overlap, onLayout } = useKeyboardOverlap()
  return (
    <View ref={ref} testID="aviso" onLayout={onLayout} pointerEvents="box-none" style={[styles.area, { paddingBottom: overlap > 0 ? overlap + spacing.md : bottom + ABOVE_FOOTER }]}>
      <Animated.View entering={FadeInDown.duration(160)} exiting={FadeOutDown.duration(160)} pointerEvents="box-none">
        <SwipeAway edge="down" onAway={onDismiss} testID="aviso-arrastar">
          <Pressable accessibilityRole="alert" accessibilityLiveRegion="polite" onPress={onDismiss} style={[styles.toast, toast.tone === 'error' && styles.error]}>
            <Text style={[styles.text, toast.action && styles.withAction]}>{toast.text}</Text>
            {toast.action ? <ToastButton toastId={toast.id} action={toast.action} /> : null}
          </Pressable>
        </SwipeAway>
      </Animated.View>
    </View>
  )
}

/** Mostra o aviso do toastStore no rodapé (ou em cima do teclado), por cima de tudo; tocar ou arrastar para fora fecha. */
export function ToastHost() {
  const toast = useToastStore((s) => s.current)
  const dismiss = useToastStore((s) => s.dismiss)

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => dismiss(toast.id), toast.action ? TOAST_ACTION_MS : TOAST_MS)
    return () => clearTimeout(timer)
  }, [toast, dismiss])

  return toast ? <ToastCard key={toast.id} toast={toast} onDismiss={() => dismiss(toast.id)} /> : null
}

const styles = StyleSheet.create({
  area: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'flex-end', paddingHorizontal: spacing.lg },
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
