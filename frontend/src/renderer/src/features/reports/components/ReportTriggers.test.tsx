import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

const h = vi.hoisted(() => ({
  openProfile: vi.fn(),
  meId: 'me-1'
}))

vi.mock('../store/reportModalStore', () => ({
  useReportModalStore: {
    getState: () => ({ openProfile: h.openProfile })
  }
}))
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: (sel: (s: { user: { id: string } | null }) => unknown) => sel({ user: { id: h.meId } })
}))
vi.mock('../../servers/store/serverStore', () => ({
  useServerStore: (sel: (s: { currentServer: { id: string } | null }) => unknown) =>
    sel({ currentServer: { id: 's1' } })
}))

import ReportProfileButton from './ReportProfileButton'
import ReportUserMenuItem from './ReportUserMenuItem'

describe('ReportProfileButton e ReportUserMenuItem', () => {
  it('renderiza Denunciar perfil no cartão (inclusive para desconhecido)', () => {
    const html = renderToStaticMarkup(
      <ReportProfileButton userId="u2" displayName="Bia" username="bia" />
    )
    expect(html).toContain('Denunciar perfil')
  })

  it('oculta item do menu para si mesmo e bots', () => {
    expect(
      renderToStaticMarkup(
        <ReportUserMenuItem userId="me-1" name="Eu" itemClass="x" close={() => {}} />
      )
    ).toBe('')
    expect(
      renderToStaticMarkup(
        <ReportUserMenuItem
          userId="53414c49-4e48-4100-8000-000000000002"
          name="Salinha Bot"
          itemClass="x"
          close={() => {}}
        />
      )
    ).toBe('')
    expect(
      renderToStaticMarkup(
        <ReportUserMenuItem userId="u2" name="Bia" itemClass="x" close={() => {}} />
      )
    ).toContain('Denunciar perfil')
  })
})
