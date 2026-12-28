import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { TeamTools } from './TeamTools'

describe('TeamTools', () => {
  it('omite o subtítulo "Só pela API, ainda sem tela" quando não há itens', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <TeamTools />
      </MemoryRouter>
    )
    expect(html).toContain('Ferramentas do time')
    expect(html).not.toContain('Só pela API, ainda sem tela')
  })
})
