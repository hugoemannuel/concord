import { useImperativeHandle, type Ref } from 'react'
import { View, type ViewProps } from 'react-native'

/** O que o app mandou a página rodar (a resposta a um pedido dela). */
export const injected: string[] = []

// No Jest o WebView vira uma View que guarda as props (html, onMessage) para o teste ler e chamar.
export function WebView({ ref, ...props }: ViewProps & { source?: { html: string }; onMessage?: (e: { nativeEvent: { data: string } }) => void; ref?: Ref<{ injectJavaScript: (js: string) => void }> }) {
  useImperativeHandle(ref, () => ({ injectJavaScript: (js) => void injected.push(js) }))
  return <View testID="webview" {...props} />
}
