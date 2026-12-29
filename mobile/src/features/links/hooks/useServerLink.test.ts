import { act, renderHook } from '@testing-library/react-native'
import { showToast } from '../../../shared/store/toastStore'
import { openServerLink } from '../lib/serverLink'
import { useServerLink } from './useServerLink'

const mockRouter = { replace: jest.fn(), dismissTo: jest.fn() }
const mockGoBack = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => mockRouter }))
jest.mock('../../../shared/hooks/useGoBack', () => ({ useGoBack: () => mockGoBack }))
jest.mock('../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))
jest.mock('../lib/serverLink', () => ({ openServerLink: jest.fn() }))

const target = (value: unknown) => jest.mocked(openServerLink).mockResolvedValue(value as never)
async function open() {
  const view = await renderHook(() => useServerLink('s1', 'c1', 't1'))
  await act(async () => {})
  return view
}

describe('useServerLink', () => {
  beforeEach(() => jest.clearAllMocks())

  it('com sala: troca a tela de passagem pela sala do link', async () => {
    target({ route: '/canal/c1' })
    await open()
    expect(openServerLink).toHaveBeenCalledWith({ serverId: 's1', channelId: 'c1', topicId: 't1' })
    expect(mockRouter.replace).toHaveBeenCalledWith('/canal/c1')
    expect(showToast).not.toHaveBeenCalled()
  })

  it('só o servidor: volta para a inicial, que já está nele', async () => {
    target({ home: true })
    await open()
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/')
    expect(mockGoBack).not.toHaveBeenCalled()
  })

  it('sem acesso: avisa e volta para a tela de antes', async () => {
    target({ notice: 'Você não faz parte deste servidor.' })
    await open()
    expect(showToast).toHaveBeenCalledWith('Você não faz parte deste servidor.', 'error')
    expect(mockGoBack).toHaveBeenCalledTimes(1)
  })

  it('a pessoa saiu antes da resposta: não mexe na tela em que ela está', async () => {
    let answer: (value: never) => void = () => {}
    jest.mocked(openServerLink).mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const view = await open()
    await view.unmount()
    await act(async () => answer({ route: '/canal/c1' } as never))
    expect(mockRouter.replace).not.toHaveBeenCalled()
  })
})
