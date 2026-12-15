import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./StageTiles', () => ({
  MeTile: () => <span>eu</span>,
  PersonTile: ({ user }: { user: { display_name: string } }) => <span>{user.display_name}</span>,
  ScreenTile: ({ entry }: { entry: { userId: string } }) => <div data-screen={entry.userId} />
}))
vi.mock('./UnwatchedLiveChip', () => ({
  default: ({ entry }: { entry: { userId: string } }) => <div data-chip={entry.userId} />
}))

const callState = {
  availableScreens: ['ana', 'bia'],
  localCameraStream: null as MediaStream | null,
  videoStreams: {} as Record<string, MediaStream>
}
vi.mock('../store/callStore', () => ({
  useCallStore: (select: (s: typeof callState) => unknown) => select(callState)
}))
const stripState = { showNonVideo: true }
vi.mock('../store/participantStripStore', () => ({
  useParticipantStripStore: (select: (s: typeof stripState) => unknown) => select(stripState)
}))

import { renderToStaticMarkup } from 'react-dom/server'
import StagePeopleStrip from './StagePeopleStrip'

const me = { id: 'eu', username: 'eu', display_name: 'Eu' }
const ana = { id: 'ana', username: 'ana', display_name: 'Ana' }
const bia = { id: 'bia', username: 'bia', display_name: 'Bia' }
const caio = { id: 'caio', username: 'caio', display_name: 'Caio' }

const render = (): string =>
  renderToStaticMarkup(
    <StagePeopleStrip
      screens={[
        { userId: 'ana', stream: null, local: false, watching: true },
        { userId: 'bia', stream: null, local: false, watching: false }
      ]}
      meInfo={me}
      people={[ana, bia, caio] as never}
      nameOf={(id) => [me, ana, bia, caio].find((u) => u.id === id) ?? me}
      exceptId="ana"
    />
  )

describe('StagePeopleStrip', () => {
  beforeEach(() => {
    stripState.showNonVideo = true
    callState.localCameraStream = null
    callState.videoStreams = {}
  })

  it('mostra as outras lives (chip se não assisto), eu e quem está sem vídeo', () => {
    const html = render()
    expect(html).toContain('data-chip="bia"')
    expect(html).not.toContain('data-screen="ana"')
    expect(html).toContain('eu')
    expect(html).toContain('Caio')
  })

  it('com "Sem vídeo" desligado, só lives e quem tem câmera', () => {
    stripState.showNonVideo = false
    callState.videoStreams = { caio: {} as MediaStream }
    const html = render()
    expect(html).toContain('data-chip="bia"')
    expect(html).toContain('Caio')
    expect(html).not.toContain('<span>eu</span>')
  })

  it('quem está em destaque com a câmera ligada aparece na faixa pela câmera (issue #796)', () => {
    stripState.showNonVideo = false
    callState.videoStreams = { ana: {} as MediaStream }
    expect(render()).toContain('<span>Ana</span>')
  })

  it('outra pessoa transmitindo com câmera tem a live e a câmera na faixa', () => {
    stripState.showNonVideo = false
    callState.videoStreams = { bia: {} as MediaStream }
    const html = render()
    expect(html).toContain('data-chip="bia"')
    expect(html).toContain('<span>Bia</span>')
  })

  it('com "Sem vídeo" ligado, quem transmite sem câmera não ganha um quadro de avatar', () => {
    const html = render()
    expect(html).not.toContain('<span>Ana</span>')
    expect(html).not.toContain('<span>Bia</span>')
  })

  it('transmitindo sem câmera, não apareço como avatar além da minha live', () => {
    const html = renderToStaticMarkup(
      <StagePeopleStrip
        screens={[{ userId: 'eu', stream: null, local: true, watching: true }]}
        meInfo={me}
        people={[caio] as never}
        nameOf={(id) => [me, caio].find((u) => u.id === id) ?? me}
        exceptId="eu"
      />
    )
    expect(html).not.toContain('<span>eu</span>')
  })

  it('com "Sem vídeo" desligado, eu apareço se a minha câmera está ligada', () => {
    stripState.showNonVideo = false
    callState.localCameraStream = {} as MediaStream
    expect(render()).toContain('<span>eu</span>')
  })
})
