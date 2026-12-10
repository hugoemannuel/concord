import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('./StreamMosaic', () => ({
  default: ({ ids, extra }: { ids: string[]; extra?: React.ReactNode }) => (
    <div data-mosaic={ids.join(',')}>{extra}</div>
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

  it('live que não assisto sai do mosaico e vira cartão pequeno na faixa', () => {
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
    expect(html).toContain('data-screen="bia:md"')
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
    expect(html).not.toContain('data-screen="ana:md"')
  })

  it('com "Sem vídeo" desligado, a faixa mostra só as lives fora da tela', () => {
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
    expect(html).toContain('data-screen="bia:md"')
    expect(html).not.toContain('<span>eu</span>')
    // As lives fora da tela não ficam na faixa de participantes.
    expect(html).not.toContain('participantes')
  })

  it('com a faixa recolhida, a live fora da tela continua à vista', () => {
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
    const card = html.indexOf('data-screen="bia:md"')
    expect(card).toBeGreaterThan(-1)
    // Fora da região inerte da faixa recolhida.
    expect(card).toBeLessThan(html.indexOf('inert'))
  })

  it('a barra do palco vai na linha de cima do mosaico', () => {
    const html = renderToStaticMarkup(
      <MosaicStage
        screens={[{ userId: 'ana', stream: null, local: false, watching: true }]}
        cameras={[]}
        meId={me.id}
        meInfo={me}
        people={[] as never}
        nameOf={() => ana}
        toolbar={<nav data-toolbar />}
      />
    )
    expect(html).toContain('<div data-mosaic="screen:ana"><nav data-toolbar')
  })

  it('com "Sem vídeo" desligado e nada fora da tela, não há faixa', () => {
    stripState.showNonVideo = false
    const html = render(['ana'])
    expect(html).not.toContain('participantes')
  })
})
