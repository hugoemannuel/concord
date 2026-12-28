import { act, fireEvent } from '@testing-library/react-native'
import { router, Stack } from 'expo-router'
import { renderRouter, screen } from 'expo-router/testing-library'
import { Text } from 'react-native'
import CallRoute from '../app/(app)/chamada'
import IncomingCallRoute from '../app/(app)/chamada-recebida'
import { useAuthStore } from '../src/features/auth/store/authStore'
import { IncomingCallBanner } from '../src/features/call/components/IncomingCallBanner'
import { useIncomingCallRoute } from '../src/features/call/hooks/useIncomingCallRoute'
import { resetCallStores, rig } from '../src/features/call/lib/callController.fakes'
import { useCallSessionStore } from '../src/features/call/store/callSessionStore'
import { useIncomingCallStore } from '../src/features/call/store/incomingCallStore'

// As telas da chamada com o controlador de verdade e a mídia falsa: o que abre, o que fica e o que fecha sozinho.

let mockController: ReturnType<typeof rig>['controller']
jest.mock('../src/features/call/lib/callRuntime', () => ({
  get callController() {
    return mockController
  }
}))
jest.mock('../src/features/call/lib/livekitCamera', () => ({ LiveCamera: () => null }))
jest.mock('../src/features/call/lib/livekitScreen', () => ({ LiveScreen: () => null }))
jest.mock('../src/features/call/lib/sounds/soundPlayer', () => ({ playSound: jest.fn(), stopSound: jest.fn() }))
jest.mock('expo-secure-store')

const ana = { id: 'u1', username: 'ana', display_name: 'Ana' }
const session = () => useCallSessionStore.getState()
const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(50)))

function Layout() {
  useIncomingCallRoute()
  return (
    <>
      <IncomingCallBanner />
      <Stack screenOptions={{ headerShown: false, animation: 'none' }} />
    </>
  )
}

const open = (initialUrl = '/') =>
  renderRouter({ _layout: Layout, index: () => <Text>início</Text>, 'canal/[id]': () => <Text>chat</Text>, chamada: CallRoute, 'chamada-recebida': IncomingCallRoute }, { initialUrl })

function start(over: Parameters<typeof rig>[0] = {}) {
  const r = rig({ meId: () => 'me', ...over })
  mockController = r.controller
  return r
}

const ring = () => act(async () => useIncomingCallStore.getState().ring({ callId: 'c1', conversationId: 'cv', initiator: ana }))

beforeEach(() => {
  resetCallStores()
  useAuthStore.setState({ status: 'signedIn', user: { id: 'me', username: 'eu', display_name: 'Eu', email: 'e@e.co' } })
})

describe('atender', () => {
  // Regressão: atender abria a chamada e o "fechar" da tela de atender a fechava logo em seguida.
  it('troca a tela de atender pela da chamada, e ela fica aberta', async () => {
    start()
    await open()
    await ring()
    expect(screen).toHavePathname('/chamada-recebida')
    await act(async () => void fireEvent.press(screen.getByRole('button', { name: 'Atender' })))
    await settle()
    expect(session().phase).toBe('active')
    expect(screen).toHavePathname('/chamada')
  })

  it('quem ligou desistiu: a tela de atender fecha', async () => {
    start()
    await open()
    await ring()
    await act(async () => useIncomingCallStore.getState().clear())
    expect(screen).toHavePathname('/')
  })
})

// Regressão: voltar na tela de atender deixava a chamada tocando sem jeito de atender nem de recusar.
describe('a faixa de quem voltou da tela de atender', () => {
  it('mostra Atender e Recusar enquanto toca; na própria tela de atender, não repete', async () => {
    start()
    await open()
    await ring()
    expect(screen.getAllByRole('button', { name: 'Atender' })).toHaveLength(1)
    await act(async () => router.back())
    expect(screen).toHavePathname('/')
    expect(screen.getByText('Ana')).toBeOnTheScreen()
    await act(async () => void fireEvent.press(screen.getByRole('button', { name: 'Atender' })))
    await settle()
    expect(screen).toHavePathname('/chamada')
    expect(session().phase).toBe('active')
    expect(screen.queryByRole('button', { name: 'Atender' })).toBeNull()
  })

  it('Recusar para de tocar e continua onde a pessoa estava', async () => {
    start()
    await open()
    await ring()
    await act(async () => router.back())
    await act(async () => void fireEvent.press(screen.getByRole('button', { name: 'Recusar' })))
    expect(useIncomingCallStore.getState().call).toBeNull()
    expect(screen).toHavePathname('/')
  })
})

// Regressão: a sessão passa por "sem chamada" ao começar e ao ser movido, e a tela se fechava.
describe('a tela da chamada', () => {
  it('continua aberta enquanto o Android pergunta do microfone', async () => {
    let answer: (ok: boolean) => void = () => {}
    start({ ensureMicPermission: () => new Promise<boolean>((resolve) => (answer = resolve)) })
    await open()
    await act(async () => {
      void mockController.joinChannel({ id: 'ch1', name: 'Geral', serverId: 's1' })
      router.push('/chamada')
    })
    expect(session().phase).toBe('idle')
    expect(screen).toHavePathname('/chamada')
    expect(screen.getByText('Geral')).toBeOnTheScreen()
    expect(screen.getByText('Conectando…')).toBeOnTheScreen()
    await act(async () => answer(true))
    await settle()
    expect(screen).toHavePathname('/chamada')
    expect(session().phase).toBe('active')
  })

  it('continua aberta quando um moderador me move de canal', async () => {
    start()
    await open()
    await act(async () => mockController.joinChannel({ id: 'ch1', name: 'Geral', serverId: 's1' }))
    await act(async () => router.push('/chamada'))
    await act(async () => {
      session().setMovedTo({ channelId: 'ch2', name: 'Jogos' })
      await mockController.followMove()
    })
    await settle()
    expect(screen).toHavePathname('/chamada')
    expect(screen.getByText('Jogos')).toBeOnTheScreen()
  })

  it('desistir na espera do microfone fecha a tela', async () => {
    start({ ensureMicPermission: () => new Promise<boolean>(() => {}) })
    await open()
    await act(async () => {
      void mockController.joinChannel({ id: 'ch1', name: 'Geral', serverId: 's1' })
      router.push('/chamada')
    })
    await act(async () => void fireEvent.press(screen.getByRole('button', { name: 'Sair da chamada' })))
    expect(screen).toHavePathname('/')
  })

  it('a chamada acaba com o chat aberto por cima: o chat fica, e a tela da chamada fecha ao voltar', async () => {
    start()
    await open()
    await act(async () => mockController.joinChannel({ id: 'ch1', name: 'Geral', serverId: 's1' }))
    await act(async () => router.push('/chamada'))
    await act(async () => router.push('/canal/c1'))
    await act(async () => mockController.leave())
    expect(screen).toHavePathname('/canal/c1')
    await act(async () => router.back())
    await settle()
    expect(screen).toHavePathname('/')
  })
})
