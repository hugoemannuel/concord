// Cópia adaptada do desktop (frontend/src/renderer/src/features/plugins/components/PluginFrame.tsx): o iframe mora numa WebView.
import { useEffect, useRef, useState } from 'react'
import { StyleSheet } from 'react-native'
import { WebView } from 'react-native-webview'
import { colors } from '../../../shared/theme/tokens'
import { openWeb } from '../../../shared/lib/openWeb'
import { newUuid } from '../../../shared/lib/uuid'
import type { EmitToPlugin } from '../hooks/usePluginSession'
import { createBridge, type Bridge } from '../lib/bridge/bridge'
import { HOST_ORIGIN, hostPageHtml } from '../lib/bridge/hostPage'
import type { PluginHost } from '../lib/bridge/methods'
import { PROTOCOL } from '../lib/bridge/protocol'
import { readPluginTheme } from '../lib/bridge/theme'
import type { PluginPermission } from '../lib/permissions'
import type { PluginFrameSpec } from '../lib/pluginFrame'

interface PluginFrameProps {
  title: string
  spec: PluginFrameSpec
  /** O que a ponte libera (a ficha pede e a pessoa aceitou). */
  permissions: PluginPermission[]
  createHost: () => PluginHost
  /** Liga os eventos do app ao plugin; devolve o "desligar". */
  subscribe: (emit: EmitToPlugin) => () => void
  onLoad: () => void
  /** A página tentou ir para outro endereço. */
  onLeft: () => void
  /** O Android encerrou a página. */
  onCrash: () => void
}

/** Link que o plugin abre: só site, no navegador do celular. */
function openOutside(url: string): void {
  if (/^https?:\/\//i.test(url)) openWeb(url)
}

/**
 * A página de um plugin, isolada (docs/adr/0159): um iframe com sandbox dentro de uma página nossa, numa WebView
 * sem cookies, sem arquivos do aparelho e que não sai do lugar. As opções valem do começo ao fim: para trocar de
 * plugin, de canal ou de permissões, remonte com outra `key`.
 */
export function PluginFrame(props: PluginFrameProps) {
  const web = useRef<WebView<object>>(null)
  const bridge = useRef<Bridge>(null)
  const options = useRef(props)
  const [page] = useState(() => {
    const instance = newUuid()
    const start = { salinha: PROTOCOL, tipo: 'inicio' as const, instancia: instance, tema: readPluginTheme(), permissoes: props.permissions }
    return { instance, source: { html: hostPageHtml({ title: props.title, spec: props.spec, start }), baseUrl: `${HOST_ORIGIN}/` } }
  })

  useEffect(() => {
    const { permissions, createHost, subscribe, onLoad, onLeft } = options.current
    const opened = createBridge({
      instance: page.instance,
      permissions,
      host: createHost(),
      run: (script) => web.current?.injectJavaScript(script),
      onLoad,
      onLeft
    })
    bridge.current = opened
    const stopEvents = subscribe(opened.emit)
    return () => {
      stopEvents()
      opened.dispose()
    }
  }, [page])

  return (
    <WebView
      ref={web}
      source={page.source}
      onMessage={(e) => bridge.current?.receive(e.nativeEvent.data)}
      // Toda página nova passa pela pergunta, e a resposta é não: a hospedeira nunca sai do lugar.
      originWhitelist={['*']}
      onShouldStartLoadWithRequest={() => false}
      onOpenWindow={(e) => openOutside(e.nativeEvent.targetUrl)}
      onRenderProcessGone={props.onCrash}
      allowFileAccess={false}
      allowFileAccessFromFileURLs={false}
      allowUniversalAccessFromFileURLs={false}
      cacheEnabled={false}
      domStorageEnabled={false}
      geolocationEnabled={false}
      javaScriptCanOpenWindowsAutomatically={false}
      mixedContentMode="never"
      saveFormDataDisabled
      sharedCookiesEnabled={false}
      thirdPartyCookiesEnabled={false}
      webviewDebuggingEnabled={false}
      style={styles.web}
      containerStyle={styles.web}
    />
  )
}

const styles = StyleSheet.create({ web: { flex: 1, backgroundColor: colors.bgPrimary } })
