import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import LiveGrid from './LiveGrid'

describe('LiveGrid', () => {
  it('põe cada quadro numa célula, na ordem', () => {
    const html = renderToStaticMarkup(
      <LiveGrid
        tiles={[
          { key: 'screen:ana', node: <i data-tile="ana" /> },
          { key: 'screen:bia', node: <i data-tile="bia" /> }
        ]}
      />
    )
    expect(html.indexOf('data-tile="ana"')).toBeGreaterThan(-1)
    expect(html.indexOf('data-tile="ana"')).toBeLessThan(html.indexOf('data-tile="bia"'))
    expect(html.match(/data-cell/g)).toHaveLength(2)
  })
})
