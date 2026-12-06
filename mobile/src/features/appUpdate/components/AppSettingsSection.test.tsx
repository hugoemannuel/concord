import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { fetchUpdateManifest } from '../api/updateManifest'
import { downloadApk } from '../lib/apkInstaller'
import { useAppUpdateStore } from '../store/appUpdateStore'
import { AppSettingsSection } from './AppSettingsSection'

const mockDev = { value: false }
jest.mock('../api/updateManifest', () => ({ fetchUpdateManifest: jest.fn() }))
jest.mock('../lib/apkInstaller', () => ({ downloadApk: jest.fn(() => new Promise(() => {})), cleanupApks: jest.fn(), openInstaller: jest.fn(() => Promise.resolve()) }))
jest.mock('../lib/installedVersion', () => ({ installedVersionCode: () => 10, isDevBuild: () => mockDev.value }))

describe('AppSettingsSection', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockDev.value = false
    useAppUpdateStore.setState({ status: 'idle', offer: null, readyUri: null })
  })

  it('mostra a versão e diz quando já está na mais recente', async () => {
    jest.mocked(fetchUpdateManifest).mockResolvedValue({ versionCode: 10, url: 'u', sha256: 's' } as never)
    await render(<AppSettingsSection />)
    expect(screen.getByText('10')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Procurar atualização' }))
    await waitFor(() => expect(screen.getByText('Você já tem a versão mais recente.')).toBeOnTheScreen())
    expect(downloadApk).not.toHaveBeenCalled()
  })

  it('versão nova: baixa', async () => {
    jest.mocked(fetchUpdateManifest).mockResolvedValue({ versionCode: 11, url: 'u', sha256: 's' } as never)
    await render(<AppSettingsSection />)
    await fireEvent.press(screen.getByRole('button', { name: 'Procurar atualização' }))
    await waitFor(() => expect(screen.getByText('Baixando a versão nova…')).toBeOnTheScreen())
    expect(downloadApk).toHaveBeenCalled()
  })

  it('sem rede e build de desenvolvimento', async () => {
    jest.mocked(fetchUpdateManifest).mockRejectedValue(new Error('rede'))
    const { rerender } = await render(<AppSettingsSection />)
    await fireEvent.press(screen.getByRole('button', { name: 'Procurar atualização' }))
    await waitFor(() => expect(screen.getByText('Não foi possível procurar agora. Tente de novo em instantes.')).toBeOnTheScreen())
    mockDev.value = true
    await rerender(<AppSettingsSection />)
    expect(screen.getByText('Desenvolvimento')).toBeOnTheScreen()
  })
})
