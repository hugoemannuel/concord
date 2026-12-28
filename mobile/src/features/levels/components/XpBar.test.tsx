import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native'
import type { ReactElement } from 'react'
import { StyleSheet } from 'react-native'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { onWsEvent, type WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { fetchMyLevel } from '../api/levels'
import { useLevelEvents } from '../hooks/useLevelEvents'
import { formatVoiceTime, levelPercent, levelTier, minutesToNext } from '../lib/levels'
import { useLevelStore } from '../store/levelStore'
import { XpBar } from './XpBar'
import { useBoostStore } from '../store/boostStore'
import { useXpEventStore } from '../../xpEvents/store/xpEventStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'

jest.mock('../../../shared/api/ws', () => ({ onWsEvent: jest.fn() }))
jest.mock('../api/levels', () => ({ fetchLevels: jest.fn(), fetchMyLevel: jest.fn() }))

const me = { user_id: 'u1', level: 12, xp: 5000, xp_into_level: 75, xp_for_next: 150, voice_seconds: 4500 }

describe('contas do XP', () => {
  it('percentual, tempo de call e minutos que faltam', () => {
    expect(levelPercent(75, 150)).toBe(50)
    expect(levelPercent(10, 0)).toBe(0)
    expect(levelPercent(500, 150)).toBe(100)
    expect(formatVoiceTime(45 * 60)).toBe('45 min')
    expect(formatVoiceTime(200 * 60)).toBe('3 h 20 min')
    expect(formatVoiceTime(12 * 3600)).toBe('12 h')
    expect(minutesToNext(75, 150)).toBe(8)
    expect(minutesToNext(200, 150)).toBe(0)
  })
})

describe('XpBar', () => {
  beforeEach(() => useLevelStore.setState({ me: null, levels: {} }))

  it('sem dados do nível, não mostra nada', async () => {
    await render(<XpBar pauseReason={null} />)
    expect(screen.queryByText(/Nível/)).toBeNull()
  })

  it('mostra o nível, o XP, a cor do tier e a descrição para o leitor de tela', async () => {
    useLevelStore.setState({ me })
    await render(<XpBar pauseReason={null} />)
    expect(screen.getByText('Nível 12')).toBeOnTheScreen()
    expect(screen.getByText('75/150 XP')).toBeOnTheScreen()
    expect(screen.getByRole('progressbar')).toHaveProp('accessibilityValue', { min: 0, max: 100, now: 50 })
    expect(screen.getByLabelText(/1 h 15 min de call no total, faltam cerca de 8 min para o nível 13/)).toBeOnTheScreen()
    expect(StyleSheet.flatten(screen.getByTestId('xp-bar-fill').props.style)).toMatchObject({
      backgroundColor: levelTier(12).color
    })
  })

  it('com 0% e ganhando XP, mantém largura mínima para o pulso aparecer', async () => {
    useLevelStore.setState({ me: { ...me, xp_into_level: 0 } })
    await render(<XpBar pauseReason={null} />)
    expect(StyleSheet.flatten(screen.getByTestId('xp-bar-fill').props.style)).toMatchObject({
      minWidth: 6
    })
  })

  it.each([
    ['muted', 'XP pausado (mutado)'],
    ['no_listeners', 'XP pausado (sem ouvintes)'],
    ['afk', 'XP pausado (inativo)'],
    ['calling', 'XP pausado']
  ] as const)('pausado (%s): mostra o motivo e deixa a barra cinza sem pulso', async (reason, label) => {
    useLevelStore.setState({ me })
    await render(<XpBar pauseReason={reason} />)
    expect(screen.getByText(label)).toBeOnTheScreen()
    expect(StyleSheet.flatten(screen.getByTestId('xp-bar-fill').props.style)).toMatchObject({
      backgroundColor: '#4b5563',
      opacity: 1
    })
  })
})

describe('XpBar: explicação ao tocar', () => {
  const renderBar = (bar: ReactElement) =>
    render(
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 740 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
        {bar}
      </SafeAreaProvider>
    )

  beforeEach(() => {
    useLevelStore.setState({ me, levels: {} })
    useBoostStore.getState().reset()
    useXpEventStore.setState({ active: null, next: null })
    useCallSessionStore.setState({ phase: 'active', callId: 'c1' })
  })

  it('fechada até tocar; tocar mostra quanto falta, como ganhar e o que faz parar', async () => {
    await renderBar(<XpBar pauseReason={null} />)
    expect(screen.queryByText('Como funciona o seu XP')).toBeNull()
    await fireEvent.press(screen.getByRole('progressbar'))
    expect(screen.getByText('Como funciona o seu XP')).toBeOnTheScreen()
    expect(screen.getByText('Ganhando 10 XP por minuto')).toBeOnTheScreen()
    expect(screen.getByText('Faltam 75 XP para o nível 13, cerca de 8 min de call.')).toBeOnTheScreen()
    expect(screen.getByText(/10 XP a cada minuto completo de call/)).toBeOnTheScreen()
    expect(screen.getByText('Ficar 10 minutos sem falar', { exact: false })).toBeOnTheScreen()
    await fireEvent.press(screen.getByLabelText('Fechar'))
    expect(screen.queryByText('Como funciona o seu XP')).toBeNull()
  })

  it('pausado diz por quê; bônus e evento de agora aparecem somados', async () => {
    useBoostStore.setState({ byCall: { c1: { percent: 150, eligible: 5 } } })
    const now = Date.now()
    useXpEventStore.setState({
      active: { id: 1, kind: 'happy_hour', percent: 200, starts_at: new Date(now - 60_000).toISOString(), ends_at: new Date(now + 7_200_000).toISOString() }
    })
    await renderBar(<XpBar pauseReason="afk" />)
    await fireEvent.press(screen.getByRole('progressbar'))
    expect(screen.getByText('XP pausado: 10 minutos sem falar')).toBeOnTheScreen()
    expect(screen.getByText('É só falar para voltar a ganhar.')).toBeOnTheScreen()
    expect(screen.getByLabelText('5 pessoas ganhando XP: 1,5x')).toBeOnTheScreen()
    expect(screen.getByLabelText(/^Happy Hour, termina em .*: 2x$/)).toBeOnTheScreen()
    expect(screen.getByLabelText('Tudo junto: 3x')).toBeOnTheScreen()
  })
})

describe('useLevelEvents', () => {
  let listener: (e: WsEvent) => void = () => {}
  beforeEach(() => {
    jest.clearAllMocks()
    useLevelStore.setState({ me: null, levels: {} })
    jest.mocked(fetchMyLevel).mockResolvedValue(me)
    jest.mocked(onWsEvent).mockImplementation((l) => {
      listener = l
      return jest.fn()
    })
  })

  it('deslogado não carrega nada', async () => {
    useAuthStore.setState({ ...useAuthStore.getInitialState(), status: 'signedOut' })
    await renderHook(() => useLevelEvents())
    expect(fetchMyLevel).not.toHaveBeenCalled()
  })

  it('logado carrega o nível e segue o level:update; outros eventos são ignorados', async () => {
    useAuthStore.setState({ ...useAuthStore.getInitialState(), status: 'signedIn' })
    await renderHook(() => useLevelEvents())
    await act(async () => {})
    expect(useLevelStore.getState().me?.level).toBe(12)
    await act(async () => listener({ type: 'level:update', payload: { ...me, level: 13, xp_into_level: 5 } }))
    expect(useLevelStore.getState().me?.level).toBe(13)
    await act(async () => listener({ type: 'message:create', payload: {} }))
    expect(useLevelStore.getState().me?.level).toBe(13)
  })

  it('falha ao carregar o nível não derruba', async () => {
    jest.mocked(fetchMyLevel).mockRejectedValue(new Error('x'))
    useAuthStore.setState({ ...useAuthStore.getInitialState(), status: 'signedIn' })
    await renderHook(() => useLevelEvents())
    await act(async () => {})
    expect(useLevelStore.getState().me).toBeNull()
  })
})

describe('XpBar: bônus de call cheia', () => {
  beforeEach(() => {
    useLevelStore.setState({ me, levels: {} })
    useBoostStore.getState().reset()
    useCallSessionStore.setState({ phase: 'active', callId: 'c1' })
  })

  it('com bônus na minha call, o rank e o multiplicador aparecem na barra; pausado, não', async () => {
    useBoostStore.setState({ byCall: { c1: { percent: 250, eligible: 5 } } })
    await render(<XpBar pauseReason={null} />)
    expect(screen.getByLabelText('Bônus de XP: rank S, x2.5')).toBeOnTheScreen()
    await render(<XpBar pauseReason="muted" />)
    expect(screen.queryByLabelText(/Bônus de XP/)).toBeNull()
  })

  it('sem bônus (ou bônus de outra call), nada', async () => {
    useBoostStore.setState({ byCall: { c2: { percent: 250, eligible: 5 } } })
    await render(<XpBar pauseReason={null} />)
    expect(screen.queryByLabelText(/Bônus de XP/)).toBeNull()
  })
})
