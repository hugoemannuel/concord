import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import { useAppUpdateStore } from '../store/appUpdateStore'
import { AppUpdateBanner } from './AppUpdateBanner'
import { AppUpdateHost } from './AppUpdateHost'

const mockAccept = jest.fn()
jest.mock('../lib/updateFlow', () => ({ acceptOffer: () => mockAccept() }))
jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const APK = 'https://github.com/hugoemannuel/concord/releases/download/android/salinha.apk'
const v11 = { versionCode: 11, apk: APK }

beforeEach(() => {
  jest.clearAllMocks()
  useAppUpdateStore.setState(useAppUpdateStore.getInitialState(), true)
  useToastStore.setState(useToastStore.getInitialState(), true)
})

describe('AppUpdateHost', () => {
  it('sem nada acontecendo, não mostra nada', async () => {
    await render(<AppUpdateHost />)
    expect(screen.queryByText('Tem versão nova da Salinha')).toBeNull()
    expect(screen.queryByText('Baixando a versão nova do app…')).toBeNull()
  })

  it('baixando: faixa no topo (só enquanto baixa)', async () => {
    await render(<AppUpdateBanner />)
    expect(screen.queryByText('Baixando a versão nova do app…')).toBeNull()
    await act(async () => useAppUpdateStore.setState({ status: 'downloading' }))
    expect(screen.getByText('Baixando a versão nova do app…')).toBeOnTheScreen()
  })

  it('oferta: aviso com Atualizar e Agora não', async () => {
    useAppUpdateStore.setState({ offer: v11 })
    await render(<AppUpdateHost />)
    expect(screen.getByText('Tem versão nova da Salinha')).toBeOnTheScreen()
    expect(screen.getByText('Atualize para receber as correções mais recentes.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Atualizar' }))
    expect(mockAccept).toHaveBeenCalled()
  })

  it('"Agora não" fecha o aviso e lembra a versão', async () => {
    useAppUpdateStore.setState({ offer: v11 })
    await render(<AppUpdateHost />)
    await fireEvent.press(screen.getByRole('button', { name: 'Agora não' }))
    expect(screen.queryByText('Tem versão nova da Salinha')).toBeNull()
    expect(useAppUpdateStore.getState().dismissedVersion).toBe(11)
  })

  it('falha no download: avisa uma vez e volta ao normal', async () => {
    await render(<AppUpdateHost />)
    await act(async () => useAppUpdateStore.setState({ status: 'failed' }))
    expect(JSON.stringify(useToastStore.getState())).toContain('Não deu para baixar a atualização. Tentamos de novo na próxima vez.')
    expect(useAppUpdateStore.getState().status).toBe('idle')
  })
})
