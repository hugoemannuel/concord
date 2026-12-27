import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { request } from '../../../shared/api/client'
import { useToastStore } from '../../../shared/store/toastStore'
import { useAuthStore } from '../../auth/store/authStore'
import type { ProfileData } from '../lib/profileTypes'
import { CopyProfileButton } from './CopyProfileButton'

jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('expo-secure-store')
jest.mock('../../../shared/api/client')

const requestMock = jest.mocked(request)
const me = { id: 'me', username: 'ana', display_name: 'Ana', email: 'a@b.co', status: 'dnd' as const }
const bia = { id: 'u2', username: 'bia', display_name: 'Bia' } as ProfileData

const confirm = async (): Promise<void> => {
  await fireEvent.press(screen.getByRole('button', { name: 'Copiar perfil' }))
  expect(screen.getByText('Copiar o perfil de Bia?')).toBeOnTheScreen()
  const buttons = screen.getAllByRole('button', { name: 'Copiar perfil' })
  await fireEvent.press(buttons[buttons.length - 1])
}

describe('CopyProfileButton', () => {
  beforeEach(() => {
    requestMock.mockReset()
    useAuthStore.setState({ ...useAuthStore.getInitialState(), status: 'signedIn', user: me })
  })

  it('confirma, copia o perfil do servidor mostrado e troca a minha conta na hora', async () => {
    requestMock.mockResolvedValue({ ...me, banner_color: '#112233', status: 'online' })
    await render(<CopyProfileButton profile={bia} serverId="s1" />)
    await confirm()
    await waitFor(() => expect(useAuthStore.getState().user?.banner_color).toBe('#112233'))
    expect(requestMock).toHaveBeenCalledWith('/users/me/profile/copy', { method: 'POST', body: JSON.stringify({ user_id: 'u2', server_id: 's1' }) })
    // O status escolhido neste aparelho continua valendo.
    expect(useAuthStore.getState().user?.status).toBe('dnd')
    expect(JSON.stringify(useToastStore.getState())).toContain('Perfil copiado!')
  })

  it('cancelar não muda nada', async () => {
    await render(<CopyProfileButton profile={bia} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Copiar perfil' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByText('Copiar o perfil de Bia?')).toBeNull()
    expect(requestMock).not.toHaveBeenCalled()
  })

  it('se não der, avisa e a minha conta fica como está', async () => {
    requestMock.mockRejectedValue(new Error('sem rede'))
    await render(<CopyProfileButton profile={bia} />)
    await confirm()
    await waitFor(() => expect(JSON.stringify(useToastStore.getState())).toContain('Não foi possível copiar o perfil.'))
    expect(useAuthStore.getState().user).toEqual(me)
  })
})
