import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { AutoUpdateCard } from './DesktopCards'

const noop = (): void => {}

describe('AutoUpdateCard', () => {
  it('não renderiza quando carregando ou indisponível', () => {
    expect(renderToStaticMarkup(<AutoUpdateCard autoUpdate={undefined} onToggle={noop} />)).toBe('')
    expect(renderToStaticMarkup(<AutoUpdateCard autoUpdate={null} onToggle={noop} />)).toBe('')
  })

  it('renderiza o interruptor desligado ou ligado com a descrição', () => {
    const off = renderToStaticMarkup(<AutoUpdateCard autoUpdate={false} onToggle={noop} />)
    expect(off).toContain('Atualização automática')
    expect(off).toContain('aria-checked="false"')

    const on = renderToStaticMarkup(<AutoUpdateCard autoUpdate={true} onToggle={noop} />)
    expect(on).toContain('Atualização automática')
    expect(on).toContain('aria-checked="true"')
  })
})
