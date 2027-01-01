import type { ClipRange } from '../lib/noteMusic'
import { cutSong } from '../lib/clip/cutSong'
import { songTitle } from '../lib/clip/songTags'

// A página sem tela que corta a música da nota no app Android (ADR 0165): o
// mesmo código do desktop, num WebView. O app manda o arquivo em pedaços de
// base64 e recebe de volta só o trecho. Gerada por scripts/build-note-clip.mjs.

export type ClipReply =
  | { type: 'ready' }
  | { type: 'opened'; title: string | null }
  | { type: 'clip'; base64: string; mimeType: string; durationMs: number }
  | { type: 'failed' }

const CHUNK = 0x8000

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += CHUNK) binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  return btoa(binary)
}

const fromBase64 = (text: string): Uint8Array => Uint8Array.from(atob(text), (c) => c.charCodeAt(0))

export function createClipPage(post: (reply: ClipReply) => void) {
  let parts: Uint8Array[] = []
  let song = new ArrayBuffer(0)
  return {
    /** Um pedaço do arquivo; `first` descarta o arquivo anterior. */
    push(base64: string, first: boolean): void {
      if (first) parts = []
      parts.push(fromBase64(base64))
    },
    /** O arquivo chegou inteiro: responde com o nome da música. */
    open(): void {
      const joined = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0))
      let at = 0
      for (const part of parts) {
        joined.set(part, at)
        at += part.length
      }
      parts = []
      song = joined.buffer
      post({ type: 'opened', title: songTitle(song) })
    },
    async cut(range: ClipRange, songMs: number): Promise<void> {
      try {
        const clip = await cutSong(song.slice(0), range, songMs)
        post({ type: 'clip', base64: toBase64(clip.data), mimeType: clip.type, durationMs: clip.durationMs })
      } catch {
        post({ type: 'failed' })
      }
    }
  }
}

interface AppWindow {
  ReactNativeWebView?: { postMessage: (text: string) => void }
  noteClip?: ReturnType<typeof createClipPage>
}

const host = globalThis as AppWindow
if (host.ReactNativeWebView) {
  const post = (reply: ClipReply): void => host.ReactNativeWebView?.postMessage(JSON.stringify(reply))
  host.noteClip = createClipPage(post)
  post({ type: 'ready' })
}
