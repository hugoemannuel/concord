import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./StreamMosaic', () => ({
  default: ({
    ids,
    extra,
    belowTiles
  }: {
    ids: string[]
    extra?: React.ReactNode
    belowTiles?: React.ReactNode
  }) => (
    <div data-mosaic={ids.join(',')}>
      {belowTiles}
      {extra}
    </div>
  )
}))
vi.mock('./UnwatchedLiveChip', () => ({
  default: ({ entry }: { entry: { userId: string } }) => (
    <div data-unwatched-chip={entry.userId} />
  )
}))
vi.mock('./StageTiles', () => ({
  MeTile: () => <span>eu</span>,
  PersonTile: ({ user }: { user: { display_name: string } }) => <span>{user.display_name}</span>,
  ScreenTile: ({ entry, size }: { entry: { userId: string }; size: string }) => (
    <div data-screen={`${entry.userId}:${size}`} />
  )
}))

// renderToStaticMarkup lê o estado inicial do zustand: troca o store por um simulado.
const stripState = { hidden: false, toggle: () => {}, showNonVideo: true }
vi.mock('../store/participantStripStore', () => ({
  useParticipantStripStore: (select: (s: typeof stripState) => unknown) => select(stripState)
}))

import { renderToStaticMarkup } from 'react-dom/server'
import MosaicStage from './MosaicStage'

const me = { id: 'eu', username: 'eu', display_name: 'Eu' }
const ana = { id: 'ana', username: 'ana', display_name: 'Ana' }
const bia = { id: 'bia', username: 'bia', display_name: 'Bia' }

const render = (screenIds: string[]): string =>
  renderToStaticMarkup(
    <MosaicStage
      screens={screenIds.map((userId) => ({ userId, stream: null, local: false, watching: true }))}
      cameras={[]}
      meId={me.id}
      meInfo={me}
      people={[ana, bia] as never}
      nameOf={(id) => [me, ana, bia].find((u) => u.id === id) ?? me}
    />
  )

