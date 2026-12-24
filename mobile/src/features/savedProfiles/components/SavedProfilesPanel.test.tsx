import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useAuthStore, type User } from '../../auth/store/authStore'
import * as api from '../api/savedProfiles'
import type { SavedProfile } from '../lib/savedProfiles'
import { useSavedProfilesStore } from '../store/savedProfilesStore'
import { SavedProfilesPanel } from './SavedProfilesPanel'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/savedProfiles', () => ({ listSavedProfiles: jest.fn(), createSavedProfile: jest.fn(), renameSavedProfile: jest.fn(), deleteSavedProfile: jest.fn(), updateSavedProfile: jest.fn(), applySavedProfile: jest.fn() }))

const me = { id: 'u1', username: 'ana', display_name: 'Ana', email: 'a@x.com' } as User
const casual = { id: 's1', name: 'Casual', fields: { display_name: 'Aninha' }, avatar_url: null, banner_url: null, created_at: '', updated_at: '' } as unknown as SavedProfile
const mocked = jest.mocked(api)

beforeEach(() => {
  jest.clearAllMocks()
  useSavedProfilesStore.getState().reset()
  useAuthStore.setState({ user: me })
  mocked.listSavedProfiles.mockResolvedValue([casual] as never)
})

describe('SavedProfilesPanel', () => {
  it('usar um salvo pede confirmação quando o de agora se perderia', async () => {
    mocked.applySavedProfile.mockResolvedValue({ ...me, display_name: 'Aninha' })
    await render(<SavedProfilesPanel />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Usar o perfil Casual' }))
    expect(mocked.applySavedProfile).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Usar perfil' }))
    await waitFor(() => expect(useAuthStore.getState().user?.display_name).toBe('Aninha'))
  })

  it('salvar o atual recusa nome repetido', async () => {
    await render(<SavedProfilesPanel />)
    await screen.findByText('Casual')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar perfil atual' }))
    await fireEvent.changeText(screen.getByLabelText('Nome do perfil'), 'casual')
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }))
    expect(mocked.createSavedProfile).not.toHaveBeenCalled()
  })
})
