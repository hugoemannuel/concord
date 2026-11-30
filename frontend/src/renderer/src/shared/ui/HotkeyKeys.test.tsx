import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import HotkeyKeys from './HotkeyKeys'

describe('HotkeyKeys', () => {
  it('uma kbd por parte do atalho, na ordem', () => {
    const html = renderToStaticMarkup(<HotkeyKeys labels={['Ctrl', 'Page Down']} />)
    expect(html.match(/<kbd/g)).toHaveLength(2)
    expect(html.indexOf('Ctrl')).toBeLessThan(html.indexOf('Page Down'))
  })
})
