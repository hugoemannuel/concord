import { Skia, type SkPicture, type Transforms3d } from '@shopify/react-native-skia'
import { useEffect, useRef, useState } from 'react'
import { useSharedValue, type SharedValue } from 'react-native-reanimated'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { createSkiaCtx } from '../../profile/lib/skia/skiaCtx'
import type { FestaKind } from '../lib/agenda'
import { countdownAt, createAnoNovo } from '../lib/cena/anoNovo'
import { onScreen, type Size } from '../lib/cena/enquadre'
import { createLaco, type Laco } from '../lib/cena/laco'
import { createNatal, lightAt, sleighAt } from '../lib/cena/natal'
import type { Fase, Roteiro } from '../lib/cena/roteiro'
import type { CenaCtx } from '../lib/cena/types'
import { createFestaSom, type FestaSom } from '../store/festaSom'

/** As ilustrações (assets/festas, em pé) e onde estão a estrela da árvore e o mar. */
export const ART: Size = { w: 1088, h: 1920 }
const STAR = { x: 0.5, y: 0.689 }
const SEA = { left: 0.1, right: 0.72, y: 0.795 }

/** Menos partículas que no desktop: cada uma cruza a ponte nativa a cada quadro. */
const MAX_SPARKS = 620
const PER_DIGIT = 80

const starOf = (w: number, h: number): { x: number; y: number } => onScreen(ART, { w, h }, STAR.x, STAR.y)
const seaOf = (w: number, h: number): { left: number; right: number; y: number } => {
  const from = onScreen(ART, { w, h }, SEA.left, SEA.y)
  return { left: from.x, right: onScreen(ART, { w, h }, SEA.right, SEA.y).x, y: from.y }
}

/** Tamanho do trenó na tela. */
export const sleighSize = (w: number): Size => {
  const width = Math.min(w * 0.62, 420)
  return { w: width, h: (width * 257) / 720 }
}

export interface CenaState {
  fase: Fase
  /** O número da contagem agora; null fora dela. */
  count: number | null
  picture: SharedValue<SkPicture>
  /** Até onde a vila já acendeu, em fração da largura. */
  light: SharedValue<number>
  sleigh: SharedValue<Transforms3d>
  tap: (x: number, y: number) => void
}

function emptyPicture(): SkPicture {
  const recorder = Skia.PictureRecorder()
  recorder.beginRecording(Skia.XYWHRect(0, 0, 1, 1))
  return recorder.finishRecordingAsPicture()
}

function sleighTransform(t: number, w: number, h: number): Transforms3d {
  const pose = sleighAt(t)
  const size = sleighSize(w)
  // Fora da travessia, longe da tela.
  const x = pose.visible ? pose.x * w : -w * 2
  return [
    { translateX: x },
    { translateY: pose.y * h },
    { rotate: (pose.tilt * Math.PI) / 180 },
    { scale: pose.scale },
    { translateX: -size.w / 2 },
    { translateY: -size.h / 2 }
  ]
}

/** A vila toda acesa. */
const LIT = 1.3

interface Scene {
  roteiro: Roteiro
  laco: Laco
  som: FestaSom
}

export interface CenaOptions {
  kind: FestaKind
  countdown: number
  year: string
  size: Size
  /** O app está em primeiro plano. */
  active: boolean
  /** Reduzir movimento: a cena já pronta, sem partículas nem som. */
  still: boolean
}

/** Roda a cena (a mesma do desktop) e devolve o que o Skia mostra, sem redesenhar o React por quadro. */
export function useCena({ kind, countdown, year, size, active, still }: CenaOptions): CenaState {
  const [fase, setFase] = useState<Fase>(countdown > 0 ? 'contagem' : 'abertura')
  const [count, setCount] = useState<number | null>(countdownAt(-countdown))
  const [initial] = useState(emptyPicture)
  const picture = useSharedValue<SkPicture>(initial)
  const light = useSharedValue(0)
  const sleigh = useSharedValue<Transforms3d>(sleighTransform(0, size.w, size.h))
  const scene = useRef<Scene | null>(null)
  const { w, h } = size

  useEffect(() => {
    // O sistema responde depois da primeira tela: a cena já pode ter começado.
    if (still) light.value = LIT
    if (still || w <= 0 || h <= 0) return
    const som = createFestaSom(kind, () => useCallSessionStore.getState().callId !== null)
    const options = { w, h, rand: Math.random, maxSparks: MAX_SPARKS, onBurst: som.burst }
    const roteiro =
      kind === 'natal'
        ? createNatal({ ...options, star: starOf })
        : createAnoNovo({ ...options, year, sea: seaOf, perDigit: PER_DIGIT })
    let last: number | null = null
    let music = false
    let pending = 0
    const laco = createLaco({
      roteiro,
      countdown,
      now: () => performance.now(),
      // Um quadro sim, outro não: ~30 fps bastam e sobra fôlego para o app.
      raf: (cb) => {
        pending = requestAnimationFrame(() => {
          pending = requestAnimationFrame(cb)
        })
        return pending
      },
      caf: () => cancelAnimationFrame(pending),
      render: (draw) => {
        const recorder = Skia.PictureRecorder()
        draw(createSkiaCtx(recorder.beginRecording(Skia.XYWHRect(0, 0, w, h))) as unknown as CenaCtx)
        picture.value = recorder.finishRecordingAsPicture()
      },
      onFase: setFase,
      onFrame: (t) => {
        if (kind === 'natal') {
          light.value = lightAt(t)
          sleigh.value = sleighTransform(t, w, h)
        }
        const next = countdownAt(t)
        if (next !== last) {
          last = next
          setCount(next)
          if (next !== null) som.tick()
        }
        if (!music && t >= 0) {
          music = true
          som.music()
        }
      }
    })
    scene.current = { roteiro, laco, som }
    return () => {
      laco.pause()
      som.stop()
      scene.current = null
    }
  }, [kind, countdown, year, still, w, h, picture, light, sleigh])

  // Em segundo plano a história espera; a contagem não, que a virada tem hora.
  useEffect(() => {
    if (active || fase === 'contagem') scene.current?.laco.play()
    else scene.current?.laco.pause()
  }, [active, fase, kind, countdown, year, still, w, h])

  const shown = still ? { fase: 'mensagem' as const, count: null } : { fase, count }
  return { ...shown, picture, light, sleigh, tap: (x, y) => scene.current?.roteiro.tap(x, y) }
}
