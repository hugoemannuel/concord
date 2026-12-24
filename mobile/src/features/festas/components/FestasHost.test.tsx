import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { AccessibilityInfo } from 'react-native'
import { useAppUpdateStore } from '../../appUpdate/store/appUpdateStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useIncomingCallStore } from '../../call/store/incomingCallStore'
import type { Festa } from '../lib/agenda'
import type { LacoOptions } from '../lib/cena/laco'
import { useRetrospectivaStore } from '../../retrospectiva/store/retrospectivaStore'
import { useFestasStore } from '../store/festasStore'
import { artRect, FestaCena } from './FestaCena'
import { FestasHost } from './FestasHost'

const mockFetch = jest.fn()
const mockMark = jest.fn()
jest.mock('../api/festas', () => ({ fetchFestas: () => mockFetch(), markFestaSeen: (id: string) => mockMark(id) }))
// O laço e o desenho são conferidos em cena.test.ts; aqui o teste diz em que ponto a cena está.
const mockLaco = { options: null as LacoOptions | null, play: jest.fn(), pause: jest.fn(), time: () => 0 }
jest.mock('../lib/cena/laco', () => ({
  createLaco: (options: LacoOptions) => {
    mockLaco.options = options
    return mockLaco
  }
}))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const now = Date.now()
const natal: Festa = { id: 'natal-2026', kind: 'natal', startsAt: now - 3_600_000, endsAt: now + 3_600_000, seen: false }

/** Reduzir movimento: a cena já pronta, sem esperar a história. */
const reduceMotion = (on: boolean) => jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(on)

beforeEach(() => {
  jest.clearAllMocks()
  mockFetch.mockResolvedValue({ festas: [natal], offset: 0 })
  mockMark.mockResolvedValue(true)
  useAppUpdateStore.setState({ status: 'idle', offer: null })
  useIncomingCallStore.setState({ call: null })
  useAuthStore.setState({ user: { id: 'eu', username: 'bia', display_name: 'Bia' } as never })
  reduceMotion(true)
})

describe('FestasHost', () => {
  it('no dia abre uma vez, com os textos da festa, e o botão fecha', async () => {
    await render(<FestasHost />)
    expect(await screen.findByLabelText('Feliz Natal')).toBeOnTheScreen()
    expect(screen.getByText('Bia, que o seu Natal seja cheio de gente querida e boas conversas.')).toBeOnTheScreen()
    expect(mockMark).toHaveBeenCalledTimes(1)
    await act(async () => fireEvent.press(screen.getByText('Feliz Natal!')))
    expect(screen.queryByLabelText('Feliz Natal')).toBeNull()
    expect(useFestasStore.getState().festas[0].seen).toBe(true)
    expect(mockMark).toHaveBeenCalledTimes(1)
  })

  it('já vista em outro aparelho: não abre', async () => {
    mockMark.mockResolvedValue(false)
    await render(<FestasHost />)
    await act(async () => {})
    expect(mockMark).toHaveBeenCalledTimes(1)
    expect(screen.queryByLabelText('Fechar')).toBeNull()
  })

  it('espera a atualização do app sair da tela; chamada tocando fecha', async () => {
    useAppUpdateStore.setState({ status: 'downloading' as never, offer: null })
    await render(<FestasHost />)
    await act(async () => {})
    expect(mockMark).not.toHaveBeenCalled()
    await act(async () => useAppUpdateStore.setState({ status: 'idle', offer: null }))
    expect(await screen.findByLabelText('Fechar')).toBeOnTheScreen()
    await act(async () => useIncomingCallStore.setState({ call: { callId: 'c', conversationId: null, initiator: {} as never } }))
    expect(screen.queryByLabelText('Fechar')).toBeNull()
  })

  it('espera a pessoa fechar a Retrospectiva', async () => {
    useRetrospectivaStore.setState({ story: {} as never })
    await render(<FestasHost />)
    await act(async () => {})
    expect(mockMark).not.toHaveBeenCalled()
    await act(async () => useRetrospectivaStore.getState().hide())
    expect(await screen.findByLabelText('Feliz Natal')).toBeOnTheScreen()
  })

  it('com movimento, começa só com a cena: o letreiro vem depois', async () => {
    reduceMotion(false)
    await render(<FestasHost />)
    expect(await screen.findByLabelText('Fechar')).toBeOnTheScreen()
    expect(screen.queryByLabelText('Feliz Natal')).toBeNull()
  })
})

describe('a cena rodando', () => {
  beforeEach(() => reduceMotion(false))
  const at = (run: (o: LacoOptions) => void) => act(async () => run(mockLaco.options!))

  it('Natal: o trenó puxa a luz da vila, e o letreiro e a mensagem entram nas fases deles', async () => {
    await render(<FestaCena kind="natal" countdown={0} year="2027" name="Bia" onClose={jest.fn()} />)
    expect(mockLaco.play).toHaveBeenCalled()
    await at((o) => o.onFrame?.(4))
    await at((o) => o.render((ctx) => o.roteiro.draw(ctx)))
    expect(screen.queryByLabelText('Feliz Natal')).toBeNull()
    await at((o) => o.onFase('titulo'))
    expect(screen.getByLabelText('Feliz Natal')).toBeOnTheScreen()
    expect(screen.queryByText('Feliz Natal!')).toBeNull()
    await at((o) => o.onFase('mensagem'))
    expect(screen.getByText('Toque no céu para soltar fogos')).toBeOnTheScreen()
  })

  it('a virada: o número acompanha a contagem e some no zero', async () => {
    await render(<FestaCena kind="ano_novo" countdown={3} year="2027" name="Bia" onClose={jest.fn()} />)
    expect(screen.getByText('3')).toBeOnTheScreen()
    await at((o) => o.onFrame?.(-1.5))
    expect(screen.getByText('2')).toBeOnTheScreen()
    await at((o) => o.onFrame?.(0))
    expect(screen.queryByText('2')).toBeNull()
  })
})

describe('artRect', () => {
  it('cobre a tela, encostada embaixo e centrada', () => {
    const tall = artRect({ w: 400, h: 900 })
    expect(tall.y + tall.height).toBeCloseTo(900)
    expect(tall.height).toBeGreaterThanOrEqual(900)
    expect(tall.x + tall.width / 2).toBeCloseTo(200)
    const wide = artRect({ w: 900, h: 400 })
    expect(wide.width).toBeCloseTo(900)
    expect(wide.y + wide.height).toBeCloseTo(400)
  })
})
