import type { FestaKind } from '../lib/agenda'
import { countdownAt, createAnoNovo, type Sea } from '../lib/cena/anoNovo'
import { isTall, onScreen } from '../lib/cena/enquadre'
import { createLaco } from '../lib/cena/laco'
import { createNatal, lightAt, sleighAt } from '../lib/cena/natal'
import type { Fase, Roteiro } from '../lib/cena/roteiro'
import type { CenaCtx } from '../lib/cena/types'
import { createFestaSom, type FestaSom } from './festaSom'

// Junta a cena com a tela: o canvas no tamanho da janela, o trenó e a luz da
// vila (que são elementos), os sons e a contagem. Sem React.

/** O tamanho das ilustrações (assets/festas) e onde estão a estrela da árvore e o mar em cada uma. */
const WIDE = {
  w: 1920,
  h: 1088,
  star: { x: 0.5135, y: 0.502 },
  sea: { left: 0.1, right: 0.62, y: 0.79 }
}
const TALL = {
  w: 1088,
  h: 1920,
  star: { x: 0.5, y: 0.689 },
  sea: { left: 0.1, right: 0.72, y: 0.795 }
}

/** O canvas em alta definição pesa ao quadrado; acima disto não se nota em fogos e neve. */
const MAX_DPR = 1.5

const artFor = (w: number, h: number): typeof WIDE => (isTall({ w, h }) ? TALL : WIDE)

const starOf = (w: number, h: number): { x: number; y: number } => {
  const art = artFor(w, h)
  return onScreen(art, { w, h }, art.star.x, art.star.y)
}

const seaOf = (w: number, h: number): Sea => {
  const art = artFor(w, h)
  const from = onScreen(art, { w, h }, art.sea.left, art.sea.y)
  return { left: from.x, right: onScreen(art, { w, h }, art.sea.right, art.sea.y).x, y: from.y }
}

/** Cada quadro diz onde estão o trenó e a luz da vila. */
function placeNatal(area: HTMLElement, sleigh: HTMLElement | null, t: number): void {
  area.style.setProperty('--luz', `${(lightAt(t) * 100).toFixed(2)}%`)
  if (!sleigh) return
  const pose = sleighAt(t)
  sleigh.style.visibility = pose.visible ? 'visible' : 'hidden'
  const x = pose.x * area.clientWidth - sleigh.offsetWidth / 2
  const y = pose.y * area.clientHeight - sleigh.offsetHeight / 2
  sleigh.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${pose.tilt.toFixed(2)}deg) scale(${pose.scale.toFixed(3)})`
}

export interface PalcoOptions {
  kind: FestaKind
  /** Segundos até a virada (0 = já começou). */
  countdown: number
  year: string
  /** A área da festa (a janela menos a barra de título). */
  area: HTMLElement | null
  canvas: HTMLCanvasElement | null
  sleigh: HTMLElement | null
  onFase: (fase: Fase) => void
  onCount: (count: number | null) => void
  onTall: (tall: boolean) => void
}

export interface Palco {
  play(): void
  pause(): void
  /** Clicou no céu, em px da janela. */
  tap(clientX: number, clientY: number): void
  stop(): void
}

function createRoteiro(o: PalcoOptions, area: HTMLElement, onBurst: (x: number) => void): Roteiro {
  const options = { w: area.clientWidth, h: area.clientHeight, rand: Math.random, onBurst }
  return o.kind === 'natal'
    ? createNatal({ ...options, star: starOf })
    : createAnoNovo({ ...options, year: o.year, sea: seaOf })
}

/** Os sons com hora marcada: um tique por número da contagem e a música quando a festa começa. */
export function soundCues(
  som: Pick<FestaSom, 'tick' | 'music'>
): (t: number, count: number | null) => void {
  let ticked: number | null = null
  let music = false
  return (t, count) => {
    if (count !== null && count !== ticked) som.tick()
    ticked = count
    if (t >= 0 && !music) {
      music = true
      som.music()
    }
  }
}

/** Põe a festa em cena; null sem os elementos ou sem canvas 2D. */
export function createPalco(o: PalcoOptions): Palco | null {
  const { area, canvas } = o
  const ctx = canvas?.getContext('2d')
  if (!area || !canvas || !ctx) return null
  const som = createFestaSom(o.kind)
  const roteiro = createRoteiro(o, area, som.burst)
  let dpr = 1
  let count = countdownAt(-o.countdown)
  const cues = soundCues(som)

  const fit = (): void => {
    const { clientWidth: w, clientHeight: h } = area
    dpr = Math.min(MAX_DPR, window.devicePixelRatio || 1)
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    roteiro.resize(w, h)
    o.onTall(isTall({ w, h }))
  }
  fit()
  const observer = new ResizeObserver(fit)
  observer.observe(area)

  const laco = createLaco({
    roteiro,
    countdown: o.countdown,
    now: () => performance.now(),
    raf: (cb) => requestAnimationFrame(cb),
    caf: (id) => cancelAnimationFrame(id),
    render: (draw) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, area.clientWidth, area.clientHeight)
      draw(ctx as unknown as CenaCtx)
    },
    onFase: o.onFase,
    onFrame: (t) => {
      if (o.kind === 'natal') placeNatal(area, o.sleigh, t)
      const next = countdownAt(t)
      if (next !== count) o.onCount((count = next))
      cues(t, next)
    }
  })

  return {
    play: laco.play,
    pause: laco.pause,
    tap(clientX, clientY) {
      const box = area.getBoundingClientRect()
      roteiro.tap(clientX - box.left, clientY - box.top)
    },
    stop() {
      observer.disconnect()
      laco.pause()
      som.stop()
    }
  }
}
