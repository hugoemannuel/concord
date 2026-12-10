import { describe, expect, it, vi } from 'vitest'

const layoutState = {
  layout: null,
  preset: 'grid',
  sync: () => {},
  applyPreset: () => {},
  swap: () => {},
  feature: () => {},
  resize: () => {},
  equalize: () => {}
}
vi.mock('../store/streamLayoutStore', () => ({
  useStreamLayoutStore: (select: (s: typeof layoutState) => unknown) => select(layoutState)
}))

import { renderToStaticMarkup } from 'react-dom/server'
import StreamMosaic from './StreamMosaic'

const render = (ids: string[], extra?: React.ReactNode): string =>
  renderToStaticMarkup(
    <StreamMosaic
      ids={ids}
      nameOf={(id) => id}
      renderTile={(id) => <i data-tile={id} />}
      extra={extra}
    />
  )

describe('StreamMosaic: barra inferior', () => {
  it('com duas transmissões, os formatos e o extra ficam na mesma barra abaixo do mosaico', () => {
    const html = render(['screen:a', 'screen:b'], <nav data-extra />)
    expect(html).toContain('aria-label="Formato das transmissões"')
    expect(html).toContain('data-extra')
    expect(html).toContain('data-tile="screen:a"')
    expect(html).toContain('data-tile="screen:b"')
    expect(html.indexOf('data-tile="screen:b"')).toBeLessThan(
      html.indexOf('aria-label="Formato das transmissões"')
    )
  })

  it('com uma transmissão, não há formatos, mas o extra aparece', () => {
    const html = render(['screen:a'], <nav data-extra />)
    expect(html).not.toContain('Formato das transmissões')
    expect(html).toContain('data-extra')
  })

  it('com uma transmissão e sem extra, não há barra inferior', () => {
    const html = render(['screen:a'])
    expect(html).not.toContain('Formato das transmissões')
    expect(html).not.toContain('bg-secondary')
  })
})
