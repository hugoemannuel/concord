import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

const h = vi.hoisted(() => ({
  openProfile: vi.fn(),
  openServer: vi.fn(),
  meId: 'me-1'
}))

vi.mock('../store/reportModalStore', () => ({
  useReportModalStore: {
    getState: () => ({ openProfile: h.openProfile, openServer: h.openServer })
  }
}))
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: (sel: (s: { user: { id: string } | null }) => unknown) => sel({ user: { id: h.meId } })
}))
vi.mock('../../servers/store/serverStore', () => ({
  useServerStore: (sel: (s: unknown) => unknown) =>
    sel({ currentServer: { id: 's1' }, servers: [{ id: 'meu', owner_id: 'me-1' }, { id: 's1', owner_id: 'u2' }] })
}))

import ReportProfileButton from './ReportProfileButton'
import ReportServerLookButton from './ReportServerLookButton'
import ReportUserMenuItem from './ReportUserMenuItem'

describe('ReportServerLookButton', () => {
  it('aparece para membro e para quem está fora; some para o dono', () => {
    const html = (serverId: string): string =>
      renderToStaticMarkup(<ReportServerLookButton serverId={serverId} name="Clube" />)
    expect(html('s1')).toContain('Denunciar imagem, capa ou nome')
    expect(html('de-fora')).toContain('Denunciar imagem, capa ou nome')
    expect(html('meu')).toBe('')
  })

  it('clicar fecha o perfil do servidor antes de abrir a denúncia, já no foco certo', () => {
    const order: string[] = []
    h.openServer.mockImplementation(() => order.push('denúncia'))
    const button = ReportServerLookButton({ serverId: 's1', name: 'Clube', iconUrl: '/i.png', onOpen: () => order.push('fecha') })
    ;(button as React.ReactElement<{ onClick: () => void }>).props.onClick()
    expect(order).toEqual(['fecha', 'denúncia'])
    expect(h.openServer).toHaveBeenCalledWith({ focus: 'look', serverId: 's1', name: 'Clube', iconUrl: '/i.png' })
  })
})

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
