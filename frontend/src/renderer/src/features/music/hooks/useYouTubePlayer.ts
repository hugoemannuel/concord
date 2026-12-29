import { useEffect, useRef, useState, type RefObject } from 'react'
import { YouTubeController } from '../lib/youtubeController'
import { musicEmbedSrc, readPlayerMessage, YOUTUBE_ORIGIN } from '../lib/youtubePlayer'
import { videoTargetSec } from '../lib/music'
import { useMusicStore } from '../store/musicStore'

const TICK_MS = 500

const targetNow = (startedAt: number): number =>
  videoTargetSec({
    startedAt,
    nowMs: Date.now(),
    serverOffsetMs: useMusicStore.getState().serverOffsetMs,
    audioLatencyMs: 0
  })

/** Liga um iframe do player oficial à música da call (um por música: use `key`). */
export function useYouTubePlayer(
  videoId: string,
  startedAt: number,
  volume: number
): { ref: RefObject<HTMLIFrameElement | null>; src: string | null; blocked: boolean } {
  const ref = useRef<HTMLIFrameElement>(null)
  const controller = useRef<YouTubeController | null>(null)
  const [src] = useState(() => musicEmbedSrc(videoId, targetNow(startedAt)))
  const [blocked, setBlocked] = useState(false)

  useEffect(() => {
    const player = new YouTubeController({
      post: (message) => ref.current?.contentWindow?.postMessage(message, YOUTUBE_ORIGIN),
      now: Date.now,
      targetSec: () => targetNow(startedAt),
      onBlocked: setBlocked
    })
    controller.current = player
    const onMessage = (e: MessageEvent): void => {
      if (e.source !== ref.current?.contentWindow) return
      const news = readPlayerMessage(e.origin, e.data)
      if (news) player.receive(news)
    }
    window.addEventListener('message', onMessage)
    const timer = setInterval(() => player.tick(), TICK_MS)
    return () => {
      window.removeEventListener('message', onMessage)
      clearInterval(timer)
    }
  }, [startedAt])

  useEffect(() => controller.current?.setVolume(volume), [volume, startedAt])

  return { ref, src, blocked }
}
