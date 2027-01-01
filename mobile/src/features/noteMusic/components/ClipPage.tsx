import { useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { WebView } from 'react-native-webview'
import { createClipBridge, type ClipBridge } from '../lib/clipBridge'
import { NOTE_CLIP_HTML } from '../lib/noteClipHtml.generated'

// Uma origem https que não existe: o compressor de áudio do Chrome só funciona em página segura, e nada é buscado dela.
const SOURCE = { html: NOTE_CLIP_HTML, baseUrl: 'https://trecho.salinha.invalid/' }

/**
 * A página sem tela que corta e comprime o trecho no próprio aparelho, com o código do desktop (ADR 0165). Só existe
 * com a janela da música aberta; não navega, não lê arquivos do aparelho e não guarda nada.
 */
export function ClipPage({ onBridge }: { onBridge: (bridge: ClipBridge) => void }) {
  const web = useRef<WebView<object>>(null)
  const [bridge] = useState(() => createClipBridge((script) => web.current?.injectJavaScript(script)))
  const [generation, setGeneration] = useState(0)
  useEffect(() => {
    onBridge(bridge)
    return bridge.dispose
  }, [bridge, onBridge])
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.hidden}>
      <WebView
        key={generation}
        ref={web}
        testID="clip-page"
        source={SOURCE}
        onMessage={(e) => bridge.receive(e.nativeEvent.data)}
        // Música grande demais para a memória do aparelho: o Android encerra a página, e abre-se outra.
        onRenderProcessGone={() => {
          bridge.restart()
          setGeneration((g) => g + 1)
        }}
        originWhitelist={['*']}
        onShouldStartLoadWithRequest={() => false}
        allowFileAccess={false}
        allowFileAccessFromFileURLs={false}
        allowUniversalAccessFromFileURLs={false}
        cacheEnabled={false}
        domStorageEnabled={false}
        geolocationEnabled={false}
        javaScriptCanOpenWindowsAutomatically={false}
      />
    </View>
  )
}

const styles = StyleSheet.create({ hidden: { position: 'absolute', width: 1, height: 1, opacity: 0 } })
