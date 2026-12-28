import { fireEvent, render, screen } from '@testing-library/react-native'
import { switchNatal } from '../../appearance/lib/applyTheme'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { NatalAnnouncement } from './NatalAnnouncement'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../appearance/lib/applyTheme', () => ({ switchNatal: jest.fn(() => Promise.resolve()) }))

const onClose = jest.fn()
beforeEach(() => {
  jest.clearAllMocks()
  useCallSessionStore.getState().reset()
})

describe('anúncio do tema de Natal', () => {
  it('manter só fecha; desabilitar fecha e volta para o tema de antes', async () => {
    await render(<NatalAnnouncement onClose={onClose} onOpen={jest.fn()} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Manter tema natalino' }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(switchNatal).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Desabilitar' }))
    expect(onClose).toHaveBeenCalledTimes(2)
    expect(switchNatal).toHaveBeenCalledWith(false)
  })

  it('em chamada não desabilita: reiniciar derrubaria a ligação', async () => {
    useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active' })
    await render(<NatalAnnouncement onClose={onClose} onOpen={jest.fn()} />)
    expect(screen.getByRole('button', { name: 'Desabilitar' })).toBeDisabled()
    expect(screen.getByText(/Saia da chamada/)).toBeOnTheScreen()
  })
})
