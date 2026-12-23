import { useEffect, useRef, useState, type RefObject } from 'react'
import { useInBackground } from '../../../shared/store/windowActivityStore'
import type { FestaKind } from '../lib/agenda'
import { arteOf, loadArte } from '../lib/arte'
import { countdownAt } from '../lib/cena/anoNovo'
import { isTall } from '../lib/cena/enquadre'
import type { Fase } from '../lib/cena/roteiro'
import { createPalco, type Palco } from '../store/palco'

export interface CenaRefs {
  stage: RefObject<HTMLDivElement | null>
  canvas: RefObject<HTMLCanvasElement | null>
  sleigh: RefObject<HTMLImageElement | null>
}

export interface CenaState {
  fase: Fase
  /** O número da contagem agora; null fora dela. */
  count: number | null
  /** Janela em pé: as ilustrações em pé. */
  tall: boolean
  /** As ilustrações chegaram: a cena aparece e a história começa. */
  ready: boolean
  tap: (clientX: number, clientY: number) => void
}

/** Sem canvas nem relógio: a cena já pronta, para quem pediu menos movimento. */
const STILL: Pick<CenaState, 'fase' | 'count'> = { fase: 'mensagem', count: null }

const playOrPause = (palco: Palco, waits: boolean): void => (waits ? palco.pause() : palco.play())

/**
 * Roda a cena no canvas e diz em que fase a tela está. Pausa com a janela em
 * segundo plano, menos na contagem: a virada tem hora. `still` (reduzir
 * movimento) mostra direto a cena pronta.
 */
export function useCena(
  kind: FestaKind,
  countdown: number,
  year: string,
  refs: CenaRefs,
  still: boolean
): CenaState {
  const background = useInBackground()
  const [fase, setFase] = useState<Fase>(countdown > 0 ? 'contagem' : 'abertura')
  const [count, setCount] = useState<number | null>(countdownAt(-countdown))
  const [tall, setTall] = useState(() => isTall({ w: window.innerWidth, h: window.innerHeight }))
  // A virada tem hora: a contagem não espera a imagem.
  const [ready, setReady] = useState(countdown > 0)
  const palco = useRef<Palco | null>(null)
  const { stage, canvas, sleigh } = refs

  useEffect(() => {
    let live = true
    void loadArte(arteOf(kind, isTall({ w: window.innerWidth, h: window.innerHeight }))).then(
      () => live && setReady(true)
    )
    return () => {
      live = false
    }
  }, [kind])

  useEffect(() => {
    if (still) return
    const created = createPalco({
      kind,
      countdown,
      year,
      area: stage.current,
      canvas: canvas.current,
      sleigh: sleigh.current,
      onFase: setFase,
      onCount: setCount,
      onTall: setTall
    })
    palco.current = created
    return () => {
      created?.stop()
      palco.current = null
    }
  }, [kind, countdown, year, still, stage, canvas, sleigh])

  useEffect(() => {
    const waits = !ready || (background && fase !== 'contagem')
    if (palco.current) playOrPause(palco.current, waits)
  }, [background, ready, fase, kind, countdown, year, still])

  return {
    ...(still ? STILL : { fase, count }),
    tall,
    ready,
    tap: (x, y) => palco.current?.tap(x, y)
  }
}
