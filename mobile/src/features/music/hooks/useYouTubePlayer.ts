import { useEffect, useRef, useState, type RefObject } from 'react'
import { AppState } from 'react-native'
import type { WebView } from 'react-native-webview'
import { YouTubeController } from '../lib/youtubeController'
import { readBridge, toPlayerScript } from '../lib/youtubePage'
import { musicEmbedSrc, readPlayerMessage } from '../lib/youtubePlayer'
import { targetSec } from '../lib/youtubeSync'
import { useMusicStore } from '../store/musicStore'

const TICK_MS = 500

const targetNow = (startedAt: number): number => targetSec(startedAt, useMusicStore.getState().serverOffsetMs, Date.now())

/** Liga um WebView com o player oficial à música da chamada (um por música: use `key`). */
export function useYouTubePlayer(
  videoId: string,
  startedAt: number,
  volume: number
): { ref: RefObject<WebView<object> | null>; src: string | null; blocked: boolean; onMessage: (raw: string) => void } {
  const ref = useRef<WebView<object>>(null)
  const controller = useRef<YouTubeController | null>(null)
  const [src] = useState(() => musicEmbedSrc(videoId, targetNow(startedAt)))
  const [blocked, setBlocked] = useState(false)

  useEffect(() => {
    const player = new YouTubeController({
      post: (message) => ref.current?.injectJavaScript(toPlayerScript(message)),
      now: Date.now,
      targetSec: () => targetNow(startedAt),
      onBlocked: setBlocked
    })
    controller.current = player
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') player.tick()
    }, TICK_MS)
    const app = AppState.addEventListener('change', (state) => (state === 'active' ? player.returnToScreen() : player.leaveScreen()))
    return () => {
      clearInterval(timer)
      app.remove()
    }
  }, [startedAt])

  useEffect(() => controller.current?.setVolume(volume), [volume, startedAt])

  const onMessage = (raw: string): void => {
    const bridge = readBridge(raw)
    const news = bridge && readPlayerMessage(bridge.origin, bridge.data)
    if (news) controller.current?.receive(news)
  }

  return { ref, src, blocked, onMessage }
}
