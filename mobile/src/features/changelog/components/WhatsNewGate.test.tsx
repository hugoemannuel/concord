import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
const mockFetch = jest.fn()
jest.mock('../api/changelog', () => ({ fetchChangelog: () => mockFetch() }))
const mockStore: Record<string, string> = {}
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockStore[key] ?? null,
  setItemAsync: async (key: string, value: string) => {
    mockStore[key] = value
  }
}))
jest.mock('../lib/buildDate', () => ({ buildDate: () => '2026-12-28T12:00:00Z' }))

import { useAppUpdateStore } from '../../appUpdate/store/appUpdateStore'
import { SEEN_VERSION_KEY } from '../lib/seenVersion'
import { WhatsNewGate } from './WhatsNewGate'

const release = (version: string, day: string, text?: string) => ({
  version,
  released_at: `2026-12-${day}T12:00:00Z`,
  summary: '',
  entries: text ? [{ kind: 'feature', text, highlight: true }, { kind: 'fix', text: `Conserto da ${version}`, highlight: true }] : []
})
const releases = [release('1.3.0', '30', 'Ainda não está neste app'), release('1.2.0', '20', 'Nova'), release('1.1.0', '10', 'Pulada'), release('1.0.0', '01', 'Já vista')]

const open = (): Promise<unknown> =>
  render(
    <WhatsNewGate>
      <Text>anúncio</Text>
    </WhatsNewGate>
  ) as never

beforeEach(() => {
  jest.clearAllMocks()
  delete mockStore[SEEN_VERSION_KEY]
  mockFetch.mockResolvedValue(releases)
  useAppUpdateStore.setState({ status: 'idle', offer: null })
})

describe('novidades depois de atualizar', () => {
  it('mostra os destaques desde a última vista até a versão deste app, e só uma vez', async () => {
    mockStore[SEEN_VERSION_KEY] = '1.0.0'
    await open()
    expect(await screen.findByText('Novidades da Salinha')).toBeOnTheScreen()
    expect(screen.getByText('Nova')).toBeOnTheScreen()
    expect(screen.getByText('Pulada')).toBeOnTheScreen()
    expect(screen.getByText('Conserto da 1.2.0')).toBeOnTheScreen()
    expect(screen.queryByText('Já vista')).toBeNull()
    expect(screen.queryByText('Ainda não está neste app')).toBeNull()
    expect(screen.queryByText('anúncio')).toBeNull()

    await fireEvent.press(screen.getByText('Entendi'))
    expect(screen.queryByText('Novidades da Salinha')).toBeNull()
    expect(screen.getByText('anúncio')).toBeOnTheScreen()
    expect(mockStore[SEEN_VERSION_KEY]).toBe('1.2.0')
  })

  it('"Ver todas as novidades" marca como visto e abre a lista', async () => {
    mockStore[SEEN_VERSION_KEY] = '1.1.0'
    await open()
    await fireEvent.press(await screen.findByText('Ver todas as novidades'))
    expect(mockPush).toHaveBeenCalledWith('/novidades')
    expect(mockStore[SEEN_VERSION_KEY]).toBe('1.2.0')
  })

  it('primeira vez no aparelho: só guarda a versão, sem mostrar o histórico', async () => {
    await open()
    expect(await screen.findByText('anúncio')).toBeOnTheScreen()
    expect(screen.queryByText('Novidades da Salinha')).toBeNull()
    expect(mockStore[SEEN_VERSION_KEY]).toBe('1.2.0')
  })

  it('sem rede: nada aparece e nada é gravado', async () => {
    mockStore[SEEN_VERSION_KEY] = '1.0.0'
    mockFetch.mockRejectedValue(new Error('rede'))
    await open()
    expect(await screen.findByText('anúncio')).toBeOnTheScreen()
    expect(mockStore[SEEN_VERSION_KEY]).toBe('1.0.0')
  })

  it('espera a atualização do app que está baixando', async () => {
    mockStore[SEEN_VERSION_KEY] = '1.0.0'
    useAppUpdateStore.setState({ status: 'downloading' })
    await open()
    await act(async () => {})
    expect(screen.queryByText('Novidades da Salinha')).toBeNull()
    await act(async () => useAppUpdateStore.setState({ status: 'idle' }))
    expect(screen.getByText('Novidades da Salinha')).toBeOnTheScreen()
  })
})
