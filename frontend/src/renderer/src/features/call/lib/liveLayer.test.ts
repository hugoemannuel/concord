import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useLivePipStore } from '../store/livePipStore'
import { useLiveVideoSizeStore } from '../store/liveVideoSizeStore'
import type { LiveVideoSize } from '../store/liveVideoSizeStore'
import { LAYER_SETTLE_MS, pictureSide, smallLives, watchSmallLives } from './liveLayer'

describe('pictureSide (lado menor da imagem, sem as faixas pretas)', () => {
  const box = (
    clientWidth: number,
    clientHeight: number,
    videoWidth = 1920,
    videoHeight = 1080
  ): Parameters<typeof pictureSide>[0] => ({
    clientWidth,
    clientHeight,
    videoWidth,
    videoHeight
  })
  it('conta a imagem dentro da caixa, em pixels da tela', () => {
    expect(pictureSide(box(1280, 720), 1)).toBe(720)
    expect(pictureSide(box(320, 720), 1)).toBe(180)
    expect(pictureSide(box(320, 180), 2)).toBe(360)
  })
  it('live em pé: o lado menor é a largura', () => {
    expect(pictureSide(box(800, 800, 1080, 1920), 1)).toBe(450)
  })
  it('sem imagem ainda: não dá para saber', () => {
    expect(pictureSide(box(320, 180, 0, 0), 1)).toBe(0)
  })
})

describe('smallLives', () => {
  const videos = (...sides: [string, number][]): Record<string, LiveVideoSize> =>
    Object.fromEntries(sides.map(([userId, side], i) => [String(i), { userId, side }]))
  const none = new Set<string>()

  it('pequena é a que está pequena em todos os lugares em que aparece', () => {
    expect([...smallLives(videos(['bia', 160], ['caio', 160], ['caio', 700]), none, null)]).toEqual(['bia'])
  })
  it('sem tamanho ainda, ou na janela flutuante: fica na camada de cima', () => {
    expect(smallLives(videos(['bia', 0]), none, null).size).toBe(0)
    expect(smallLives(videos(['bia', 160]), none, 'bia').size).toBe(0)
  })
  it('no limite não fica trocando: só volta com folga', () => {
    const at = videos(['bia', 390])
    expect(smallLives(at, none, null).size).toBe(0)
    expect(smallLives(at, new Set(['bia']), null).size).toBe(1)
    expect(smallLives(videos(['bia', 440]), new Set(['bia']), null).size).toBe(0)
  })
})

describe('watchSmallLives', () => {
  const { report, remove } = useLiveVideoSizeStore.getState()
  let seen: string[][] = []
  let stop = (): void => {}
  beforeEach(() => {
    vi.useFakeTimers()
    seen = []
    stop = watchSmallLives((ids) => seen.push([...ids]))
  })
  afterEach(() => {
    stop()
    remove('v')
    useLivePipStore.setState({ userId: null })
    vi.useRealTimers()
  })

  it('arrastando a borda, só avisa uma vez, depois de parar', () => {
    for (let side = 700; side >= 200; side -= 5) {
      report('v', 'bia', side)
      vi.advanceTimersByTime(16)
    }
    expect(seen).toEqual([])
    vi.advanceTimersByTime(LAYER_SETTLE_MS)
    expect(seen).toEqual([['bia']])
  })
  it('mudar de tamanho sem mudar de camada não avisa', () => {
    report('v', 'bia', 700)
    vi.advanceTimersByTime(LAYER_SETTLE_MS)
    report('v', 'bia', 900)
    vi.advanceTimersByTime(LAYER_SETTLE_MS)
    expect(seen).toEqual([])
  })
  it('abrir a janela flutuante devolve a camada de cima; parar de vigiar cala', () => {
    report('v', 'bia', 160)
    vi.advanceTimersByTime(LAYER_SETTLE_MS)
    useLivePipStore.getState().setUserId('bia')
    vi.advanceTimersByTime(LAYER_SETTLE_MS)
    expect(seen).toEqual([['bia'], []])
    useLivePipStore.getState().setUserId(null)
    stop()
    vi.advanceTimersByTime(LAYER_SETTLE_MS)
    expect(seen).toHaveLength(2)
  })
})
