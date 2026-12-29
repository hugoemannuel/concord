import { useEffect } from 'react'
import { BackHandler, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated'
import { WebView } from 'react-native-webview'
import { mediaSrc } from '../../../shared/lib/mediaUrl'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { isInCall, useCallSessionStore } from '../../call/store/callSessionStore'
import { useReduceMotion } from '../../profile/hooks/pauseSignals'
import { useServersStore } from '../../servers/store/serversStore'
import { serverScenePage } from '../lib/serverScenePage'
import { useServerLevelUpStore, type ServerLevelUpShow } from '../store/serverLevelUpStore'

// A cena mais longa dura 5 s: passou disso (com folga para a página abrir), fecha de qualquer jeito.
const SAFETY_MS = 9000
const STILL_MS = 3500

/** Fecha sozinha depois de `ms`, ou com o Voltar do Android. */
function useDismiss(key: number, ms: number): void {
  useEffect(() => {
    const close = (): void => useServerLevelUpStore.getState().close(key)
    const timer = setTimeout(close, ms)
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      close()
      return true
    })
    return () => {
      clearTimeout(timer)
      back.remove()
    }
  }, [key, ms])
}

interface SceneProps {
  up: ServerLevelUpShow
  name: string
  iconUrl: string | null
}

/** A mesma cena do desktop, numa página transparente. */
function MovingScene({ up, name, iconUrl }: SceneProps) {
  useDismiss(up.key, SAFETY_MS)
  const html = serverScenePage({ level: up.level, previous: up.previous, name, iconUrl, inCall: isInCall(useCallSessionStore.getState()) })
  return (
    <WebView
      originWhitelist={['*']}
      source={{ html }}
      onMessage={(e) => {
        if (e.nativeEvent.data === 'done') useServerLevelUpStore.getState().close(up.key)
      }}
      style={styles.web}
      containerStyle={styles.web}
      scrollEnabled={false}
      javaScriptEnabled
      androidLayerType="hardware"
    />
  )
}

/** Com "Remover animações" ligado no aparelho: só aparece e some. */
function StillScene({ up, name, iconUrl }: SceneProps) {
  useDismiss(up.key, STILL_MS)
  return (
    <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(200)} style={styles.still}>
      <Avatar name={name} uri={iconUrl} size={80} square />
      <Text style={styles.level}>{up.level}</Text>
      <Text numberOfLines={1} style={styles.name}>
        {name}
      </Text>
      <Text style={styles.badge}>Nível {up.level} do servidor</Text>
    </Animated.View>
  )
}

/**
 * Subida de nível do SERVIDOR, para quem está nele (regra em serverLevelCelebration): por cima do app e sem receber
 * toque, então a chamada e o chat continuam usáveis por baixo.
 */
export function ServerLevelUpOverlay() {
  const up = useServerLevelUpStore((s) => s.current)
  const mine = useServersStore((s) => s.servers.find((server) => server.id === up?.serverId))
  const reduced = useReduceMotion()
  if (!up) return null
  // O que veio junto (servidor do rank global, que pode não ser seu) vale mais que o da sua lista.
  const name = up.name ?? mine?.name ?? 'Servidor'
  const iconUrl = mediaSrc(up.iconUrl === undefined ? mine?.icon_url : up.iconUrl)
  const Scene = reduced ? StillScene : MovingScene
  return (
    <View key={up.key} testID="server-level-up" accessible accessibilityLiveRegion="polite" accessibilityLabel={`${name} subiu para o nível ${up.level}`} pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Scene up={up} name={name} iconUrl={iconUrl} />
    </View>
  )
}

const styles = StyleSheet.create({
  web: { flex: 1, backgroundColor: 'transparent' },
  still: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.lg, backgroundColor: 'rgba(8, 4, 20, 0.6)' },
  level: { color: colors.white, fontSize: 64, fontWeight: '700' },
  name: { color: colors.white, fontSize: fontSize.lg, fontWeight: '700' },
  badge: { color: colors.white, backgroundColor: colors.brand, borderRadius: radius.pill, overflow: 'hidden', paddingHorizontal: spacing.md, paddingVertical: spacing.xs, fontSize: fontSize.sm, fontWeight: '600' }
})
