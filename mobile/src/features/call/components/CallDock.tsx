import { useNavigationContainerRef, usePathname, useRouter } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../shared/theme/tokens'
import { hasCallRoute, showsCallDock, type RouteStack } from '../lib/callRoute'
import { isInCall, useCallSessionStore } from '../store/callSessionStore'
import { CallBar } from './CallBar'

/** A chamada minimizada em cima das outras telas: dá para continuar falando enquanto olha outros chats. */
export function CallDock({ onLeave }: { onLeave: () => void }) {
  const router = useRouter()
  const navigation = useNavigationContainerRef()
  const shown = showsCallDock(usePathname())
  const inCall = useCallSessionStore(isInCall)
  if (!shown || !inCall) return null
  // Chat aberto pela própria chamada: volta para ela em vez de empilhar outra igual.
  const open = (): void => (hasCallRoute(navigation.current?.getRootState() as RouteStack | undefined) ? router.dismissTo('/chamada') : router.push('/chamada'))
  return (
    <View style={styles.dock}>
      <CallBar onOpen={open} onLeave={onLeave} />
    </View>
  )
}

const styles = StyleSheet.create({ dock: { paddingVertical: spacing.xs } })