describe('MosaicStage: quem está sem vídeo', () => {
  beforeEach(() => {
    stripState.hidden = false
    stripState.showNonVideo = true
  })

  it('mostra os participantes sem vídeo com o botão de ocultar', () => {
    const html = render(['ana'])
    expect(html).toContain('Bia')
    expect(html).toContain('Ocultar participantes')
    expect(html).not.toContain('inert')
  })

  it('com a preferência de ocultar, a faixa fica inerte e oferece mostrar', () => {
    stripState.hidden = true
    const html = render(['ana'])
    expect(html).toContain('Mostrar participantes')
    expect(html).toContain('inert')
  })

  it('sem ninguém fora do mosaico, não há faixa nem botão', () => {
    const html = renderToStaticMarkup(
      <MosaicStage
        screens={[
          { userId: 'eu', stream: null, local: true, watching: true },
          { userId: 'ana', stream: null, local: false, watching: true }
        ]}
        cameras={[]}
        meId={me.id}
        meInfo={me}
        people={[ana] as never}
        nameOf={(id) => [me, ana].find((u) => u.id === id) ?? me}
      />
    )
    expect(html).not.toContain('participantes')
  })

  it('live que não assisto sai do mosaico e vira chip compacto na base', () => {
    const html = renderToStaticMarkup(
      <MosaicStage
        screens={[
          { userId: 'ana', stream: null, local: false, watching: true },
          { userId: 'bia', stream: null, local: false, watching: false }
        ]}
        cameras={[]}
        meId={me.id}
        meInfo={me}
        people={[ana, bia] as never}
        nameOf={(id) => [me, ana, bia].find((u) => u.id === id) ?? me}
      />
    )
    expect(html).toContain('data-mosaic="screen:ana"')
    expect(html).toContain('data-unwatched-chip="bia"')
  })

  it('sem nenhuma assistida, as lives continuam grandes no mosaico', () => {
    const html = renderToStaticMarkup(
      <MosaicStage
        screens={[{ userId: 'ana', stream: null, local: false, watching: false }]}
        cameras={[]}
        meId={me.id}
        meInfo={me}
        people={[ana] as never}
        nameOf={(id) => [me, ana].find((u) => u.id === id) ?? me}
      />
    )
    expect(html).toContain('data-mosaic="screen:ana"')
    expect(html).not.toContain('data-unwatched-chip="ana"')
  })

  it('com "Sem vídeo" desligado, mostra só os chips das lives fora da tela', () => {
    stripState.showNonVideo = false
    const html = renderToStaticMarkup(
      <MosaicStage
        screens={[
          { userId: 'ana', stream: null, local: false, watching: true },
          { userId: 'bia', stream: null, local: false, watching: false }
        ]}
        cameras={[]}
        meId={me.id}
        meInfo={me}
        people={[ana, bia] as never}
        nameOf={(id) => [me, ana, bia].find((u) => u.id === id) ?? me}
      />
    )
    expect(html).toContain('data-unwatched-chip="bia"')
    expect(html).not.toContain('<span>eu</span>')
    // As lives fora da tela não ficam na faixa de participantes.
    expect(html).not.toContain('participantes')
  })

  it('com a faixa recolhida, o chip da live fora da tela continua à vista', () => {
    stripState.hidden = true
    const html = renderToStaticMarkup(
      <MosaicStage
        screens={[
          { userId: 'ana', stream: null, local: false, watching: true },
          { userId: 'bia', stream: null, local: false, watching: false }
        ]}
        cameras={[]}
        meId={me.id}
        meInfo={me}
        people={[ana, bia] as never}
        nameOf={(id) => [me, ana, bia].find((u) => u.id === id) ?? me}
      />
    )
    const card = html.indexOf('data-unwatched-chip="bia"')
    expect(card).toBeGreaterThan(-1)
    // Fora da região inerte da faixa recolhida.
    expect(card).toBeLessThan(html.indexOf('inert'))
  })

  it('a barra do palco vai na base do mosaico, abaixo dos chips', () => {
    const html = renderToStaticMarkup(
      <MosaicStage
        screens={[
          { userId: 'ana', stream: null, local: false, watching: true },
          { userId: 'bia', stream: null, local: false, watching: false }
        ]}
        cameras={[]}
        meId={me.id}
        meInfo={me}
        people={[] as never}
        nameOf={() => ana}
        toolbar={<nav data-toolbar />}
      />
    )
    expect(html).toContain('data-toolbar')
    expect(html.indexOf('data-unwatched-chip="bia"')).toBeLessThan(html.indexOf('data-toolbar'))
  })

  it('com "Sem vídeo" desligado e nada fora da tela, não há faixa', () => {
    stripState.showNonVideo = false
    const html = render(['ana'])
    expect(html).not.toContain('participantes')
  })
})

describe('MosaicStage: câmera e tela da mesma pessoa (issue #796)', () => {
  beforeEach(() => {
    stripState.showNonVideo = false
  })

  it('quem transmite com a câmera ligada tem dois quadros: a tela e a câmera', () => {
    const html = renderToStaticMarkup(
      <MosaicStage
        screens={[{ userId: 'ana', stream: null, local: false, watching: true }]}
        cameras={[{ userId: 'ana', stream: {} as MediaStream }]}
        meId={me.id}
        meInfo={me}
        people={[ana, bia] as never}
        nameOf={(id) => [me, ana, bia].find((u) => u.id === id) ?? me}
      />
    )
    expect(html).toContain('data-mosaic="screen:ana,camera:ana"')
  })

  it('a minha tela e a minha câmera também aparecem juntas', () => {
    const html = renderToStaticMarkup(
      <MosaicStage
        screens={[{ userId: 'eu', stream: null, local: true, watching: true }]}
        cameras={[{ userId: 'eu', stream: {} as MediaStream }]}
        meId={me.id}
        meInfo={me}
        people={[ana] as never}
        nameOf={(id) => [me, ana].find((u) => u.id === id) ?? me}
      />
    )
    expect(html).toContain('data-mosaic="screen:eu,camera:eu"')
  })
})
