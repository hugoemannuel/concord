import { act, render, screen } from '@testing-library/react-native'
import { useLevelStore } from '../store/levelStore'
import { useLevelSceneStore } from '../store/levelSceneStore'
import { LevelSceneOverlay } from './LevelSceneOverlay'

jest.mock('../lib/levelSceneHtml.generated', () => ({ LEVEL_SCENE_HTML: '<html><head><meta charset="utf-8"></head><body><script>cena()</script></body></html>' }))
jest.mock('expo-secure-store')

const me = (level: number) => ({ user_id: 'eu', level }) as never

describe('LevelSceneOverlay', () => {
  beforeEach(() => {
    useLevelSceneStore.setState({ scene: null })
    useLevelStore.setState({ me: null, levels: {} })
  })

  it('subir de nível abre a cena com o nível anterior; o fim avisado pela página fecha', async () => {
    await render(<LevelSceneOverlay />)
    await act(async () => useLevelStore.setState({ me: me(19) }))
    expect(screen.queryByTestId('level-scene')).toBeNull()
    await act(async () => useLevelStore.setState({ me: me(20) }))
    const web = screen.getByTestId('webview')
    // O nível vai escrito no próprio HTML, antes do script da cena: no Android o injectedJavaScriptBeforeContentLoaded
    // corre contra a página (evaluateJavascript no onPageStarted) e, perdendo, a cena fechava sem aparecer.
    expect(web.props.injectedJavaScriptBeforeContentLoaded).toBeUndefined()
    expect(web.props.source.html).toBe('<html><head><script>window.__LEVEL_SCENE__={"level":20,"previous":19};</script><meta charset="utf-8"></head><body><script>cena()</script></body></html>')
    await act(async () => web.props.onMessage({ nativeEvent: { data: 'done' } }))
    expect(screen.queryByTestId('level-scene')).toBeNull()
  })

  it('o primeiro nível carregado e XP sem mudar de nível não abrem nada', async () => {
    await render(<LevelSceneOverlay />)
    await act(async () => useLevelStore.setState({ me: me(30) }))
    await act(async () => useLevelStore.setState({ me: me(30) }))
    expect(screen.queryByTestId('level-scene')).toBeNull()
  })

  it('a cena nunca fica presa: fecha sozinha depois do tempo limite', async () => {
    jest.useFakeTimers()
    await render(<LevelSceneOverlay />)
    await act(async () => useLevelSceneStore.getState().show(24, 23))
    expect(screen.getByTestId('level-scene')).toBeOnTheScreen()
    await act(async () => jest.advanceTimersByTime(15000))
    expect(screen.queryByTestId('level-scene')).toBeNull()
    jest.useRealTimers()
  })
})
