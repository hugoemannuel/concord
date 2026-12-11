// O WebView é nativo: no Jest vira uma View que guarda as props (o teste dispara onMessage).
import { View } from 'react-native'

export function WebView(props: Record<string, unknown>) {
  return <View testID="webview" {...props} />
}
export default WebView
