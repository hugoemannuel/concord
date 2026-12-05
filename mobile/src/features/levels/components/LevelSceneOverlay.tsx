import { useEffect, useState } from 'react'
import { AccessibilityInfo, StyleSheet, View } from 'react-native'
import { WebView, type WebViewMessageEvent } from 'react-native-webview'
import { LEVEL_SCENE_HTML } from '../lib/levelSceneHtml.generated'
import { useLevelSceneStore } from '../store/levelSceneStore'
import { useLevelSceneTrigger } from '../hooks/useLevelSceneTrigger'

// A cena mais longa (lendária) dura ~9 s: passou disso, fecha de qualquer jeito.
const SAFETY_MS = 15000

/**
 * A cena de marco de nível do desktop (moedas, vinhas, buraco negro, orgulho do 24...) por cima do
 * app, num WebView transparente que roda o mesmo código de canvas (docs/adr/0083). Nunca recebe
 * toque; some quando a página avisa o fim. Com "reduzir movimento" do sistema, não aparece.
 */
export function LevelSceneOverlay() {
  useLevelSceneTrigger()
  const scene = useLevelSceneStore((s) => s.scene)
  const clear = useLevelSceneStore((s) => s.clear)
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced).catch(() => undefined)
  }, [])
  useEffect(() => {
    if (!scene) return
    if (reduced) return clear()
    const timer = setTimeout(clear, SAFETY_MS)
    return () => clearTimeout(timer)
  }, [scene, reduced, clear])
  if (!scene || reduced) return null
  const onMessage = (e: WebViewMessageEvent) => {
    if (e.nativeEvent.data === 'done') clear()
  }
  return (
    <View testID="level-scene" pointerEvents="none" style={StyleSheet.absoluteFill}>
      <WebView
        key={scene.key}
        originWhitelist={['*']}
        source={{ html: LEVEL_SCENE_HTML }}
        injectedJavaScriptBeforeContentLoaded={`window.__LEVEL_SCENE__=${JSON.stringify({ level: scene.level, previous: scene.previous })};true;`}
        onMessage={onMessage}
        style={styles.web}
        containerStyle={styles.web}
        scrollEnabled={false}
        javaScriptEnabled
        androidLayerType="hardware"
      />
    </View>
  )
}

const styles = StyleSheet.create({ web: { flex: 1, backgroundColor: 'transparent' } })
