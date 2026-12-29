import { View } from 'react-native'
import { WebView } from 'react-native-webview'
import { openWeb } from '../../../shared/lib/openWeb'
import { API_BASE_URL } from '../../../shared/lib/config'
import { isPlayerUrl } from '../lib/embedView'
import { embedStyles } from './embedStyles'

/** Sem saber de que site veio o pedido, o player do YouTube recusa tocar ("erro 153"). */
const HEADERS = { Referer: `${API_BASE_URL}/` }

/** O vídeo tocando dentro da conversa, no lugar da imagem. O que não é o player abre como qualquer link. */
export function YoutubePlayer({ src, title }: { src: string; title: string }) {
  return (
    <View style={embedStyles.image}>
      <WebView
        accessibilityLabel={title}
        source={{ uri: src, headers: HEADERS }}
        style={{ backgroundColor: 'transparent' }}
        originWhitelist={['https://*']}
        allowsFullscreenVideo
        mediaPlaybackRequiresUserAction={false}
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={({ url }) => {
          if (isPlayerUrl(url)) return true
          if (/^https:/i.test(url)) openWeb(url)
          return false
        }}
      />
    </View>
  )
}
