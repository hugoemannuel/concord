import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import { useServersStore } from '../../servers/store/serversStore'
import { useServerLevelStore } from '../store/serverLevelStore'
import { useServerLevelUpStore } from '../store/serverLevelUpStore'
import { ServerLevelChip } from './ServerLevelChip'
import { ServerLevelUpOverlay } from './ServerLevelUpOverlay'

jest.mock('../lib/serverSceneHtml.generated', () => ({ SERVER_SCENE_HTML: '<html><head></head><body><script>cena()</script></body></html>' }))
jest.mock('expo-secure-store')
jest.mock('../api/serverLevel', () => ({ fetchServerLevel: () => new Promise(() => {}) }))

const show = (over = {}) => act(async () => useServerLevelUpStore.getState().show({ serverId: 's1', level: 10, previous: 9, ...over }))
const html = (): string => screen.getByTestId('webview').props.source.html

beforeEach(() => {
  jest.restoreAllMocks()
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false)
  useServersStore.setState({ servers: [{ id: 's1', name: 'Brothers </script>', owner_id: 'x' }] })
  useServerLevelUpStore.setState({ current: null })
  useServerLevelStore.getState().reset()
})

describe('ServerLevelUpOverlay', () => {
  it('toca a cena do servidor, lida pelo leitor de tela, e some quando a página avisa o fim', async () => {
    await render(<ServerLevelUpOverlay />)
    expect(screen.queryByTestId('server-level-up')).toBeNull()
    await show()
    expect(screen.getByLabelText('Brothers </script> subiu para o nível 10')).toBeOnTheScreen()
    // O nome vem do servidor: não pode fechar o script da página.
    expect(html()).toContain('"level":10,"previous":9,"name":"Brothers \\u003c/script>"')
    await act(async () => screen.getByTestId('webview').props.onMessage({ nativeEvent: { data: 'done' } }))
    expect(screen.queryByTestId('server-level-up')).toBeNull()
  })

  it('do rank global: o nome e o ícone de um servidor que não é meu', async () => {
    await render(<ServerLevelUpOverlay />)
    await show({ serverId: 'fora', name: 'BH RX', iconUrl: 'https://x/a.png' })
    expect(html()).toContain('"name":"BH RX","iconUrl":"https://x/a.png"')
  })

  it('com "Remover animações" ligado, só aparece e some sozinha', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true)
    jest.useFakeTimers()
    await render(<ServerLevelUpOverlay />)
    await show()
    expect(screen.queryByTestId('webview')).toBeNull()
    expect(screen.getByText('Nível 10 do servidor', { includeHiddenElements: true })).toBeTruthy()
    await act(async () => jest.advanceTimersByTime(4000))
    expect(screen.queryByTestId('server-level-up')).toBeNull()
    jest.useRealTimers()
  })
})

describe('ServerLevelChip', () => {
  it('mostra o nível do servidor e, ao tocar, roda a animação dele', async () => {
    await render(<ServerLevelChip serverId="s1" />)
    expect(screen.queryByRole('button')).toBeNull()
    await act(async () => useServerLevelStore.getState().apply({ server_id: 's1', level: 12, xp: 0, xp_into_level: 0, xp_for_next: 100 }))
    expect(screen.getByText('Nv. 12')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Ver animação do nível do servidor' }))
    expect(useServerLevelUpStore.getState().current).toMatchObject({ serverId: 's1', level: 12, previous: 11 })
  })
})
