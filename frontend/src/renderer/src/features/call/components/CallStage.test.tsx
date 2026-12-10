import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ScreenEntry } from '../lib/screenWatch'

const stage = {
  meId: 'eu',
  meInfo: { id: 'eu', username: 'eu', display_name: 'Eu' },
  people: [],
  nameOf: (id: string) => ({ id, username: id, display_name: id }),
  screens: [] as ScreenEntry[],
  cameras: [] as { userId: string; stream: MediaStream }[]
}
const music = { now: null as null | { item: object; started_at: number } }
const call = {
  focusedScreenUserId: null as string | null,
  setFocusedScreenUser: () => {},
  setStageVisible: () => {}
}
const stripPref = { showNonVideo: false }

vi.mock('../hooks/useStageData', () => ({ useStageData: () => stage }))
vi.mock('../hooks/useMusicStage', () => ({ useMusicStage: () => music.now }))
vi.mock('../../guests/hooks/useGuestRoster', () => ({ useGuestRoster: () => {} }))
vi.mock('../store/callStore', () => ({
  useCallStore: (select: (s: typeof call) => unknown) => select(call)
}))
vi.mock('../store/participantStripStore', () => ({
  useParticipantStripStore: (select: (s: typeof stripPref) => unknown) => select(stripPref)
}))
vi.mock('./MosaicStage', () => ({
  default: ({ toolbar }: { toolbar?: React.ReactNode }) => <div data-view="mosaic">{toolbar}</div>
}))
vi.mock('./FocusedStage', () => ({
  default: ({ strip }: { strip: React.ReactNode }) => (
    <div data-view="focus" data-has-strip={strip ? '1' : '0'} />
  )
}))
vi.mock('./MusicStage', () => ({ default: () => <div data-view="music" /> }))
vi.mock('./VoiceGrid', () => ({ default: () => <div data-view="voice" /> }))
vi.mock('./StagePeopleStrip', () => ({ default: () => null }))
vi.mock('./StageToolbar', () => ({ default: () => <nav data-toolbar /> }))

import { renderToStaticMarkup } from 'react-dom/server'
import CallStage from './CallStage'

const live = (userId: string, watching = true): ScreenEntry => ({
  userId,
  stream: null,
  local: false,
  watching
})

describe('CallStage', () => {
  beforeEach(() => {
    stage.screens = []
    stage.cameras = []
    music.now = null
    call.focusedScreenUserId = null
  })

  it('sem vídeo: grade de voz, sem barra do palco', () => {
    const html = renderToStaticMarkup(<CallStage />)
    expect(html).toContain('data-view="voice"')
    expect(html).not.toContain('data-toolbar')
  })

  it('com live: a barra do palco vai para dentro do mosaico (linha dos formatos)', () => {
    stage.screens = [live('ana')]
    const html = renderToStaticMarkup(<CallStage />)
    expect(html).toContain('<div data-view="mosaic"><nav data-toolbar')
  })

  it('com foco numa live assistida: modo foco com a barra na base e sem faixa se só há 1 live e "Sem vídeo" desligado', () => {
    stripPref.showNonVideo = false
    stage.screens = [live('ana')]
    call.focusedScreenUserId = 'ana'
    const html = renderToStaticMarkup(<CallStage />)
    expect(html).toContain('data-toolbar')
    expect(html).toContain('data-view="focus"')
    expect(html).toContain('data-has-strip="0"')
    expect(html.indexOf('data-view="focus"')).toBeLessThan(html.indexOf('data-toolbar'))
  })

  it('com foco e outras lives: envia a faixa de miniaturas ao FocusedStage', () => {
    stripPref.showNonVideo = false
    stage.screens = [live('ana'), live('bia')]
    call.focusedScreenUserId = 'ana'
    const html = renderToStaticMarkup(<CallStage />)
    expect(html).toContain('data-has-strip="1"')
  })

  it('só câmeras: mosaico sem a barra', () => {
    stage.cameras = [{ userId: 'ana', stream: {} as MediaStream }]
    const html = renderToStaticMarkup(<CallStage />)
    expect(html).toContain('data-view="mosaic"')
    expect(html).not.toContain('data-toolbar')
  })

  it('vídeo da música no palco: sem a barra', () => {
    stage.screens = [live('ana')]
    music.now = { item: {}, started_at: 0 }
    const html = renderToStaticMarkup(<CallStage serverId="s1" />)
    expect(html).toContain('data-view="music"')
    expect(html).not.toContain('data-toolbar')
  })
})
