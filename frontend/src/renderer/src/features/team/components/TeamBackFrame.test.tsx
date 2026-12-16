import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'

const h = vi.hoisted(() => ({ canManage: true }))

vi.mock('../../announcements/store/avisosStore', () => ({
  useAvisosStore: (sel: (s: unknown) => unknown) => sel({ canManage: h.canManage })
}))

import TeamBackFrame from './TeamBackFrame'

const render = (): string =>
  renderToStaticMarkup(
    <MemoryRouter>
      <TeamBackFrame>
        <header>Painel</header>
      </TeamBackFrame>
    </MemoryRouter>
  )

describe('TeamBackFrame', () => {
  it('o time volta para a área do time', () => {
    h.canManage = true
    expect(render()).toContain('href="/time"')
    expect(render()).toContain('aria-label="Voltar para a área do time"')
  })

  it('para quem não é do time, nada cita a área (o /admin não revela que existe)', () => {
    h.canManage = false
    const html = render()
    expect(html).toContain('Painel')
    expect(html).not.toContain('/time')
    expect(html).not.toContain('área do time')
  })
})
