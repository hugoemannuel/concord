import { Skia, type SkPicture } from '@shopify/react-native-skia'
import { useEffect, useState } from 'react'
import { useSharedValue, type SharedValue } from 'react-native-reanimated'
import { canvasScene } from '../lib/effects'
import { createEffectLoop, type EffectLoop } from '../lib/effects/loop'
import { viewScene } from '../lib/effects/view'
import type { EffectFx } from '../lib/cardLook'
import { paintEffect } from '../lib/skia/effectPass'

/** run: anima a ~30 fps; pause: para (app em segundo plano, tela sem foco); still: um quadro só (reduzir movimento). */
export type EffectMode = 'run' | 'pause' | 'still'

interface Env {
  raf: (cb: (time: number) => void) => number
  caf: (id: number) => void
}

/** O que muda o desenho (a opacidade é da camada, não do quadro). */
const LOOK_KEYS = ['size', 'flow', 'direction', 'palette', 'color2', 'area', 'glow'] as const

const DEFAULT_ENV: Env = { raf: (cb) => requestAnimationFrame(cb), caf: (id) => cancelAnimationFrame(id) }

function emptyPicture(): SkPicture {
  const recorder = Skia.PictureRecorder()
  recorder.beginRecording(Skia.XYWHRect(0, 0, 1, 1))
  return recorder.finishRecordingAsPicture()
}

/**
 * Roda o efeito do tema e devolve a picture que o `<Picture>` do Skia mostra (sem re-render do React por
 * quadro). `null` quando o efeito não existe ou o cartão ainda não tem tamanho.
 */
export function useEffectPicture(
  { id: effect, params, look }: EffectFx,
  width: number,
  height: number,
  mode: EffectMode,
  env: Env = DEFAULT_ENV
): SharedValue<SkPicture> | null {
  const [initial] = useState(emptyPicture)
  const picture = useSharedValue<SkPicture>(initial)
  const scene = canvasScene(effect)
  const valid = scene !== null && width > 0 && height > 0

  useEffect(() => {
    // Em pausa não há o que desenhar: a cena só é criada quando for rodar.
    if (!scene || !valid || mode === 'pause') return
    let loop: EffectLoop
    let now = 0
    try {
      loop = createEffectLoop({
        scene: viewScene(scene, look),
        params,
        // Falha ao gravar um quadro: o anterior fica na tela e o laço (que conta as falhas) tenta de novo.
        render: (draw) => {
          const recorder = Skia.PictureRecorder()
          paintEffect(recorder.beginRecording(Skia.XYWHRect(0, 0, width, height)), { look, color: params.color, width, height, t: now }, draw)
          picture.value = recorder.finishRecordingAsPicture()
        },
        width,
        height,
        rand: Math.random,
        raf: (cb) =>
          env.raf((time) => {
            now = time / 1000
            cb(time)
          }),
        caf: env.caf
      })
      if (mode === 'run') loop.start()
      else loop.renderStill()
    } catch {
      // A cena não inicializou (ou o quadro parado falhou): o cartão fica sem efeito, nunca sem tela.
      return
    }
    return () => loop.stop()
    // params e look entram pelos campos: os objetos mudam de identidade a cada render do cartão.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, valid, mode, params.density, params.speed, params.color, ...LOOK_KEYS.map((key) => look[key]), width, height, picture, env])

  return valid ? picture : null
}
