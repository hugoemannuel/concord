import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Text, Vibration } from 'react-native'
import { GestureHandlerRootView, State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { screenShell } from './ScreenShell'
import { SheetProvider } from './sheet/sheetHost'
import { UnsavedGuard, useUnsavedMark } from './UnsavedGuard'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
const mockRouter = { canGoBack: () => true, back: jest.fn(), replace: jest.fn() }
jest.mock('expo-router', () => ({ useIsFocused: () => true, useRouter: () => mockRouter }))

function Broken(): never {
  throw new Error('boom')
}

const shell = (name: string, children = <Broken />) => screenShell({ route: { name }, children })

describe('ScreenShell', () => {
  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}))
  afterEach(() => jest.restoreAllMocks())

  // Regressão: o erro de uma tela trocava o app inteiro pela tela de "Algo deu errado", sem saída.
  it('erro numa tela: só ela cai, e "Voltar" sai dela', async () => {
    await render(
      <>
        {shell('index', <Text>início</Text>)}
        {shell('perfil/[userId]')}
      </>
    )
    expect(screen.getByText('início')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('na tela inicial não há para onde voltar', async () => {
    await render(shell('index'))
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Voltar' })).toBeNull()
  })
})

describe('ScreenShell: voltar com o dedo', () => {
  const open = (route: string, children = <Text>tela</Text>) =>
    render(
      <GestureHandlerRootView>
        <SheetProvider>{shell(route, children)}</SheetProvider>
      </GestureHandlerRootView>
    )
  const drag = (route: string, translationX = 90) =>
    act(async () =>
      fireGestureHandler(getByGestureTestId(`voltar-${route}`), [
        { state: State.BEGAN, translationX: 0, velocityX: 0 },
        { state: State.ACTIVE, translationX, velocityX: 0 },
        { state: State.END, translationX, velocityX: 0 }
      ])
    )
  function Draft({ dirty }: { dirty: boolean }) {
    useUnsavedMark(dirty)
    return <Text>editor</Text>
  }
  const guarded = (dirty: boolean) => <UnsavedGuard onBack={mockRouter.back}>{() => <Draft dirty={dirty} />}</UnsavedGuard>

  beforeEach(() => {
    jest.clearAllMocks()
    mockRouter.canGoBack = () => true
    jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {})
  })
  afterEach(() => jest.restoreAllMocks())

  it('arrastar para a direita volta; pouco, não', async () => {
    await open('configuracoes/[secao]')
    await drag('configuracoes/[secao]', 30)
    expect(mockRouter.back).not.toHaveBeenCalled()
    await drag('configuracoes/[secao]')
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('aberta por um link, vai para o mesmo lugar da seta', async () => {
    mockRouter.canGoBack = () => false
    await open('propostas/[proposalId]')
    await drag('propostas/[proposalId]')
    expect(mockRouter.replace).toHaveBeenCalledWith('/propostas')
  })

  it('com algo por salvar, pergunta antes de sair', async () => {
    await open('propostas/nova', guarded(true))
    await drag('propostas/nova')
    expect(mockRouter.back).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('button', { name: 'Sair sem salvar' }))
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('com o guarda e nada por salvar, volta direto', async () => {
    await open('propostas/nova', guarded(false))
    await drag('propostas/nova')
    expect(mockRouter.back).toHaveBeenCalledTimes(1)
  })

  it('o chat e o início não ganham o gesto', async () => {
    await open('canal/[channelId]')
    expect(() => getByGestureTestId('voltar-canal/[channelId]')).toThrow()
  })
})
