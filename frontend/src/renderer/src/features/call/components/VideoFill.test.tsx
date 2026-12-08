import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mine = {} as MediaStream
const bia = {} as MediaStream
const camera = {} as MediaStream

const state = vi.hoisted(() => ({ focused: true, visible: true }))

vi.mock('../store/callStore', () => ({
  useCallStore: (select: (s: unknown) => unknown) =>
    select({ localScreenStream: mine, screenStreams: { bia } })
}))
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: (select: (s: unknown) => unknown) => select({ user: { id: 'eu' } })
}))
vi.mock('../../../shared/store/windowActivityStore', () => ({
  useWindowActivityStore: (
    select: (s: { activity: { focused: boolean; visible: boolean } }) => unknown
  ) => select({ activity: { focused: state.focused, visible: state.visible } })
}))

import { renderToStaticMarkup } from 'react-dom/server'
import VideoFill from './VideoFill'
import { useScreenStatsStore } from '../store/screenStatsStore'

describe('VideoFill', () => {
  beforeEach(() => useScreenStatsStore.getState().close())
  afterEach(() => {
    state.focused = true
    state.visible = true
  })

  it('live: inteira (contain) sobre fundo preto, cantos arredondados', () => {
    const html = renderToStaticMarkup(<VideoFill stream={bia} fit="contain" />)
    expect(html).toContain('object-contain')
    expect(html).toContain('rounded-xl')
    expect(html).toContain('muted')
  })

  it('câmera: preenche (cover), espelhada; tela cheia sem cantos', () => {
    const html = renderToStaticMarkup(<VideoFill stream={camera} fit="cover" mirror square />)
    expect(html).toContain('object-cover')
    expect(html).toContain('-scale-x-100')
    expect(html).not.toContain('rounded-xl')
  })

  it('live (minha ou de outra pessoa) tem o ícone de estatísticas; câmera não', () => {
    const label = 'aria-label="Estatísticas da transmissão"'
    expect(renderToStaticMarkup(<VideoFill stream={bia} fit="contain" />)).toContain(label)
    expect(renderToStaticMarkup(<VideoFill stream={mine} fit="contain" />)).toContain(label)
    expect(renderToStaticMarkup(<VideoFill stream={camera} fit="cover" />)).not.toContain(label)
  })

  it('regressão: minha prévia em segundo plano desliga autoPlay para não compor atrás do jogo', () => {
    state.focused = false
    expect(renderToStaticMarkup(<VideoFill stream={mine} fit="contain" />)).not.toContain('autoPlay')
    expect(renderToStaticMarkup(<VideoFill stream={bia} fit="contain" />)).toContain('autoPlay')
    expect(renderToStaticMarkup(<VideoFill stream={camera} fit="cover" />)).toContain('autoPlay')
  })

  it('com zoom, o vídeo anima o transform (botões) e fica no ref de quem dá o zoom', () => {
    const videoRef = { current: null }
    const html = renderToStaticMarkup(<VideoFill stream={bia} fit="contain" videoRef={videoRef} />)
    expect(html).toContain('transition-transform')
    expect(renderToStaticMarkup(<VideoFill stream={bia} fit="contain" />)).not.toContain(
      'transition-transform'
    )
  })
})
