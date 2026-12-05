import { act, render, screen } from '@testing-library/react-native'
import { useLevelStore } from '../store/levelStore'
import { useLevelBannerStore } from '../store/levelBannerStore'
import { useLevelSceneTrigger } from '../hooks/useLevelSceneTrigger'
import { LevelUpBanner } from './LevelUpBanner'

jest.mock('expo-secure-store')
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 30, bottom: 0, left: 0, right: 0 }) }))

const me = (level: number) => ({ user_id: 'eu', level }) as never

function Host() {
  useLevelSceneTrigger()
  return <LevelUpBanner />
}

describe('LevelUpBanner', () => {
  beforeEach(() => {
    useLevelBannerStore.setState({ banner: null })
    useLevelStore.setState({ me: null, levels: {} })
  })

  it('subir de nível comum mostra a faixa e ela some sozinha', async () => {
    jest.useFakeTimers()
    await render(<Host />)
    await act(async () => useLevelStore.setState({ me: me(40) }))
    expect(screen.queryByRole('alert')).toBeNull()
    await act(async () => useLevelStore.setState({ me: me(41) }))
    expect(screen.getByText('Você subiu de nível!')).toBeOnTheScreen()
    expect(screen.getByText('Faixa Safira')).toBeOnTheScreen()
    expect(screen.getByLabelText('Nível 41 · Safira')).toBeOnTheScreen()
    expect(screen.queryByText(/Nova faixa/)).toBeNull()
    await act(async () => jest.advanceTimersByTime(4000))
    expect(screen.queryByText('Você subiu de nível!')).toBeNull()
    jest.useRealTimers()
  })

  it('marco que abre faixa nova mostra o marco e a faixa nova', async () => {
    await render(<LevelUpBanner />)
    await act(async () => useLevelBannerStore.getState().show(50, 49))
    expect(screen.getByText('Marco 50 alcançado!')).toBeOnTheScreen()
    expect(screen.getByText('Nova faixa: Ametista!')).toBeOnTheScreen()
  })

  it('fica abaixo da barra de status (área segura), não por cima do relógio', async () => {
    await render(<LevelUpBanner />)
    await act(async () => useLevelBannerStore.getState().show(41, 40))
    expect(screen.getByTestId('level-up-banner')).toHaveStyle({ top: 30 + 8 })
  })

  it('o primeiro nível carregado não mostra nada', async () => {
    await render(<Host />)
    await act(async () => useLevelStore.setState({ me: me(12) }))
    expect(screen.queryByText('Você subiu de nível!')).toBeNull()
  })
})
