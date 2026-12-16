import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

const h = vi.hoisted(() => ({ canManage: true }))

vi.mock('../../announcements/store/avisosStore', () => ({
  useAvisosStore: (sel: (s: unknown) => unknown) => sel({ canManage: h.canManage })
}))

import TeamRailButton from './TeamRailButton'

const render = (): string =>
  renderToStaticMarkup(<TeamRailButton active={false} onClick={() => {}} />)

describe('TeamRailButton', () => {
  it('aparece para o time', () => {
    h.canManage = true
    expect(render()).toContain('aria-label="Área do time"')
  })

  it('não existe para o resto', () => {
    h.canManage = false
    expect(render()).toBe('')
  })
})
