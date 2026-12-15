import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../shared/ui/Modal', () => ({
  default: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <div>
      <h2>{title}</h2>
      {children}
    </div>
  )
}))
vi.mock('../../servers/store/serverStore', () => ({ useServerStore: { getState: () => ({}) } }))

import { renderToStaticMarkup } from 'react-dom/server'
import ModerateModal from './ModerateModal'

const ana = { serverId: 's1', userId: 'u1', name: 'Ana' }
const noop = (): void => {}

describe('ModerateModal', () => {
  it('banir: título, explicação, as escolhas de motivo e o botão travado até escolher', () => {
    const html = renderToStaticMarkup(<ModerateModal action="ban" target={ana} onClose={noop} />)
    expect(html).toContain('Banir Ana')
    expect(html).toContain('não consegue voltar')
    expect(html).toContain('Má conduta')
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled/)
  })
  it('expulsar: explica que pode voltar', () => {
    const html = renderToStaticMarkup(<ModerateModal action="kick" target={ana} onClose={noop} />)
    expect(html).toContain('Expulsar Ana')
    expect(html).toContain('pode voltar com um novo')
  })
  it('sem alvo: nada', () => {
    expect(renderToStaticMarkup(<ModerateModal action="ban" target={null} onClose={noop} />)).toBe('')
  })
})
