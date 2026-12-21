import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Text } from 'react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useServersStore } from '../../servers/store/serversStore'
import { acceptRules, getWelcome, sendAnswers, type WelcomeView } from '../api/boasVindas'
import { afterRules } from '../lib/afterRules'
import { useBoasVindasStore } from '../store/boasVindasStore'
import { BoasVindasHost } from './BoasVindasHost'
import { RulesGate } from './RulesGate'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
let mockEmit: (event: unknown) => void = () => {}
jest.mock('../../../shared/api/ws', () => ({
  onWsEvent: (fn: (event: unknown) => void) => {
    mockEmit = fn
    return () => {}
  }
}))
let mockReconnect: () => void = () => {}
jest.mock('../../../shared/api/realtime', () => ({
  onRealtimeReconnect: (fn: () => void) => {
    mockReconnect = fn
    return () => {}
  }
}))
jest.mock('../api/boasVindas', () => ({ getWelcome: jest.fn(), acceptRules: jest.fn(), sendAnswers: jest.fn() }))

const view = (over: Partial<WelcomeView> = {}): WelcomeView => ({
  enabled: true,
  show: true,
  rules_pending: true,
  completed: false,
  message: 'Que bom que você veio',
  channel_ids: ['c1', 'v1'],
  rules: ['Respeite todo mundo'],
  rules_version: 3,
  questions: [{ id: 'q', text: 'O que você joga?', multiple: false, required: true, options: [{ id: 'a', text: 'LoL' }] }],
  answers: {},
  ...over
})
const store = () => useBoasVindasStore.getState()
const button = (name: string) => screen.getByRole('button', { name })

beforeEach(() => {
  jest.clearAllMocks()
  store().reset()
  useAuthStore.setState({ user: { id: 'eu' } as never })
  useServersStore.setState({
    servers: [{ id: 's1', name: 'Turma', owner_id: 'dono' }],
    channelsByServer: { s1: [{ id: 'c1', name: 'geral', type: 'text', server_id: 's1' }, { id: 'v1', name: 'Sala', type: 'voice', server_id: 's1' }] as never }
  })
})

it('do começo ao fim: mensagem, regras, pergunta e canais', async () => {
  jest.mocked(acceptRules).mockResolvedValue(view({ rules_pending: false }))
  jest.mocked(sendAnswers).mockResolvedValue(view({ rules_pending: false, completed: true, show: false }))
  store().put('s1', view())
  store().openEntry('s1')
  await render(<BoasVindasHost />)
  expect(screen.getByText('Que bom que você veio')).toBeOnTheScreen()
  await fireEvent.press(button('Continuar'))
  expect(button('Aceitar as regras')).toBeDisabled()
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Li e aceito as regras' }))
  await fireEvent.press(button('Aceitar as regras'))
  expect(await screen.findByText('O que você joga?')).toBeOnTheScreen()
  expect(acceptRules).toHaveBeenCalledWith('s1', 3)
  await fireEvent.press(screen.getByRole('radio', { name: 'LoL' }))
  await fireEvent.press(button('Concluir'))
  await waitFor(() => expect(sendAnswers).toHaveBeenCalledWith('s1', { q: ['a'] }, true))
  expect(screen.queryByText('# Sala')).toBeNull()
  await fireEvent.press(await screen.findByRole('button', { name: 'Abrir geral' }))
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/canal/[channelId]', params: { channelId: 'c1', name: 'geral', serverId: 's1' } })
  expect(store().open).toBeNull()
})

it('com erro continua no passo', async () => {
  jest.mocked(acceptRules).mockRejectedValue(new Error('rede'))
  store().put('s1', view({ message: '' }))
  store().openEntry('s1')
  await render(<BoasVindasHost />)
  await fireEvent.press(screen.getByRole('checkbox', { name: 'Li e aceito as regras' }))
  await fireEvent.press(button('Aceitar as regras'))
  await waitFor(() => expect(button('Aceitar as regras')).toBeEnabled())
  expect(store().open).not.toBeNull()
})

it('no lugar do campo de mensagem fica o aviso, até o aceite', async () => {
  jest.mocked(getWelcome).mockResolvedValue(view())
  await render(
    <RulesGate serverId="s1">
      <Text>campo</Text>
    </RulesGate>
  )
  await fireEvent.press(await screen.findByRole('button', { name: 'Ver as regras' }))
  expect(store().open).toEqual({ serverId: 's1', mode: 'entry' })
  expect(screen.queryByText('campo')).toBeNull()
  await act(async () => store().put('s1', view({ rules_pending: false })))
  expect(screen.getByText('campo')).toBeOnTheScreen()
})

it('entrar em call espera o aceite', () => {
  const run = jest.fn()
  store().put('s1', view())
  afterRules('s1', run)
  expect(run).not.toHaveBeenCalled()
  expect(store().open?.serverId).toBe('s1')
  afterRules('s2', run)
  expect(run).toHaveBeenCalledTimes(1)
})

it('o dono pediu novo aceite: a tela abre só com as regras', async () => {
  store().put('s1', view({ rules_pending: false, completed: true, show: false }))
  useBoasVindasStore.setState({ visited: 's1' })
  jest.mocked(getWelcome).mockResolvedValue(view({ completed: true }))
  await render(<BoasVindasHost />)
  await act(async () => mockEmit({ type: 'boasvindas:config', payload: { server_id: 's1' } }))
  expect(await screen.findByText('Respeite todo mundo')).toBeOnTheScreen()
  expect(screen.queryByText(/Passo/)).toBeNull()
  await act(async () => mockEmit({ type: 'boasvindas:member', payload: { server_id: 's1' } }))
  await act(async () => mockEmit({ type: 'boasvindas:member', payload: { server_id: 'outro' } }))
  expect(getWelcome).toHaveBeenCalledTimes(2)
})

it('a conexão voltou: relê o servidor aberto', async () => {
  jest.mocked(getWelcome).mockResolvedValue(view())
  await render(<BoasVindasHost />)
  await act(async () => mockReconnect())
  expect(getWelcome).not.toHaveBeenCalled()
  store().put('s1', view({ show: false, rules_pending: false }))
  useBoasVindasStore.setState({ visited: 's1' })
  await act(async () => mockReconnect())
  expect(store().open?.serverId).toBe('s1')
})

it('só canais de voz sugeridos: o passo deles não existe no celular', async () => {
  store().put('s1', view({ message: '', rules: [], rules_pending: false, channel_ids: ['v1'] }))
  store().openEntry('s1')
  await render(<BoasVindasHost />)
  expect(screen.getByText('O que você joga?')).toBeOnTheScreen()
  expect(screen.queryByText(/Passo/)).toBeNull()
})

it('rever pelo menu: as regras só para ler', async () => {
  store().put('s1', view({ rules_pending: false, completed: true, show: false }))
  store().openReview('s1')
  await render(<BoasVindasHost />)
  expect(screen.getByText('Regras e respostas')).toBeOnTheScreen()
  expect(screen.queryByRole('checkbox')).toBeNull()
})
