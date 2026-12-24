import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react'
import { Modal, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { WebView, type WebViewMessageEvent } from 'react-native-webview'
import { onRealtimeOpen } from '../../../shared/api/realtime'
import { API_BASE_URL } from '../../../shared/lib/config'
import { useIncomingCallStore } from '../../call/store/incomingCallStore'
import type { RetroStory } from '../api/retrospectiva'
import { RETRO_BADGES } from '../lib/retroBadges.generated'
import { RETRO_HTML } from '../lib/retroHtml.generated'
import { runImageAction } from '../lib/retroImage'
import { badgeImage, emojiImage, parsePageMessage, replyScript, retroHtml } from '../lib/retroPage'
import { useRetrospectivaStore } from '../store/retrospectivaStore'

/** O app fica aberto por dias: de tempos em tempos, pergunta se já abriu (ou fechou). */
const CHECK_MS = 30 * 60_000
const NIGHT = '#1b0a4f'
/** A página fala com o próprio servidor (a foto do cartão), então tem a origem dele. */
const ORIGIN = new URL(API_BASE_URL).origin

/** Pergunta ao abrir, a cada conexão e de tempos em tempos. */
function useRetroWindow(): void {
  useEffect(() => {
    const { check, reset } = useRetrospectivaStore.getState()
    void check()
    const off = onRealtimeOpen(() => void check())
    const timer = setInterval(() => void check(), CHECK_MS)
    return () => {
      off()
      clearInterval(timer)
      reset()
    }
  }, [])
}

/** undefined enquanto a imagem do emoji não chega: a página só abre com tudo. */
function useEmojiImage(story: RetroStory): string | null | undefined {
  const [image, setImage] = useState<string | null>()
  useEffect(() => {
    let live = true
    void emojiImage(story).then((url) => live && setImage(url))
    return () => {
      live = false
    }
  }, [story])
  return image
}

/** A história em tela cheia: as telas do desktop, rodando num WebView (docs/adr/0133). */
function Historia({ story, year, onClose }: { story: RetroStory; year: number; onClose: () => void }) {
  const { top, bottom } = useSafeAreaInsets()
  const emoji = useEmojiImage(story)
  const web = useRef<ComponentRef<typeof WebView>>(null)
  const html = useMemo(
    () => (emoji === undefined ? null : retroHtml(RETRO_HTML, { story, year, insets: { top, bottom }, badge: badgeImage(story, RETRO_BADGES), emoji })),
    [story, year, top, bottom, emoji]
  )
  const onMessage = (event: WebViewMessageEvent): void => {
    const message = parsePageMessage(event.nativeEvent.data)
    if (!message) return
    if (message.type === 'close') return onClose()
    const reply = (ok: boolean) => web.current?.injectJavaScript(replyScript(message.id, ok))
    // Desistiu de escolher a pasta: a página não diz nada.
    void runImageAction(message.type, message.png, year).then(
      (done) => done && reply(true),
      () => reply(false)
    )
  }
  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View testID="retrospectiva" style={styles.fill}>
        {html ? (
          <WebView
            ref={web}
            originWhitelist={['*']}
            source={{ html, baseUrl: ORIGIN }}
            onMessage={onMessage}
            // Nada na página é link: qualquer navegação seria erro.
            onShouldStartLoadWithRequest={(request) => request.url === 'about:blank' || request.url.startsWith(ORIGIN)}
            style={styles.fill}
            overScrollMode="never"
            textZoom={100}
          />
        ) : null}
      </View>
    </Modal>
  )
}

/** Sabe se a retrospectiva está aberta e a mostra por cima do app. Montado no layout logado. */
export function RetrospectivaHost() {
  useRetroWindow()
  const story = useRetrospectivaStore((s) => s.story)
  const year = useRetrospectivaStore((s) => s.year)
  const hide = useRetrospectivaStore((s) => s.hide)

  // Tocou uma chamada: atender vem antes da história, que cobriria o toque.
  useEffect(() => useIncomingCallStore.subscribe((s) => s.call && hide()), [hide])

  return story ? <Historia story={story} year={year} onClose={hide} /> : null
}

const styles = StyleSheet.create({ fill: { flex: 1, backgroundColor: NIGHT } })
