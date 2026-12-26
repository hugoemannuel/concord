// Tela cheia de um tile de vídeo. Onde o navegador tem a Fullscreen API (com o
// prefixo webkit no Safari antigo), é ela. O iPhone só tem a do próprio <video>
// (`webkitEnterFullscreen`), que abre o player da Apple: some a nossa barra
// (volume da live, sair, zoom, desenho) e o vídeo ao vivo ganha botões de player.
// Lá o tile cobre a janela por CSS (`[data-tela-cheia]` em assets/mobile.css).

/** O que o Safari chama de outro jeito; nada disso é garantido no iPhone. */
interface FullscreenTarget {
  requestFullscreen?: () => unknown
  webkitRequestFullscreen?: () => unknown
}
interface FullscreenDocument {
  fullscreenElement?: Element | null
  webkitFullscreenElement?: Element | null
  exitFullscreen?: () => unknown
  webkitExitFullscreen?: () => unknown
}

const CHANGE_EVENTS = ['fullscreenchange', 'webkitfullscreenchange']
/** Marcas do tile cobrindo a janela; `data-no-swipe` segura o arrastar que volta para a lista. */
const COVER_ATTRS = ['data-tela-cheia', 'data-no-swipe', 'popover']

/** O tile que cobre a janela por CSS (no máximo um), como o `document.fullscreenElement`. */
let covering: HTMLElement | null = null
const coverListeners = new Set<() => void>()

/** Chama já (o navegador exige o gesto) e ignora a recusa; o webkit não devolve promessa. */
function attempt(action: () => unknown): void {
  void (async () => action())().catch(() => {})
}

/** Quem está em tela cheia agora, pelo navegador ou cobrindo a janela. */
export function fullscreenElement(): Element | null {
  const doc: FullscreenDocument = document
  return covering ?? doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null
}

/** Avisa quando alguém entra ou sai da tela cheia; devolve o "parar". */
export function onFullscreenChange(listener: () => void): () => void {
  for (const type of CHANGE_EVENTS) document.addEventListener(type, listener)
  coverListeners.add(listener)
  return () => {
    for (const type of CHANGE_EVENTS) document.removeEventListener(type, listener)
    coverListeners.delete(listener)
  }
}

function setCovering(el: HTMLElement | null): void {
  covering = el
  coverListeners.forEach((notify) => notify())
}

/** Esc sai, como na tela cheia do navegador, e não chega ao palco (que sairia do foco). */
function onCoverKey(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return
  e.preventDefault()
  e.stopPropagation()
  uncover()
}

function cover(el: HTMLElement): void {
  uncover()
  el.setAttribute('data-tela-cheia', '')
  el.setAttribute('data-no-swipe', '')
  // Popover (Safari 17+): vai para a camada de cima, sem nada do app na frente e
  // sem um pai com contain ou transform prendendo o `fixed`.
  if (typeof el.showPopover === 'function') {
    el.setAttribute('popover', 'manual')
    el.showPopover()
  }
  window.addEventListener('keydown', onCoverKey, { capture: true })
  setCovering(el)
}

function uncover(): void {
  if (!covering) return
  // Tirar o atributo popover já tira o tile da camada de cima.
  for (const name of COVER_ATTRS) covering.removeAttribute(name)
  window.removeEventListener('keydown', onCoverKey, { capture: true })
  setCovering(null)
}

export function enterFullscreen(el: HTMLElement): void {
  const target: FullscreenTarget = el
  const request = target.requestFullscreen ?? target.webkitRequestFullscreen
  if (request) attempt(() => request.call(el))
  else cover(el)
}

/** Sai da tela cheia, se quem está nela é este elemento. */
export function exitFullscreen(el: HTMLElement): void {
  if (fullscreenElement() !== el) return
  if (covering) return uncover()
  const doc: FullscreenDocument = document
  const exit = doc.exitFullscreen ?? doc.webkitExitFullscreen
  if (exit) attempt(() => exit.call(document))
}
