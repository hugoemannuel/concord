import { YOUTUBE_ORIGIN } from './youtubePlayer'

// A página do WebView: só o player oficial e a ponte entre ele e o app.

/** src vem de musicEmbedSrc (id conferido e parâmetros codificados). */
export function youtubePage(src: string): string {
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#000"><iframe id="p" src="${src.replace(/&/g, '&amp;')}" allow="autoplay; encrypted-media; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" style="display:block;border:0;width:100vw;height:100vh"></iframe>
<script>
var p = document.getElementById('p')
window.toPlayer = function (m) { p.contentWindow.postMessage(m, '${YOUTUBE_ORIGIN}') }
addEventListener('message', function (e) {
  if (e.source === p.contentWindow) window.ReactNativeWebView.postMessage(JSON.stringify({ origin: e.origin, data: e.data }))
})
</script></body></html>`
}

/** O script que entrega uma mensagem ao player. */
export const toPlayerScript = (message: string): string => `window.toPlayer && window.toPlayer(${JSON.stringify(message)}); true`

/** O que a ponte mandou: de que página veio e a mensagem do player. */
export function readBridge(raw: string): { origin: string; data: unknown } | null {
  try {
    const parsed = JSON.parse(raw) as { origin?: unknown; data?: unknown } | null
    return typeof parsed?.origin === 'string' ? { origin: parsed.origin, data: parsed.data } : null
  } catch {
    return null
  }
}

/** Link tocado dentro do player ("Assistir no YouTube"): abre fora, e o vídeo continua aqui. */
export function staysInPlayer(url: string, baseUrl: string): boolean {
  return url.startsWith('about:') || url.startsWith(baseUrl) || url.startsWith(`${YOUTUBE_ORIGIN}/embed/`)
}
