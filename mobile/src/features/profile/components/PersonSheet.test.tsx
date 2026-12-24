import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { blockUser, removeFriend, unblockUser } from '../../friends/api/friends'
import type { ProfileData } from '../lib/profileTypes'
import { PersonSheet } from './PersonSheet'

jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('expo-secure-store')
jest.mock('../../friends/api/friends', () => ({
  listFriends: jest.fn().mockResolvedValue([]),
  listPending: jest.fn().mockResolvedValue([]),
  listBlocked: jest.fn().mockResolvedValue([]),
  removeFriend: jest.fn().mockResolvedValue({ message: 'ok' }),
  blockUser: jest.fn().mockResolvedValue({ message: 'ok' }),
  unblockUser: jest.fn().mockResolvedValue({ message: 'ok' })
}))

const bia = { id: 'u2', username: 'bia', display_name: 'Bia' } as ProfileData

describe('PersonSheet', () => {
  beforeEach(() => jest.clearAllMocks())

  it('ligar fecha a folha e começa a ligação', async () => {
    const onCall = jest.fn()
    const onClose = jest.fn()
    await render(<PersonSheet profile={bia} relation="none" onCall={onCall} onClose={onClose} />)
    expect(screen.queryByRole('menuitem', { name: 'Remover amigo' })).toBeNull()
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Ligar' }))
    expect(onClose).toHaveBeenCalled()
    expect(onCall).toHaveBeenCalled()
  })

  it('remover amigo pede confirmação', async () => {
    await render(<PersonSheet profile={bia} relation="friend" onCall={jest.fn()} onClose={jest.fn()} />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Remover amigo' }))
    expect(screen.getByText('Remover Bia dos amigos?')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(removeFriend).toHaveBeenCalledWith('bia'))
  })

  it('bloquear pede confirmação', async () => {
    await render(<PersonSheet profile={bia} relation="none" onCall={jest.fn()} onClose={jest.fn()} />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Bloquear' }))
    expect(screen.getByText('Bloquear Bia?')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(blockUser).toHaveBeenCalledWith('u2'))
  })

  it('bloqueada: só desbloquear (sem ligar)', async () => {
    const onClose = jest.fn()
    await render(<PersonSheet profile={bia} relation="blocked" onCall={jest.fn()} onClose={onClose} />)
    expect(screen.queryByRole('menuitem', { name: 'Ligar' })).toBeNull()
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Desbloquear' }))
    expect(onClose).toHaveBeenCalled()
    await waitFor(() => expect(unblockUser).toHaveBeenCalledWith('u2'))
  })

  it('denunciar perfil abre ReportSheet e fica oculto para bot', async () => {
    await render(<PersonSheet profile={bia} serverId="s1" relation="none" onCall={jest.fn()} onClose={jest.fn()} />)
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Denunciar perfil' }))
    expect(await screen.findByText('Denunciar perfil')).toBeOnTheScreen()

    await render(<PersonSheet profile={{ ...bia, is_bot: true }} relation="none" onCall={jest.fn()} onClose={jest.fn()} />)
    // Bot da comunidade: dá para denunciar, mas não para ligar.
    expect(screen.getByRole('menuitem', { name: 'Denunciar perfil' })).toBeOnTheScreen()
    expect(screen.queryByRole('menuitem', { name: 'Ligar' })).toBeNull()
  })
})
