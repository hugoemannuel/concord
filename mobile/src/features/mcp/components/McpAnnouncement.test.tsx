import { fireEvent, render, screen } from '@testing-library/react-native'
import { ANNOUNCEMENTS } from '../../announcements/lib/registry'
import { MCP_ANNOUNCEMENT_ID, McpAnnouncement } from './McpAnnouncement'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

describe('anúncio da IA que cria servidores', () => {
  it('conta a novidade, leva às configurações da IA e fecha', async () => {
    const onClose = jest.fn()
    const onOpen = jest.fn()
    await render(<McpAnnouncement onClose={onClose} onOpen={onOpen} />)
    expect(screen.getByText('Sua IA agora cria e configura seus servidores')).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('Ver como conectar'))
    expect(onOpen).toHaveBeenCalledWith('/configuracoes/ia')
    await fireEvent.press(screen.getByText('Agora não'))
    expect(onClose).toHaveBeenCalled()
  })

  it('é o último da lista e aparece também para conta nova', () => {
    const last = ANNOUNCEMENTS[ANNOUNCEMENTS.length - 1]
    expect(last.id).toBe(MCP_ANNOUNCEMENT_ID)
    expect(last.news).toBeUndefined()
  })
})
