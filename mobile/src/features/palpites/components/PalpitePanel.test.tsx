import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useParticipantsStore } from '../../call/store/participantsStore'
import { useScreenShareStore } from '../../call/store/screenShareStore'
import { acceptCancel, cancelPalpite, fetchPalpites, fetchPoints, lockPalpite, openPalpite, resolvePalpite, setPalpiteExcess, stakePalpite, type Palpite, type PalpiteList, type PointsView } from '../api/palpites'
import { usePalpitesStore } from '../store/palpitesStore'
import { PalpiteChip } from './PalpiteChip'
import { PalpitePanel } from './PalpitePanel'

jest.mock('../api/palpites', () => ({
  ...jest.requireActual('../api/palpites'),
  fetchPoints: jest.fn(),
  fetchPalpites: jest.fn(),
  openPalpite: jest.fn(),
  stakePalpite: jest.fn(),
  setPalpiteExcess: jest.fn(),
  lockPalpite: jest.fn(),
  resolvePalpite: jest.fn(),
  cancelPalpite: jest.fn(),
  acceptCancel: jest.fn()
}))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const palpite = (over: Partial<Palpite> = {}): Palpite => ({
  id: 'p1',
  call_id: 'c1',
  sharer_id: 'mugis',
  opener_id: 'ana',
  question: 'Mugis ganha essa?',
  option_a: 'Ganha',
  option_b: 'Perde',
  mode: 'manual',
  status: 'open',
  winner: '',
  closes_at: new Date(Date.now() + 120_000).toISOString(),
  created_at: new Date().toISOString(),
  total_a: 0,
  total_b: 0,
  count_a: 0,
  count_b: 0,
  auto: null,
  my: null,
  ...over
})
const points: PointsView = { enabled: true, points: 1000, balance_cents: 100050, min_stake: 5, max_stake: 500, windows: [60, 180], can_play: true, blocked: '' }
const listOf = (palpites: Palpite[], over: Partial<PalpiteList> = {}): PalpiteList => ({ enabled: true, palpites, lol_sharers: [], tft_sharers: [], dota_sharers: [], cs2_sharers: [], can_moderate: false, ...over })

const press = (name: string | RegExp): Promise<void> => act(async () => void fireEvent.press(screen.getByRole('button', { name })))

const open = async (list: PalpiteList, balance: Partial<PointsView> = {}): Promise<void> => {
  jest.mocked(fetchPalpites).mockResolvedValue(list)
  jest.mocked(fetchPoints).mockResolvedValue({ ...points, ...balance })
  await render(
    <>
      <PalpiteChip userId="mugis" />
      <PalpitePanel />
    </>
  )
  await press(/^Palpite/)
}

beforeEach(() => {
  jest.clearAllMocks()
  usePalpitesStore.getState().reset()
  usePalpitesStore.setState({ enabled: true, points })
  useAuthStore.setState({ user: { id: 'eu', username: 'eu', display_name: 'Eu', email: 'e@e.co' } })
  useCallSessionStore.setState({ callId: 'c1' })
  useScreenShareStore.getState().setSharers(['mugis'])
  useParticipantsStore.setState({ people: [{ id: 'ana', username: 'ana', display_name: 'Ana' }, { id: 'mugis', username: 'mugis', display_name: 'Mugis' }] })
})

describe('chip da live', () => {
  it('fora da prévia do time, ou de quem não transmite, não aparece', async () => {
    usePalpitesStore.setState({ enabled: false })
    await render(<PalpiteChip userId="mugis" />)
    expect(screen.queryByRole('button')).toBeNull()
    await act(async () => usePalpitesStore.setState({ enabled: true }))
    expect(screen.getByRole('button', { name: 'Palpite' })).toBeOnTheScreen()
    await act(async () => useScreenShareStore.getState().setSharers([]))
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('painel do palpite', () => {
  it('sem palpite: abre um com a pergunta e o prazo padrão', async () => {
    await open(listOf([]))
    expect(screen.getByText('Nenhum palpite nessa live ainda.')).toBeOnTheScreen()
    expect(screen.getByText('Seus pontos: 1.000,5')).toBeOnTheScreen()
    await press('Abrir palpite')
    expect(screen.getByLabelText('Pergunta').props.value).toBe('Mugis ganha essa?')
    jest.mocked(openPalpite).mockResolvedValue(palpite({ opener_id: 'eu' }))
    await press('Abrir palpite')
    expect(openPalpite).toHaveBeenCalledWith('c1', { sharer_id: 'mugis', question: 'Mugis ganha essa?', option_a: 'Ganha', option_b: 'Perde', mode: 'manual', window_seconds: 180 })
    expect(screen.getByText('Gerenciar')).toBeOnTheScreen()
  })

  it('opções iguais: diz o problema e não envia', async () => {
    await open(listOf([]))
    await press('Abrir palpite')
    await act(async () => void fireEvent.changeText(screen.getByLabelText('Opção 2'), 'ganha'))
    await press('Abrir palpite')
    expect(screen.getByText('As duas opções precisam ser diferentes.')).toBeOnTheScreen()
    expect(openPalpite).not.toHaveBeenCalled()
  })

  it('palpitar: escolhe o lado e o valor, vê a prévia e envia', async () => {
    await open(listOf([palpite({ total_b: 100, count_b: 1, stakes: [{ option: 'b', points: 100, excess: 'keep' }] })]))
    expect(screen.getByRole('button', { name: 'Palpitar' })).toBeDisabled()
    await press(/^Ganha/)
    await press('50')
    expect(screen.getByText('Pondo mais 50: se der Ganha, você ganha +100 pontos.')).toBeOnTheScreen()
    jest.mocked(stakePalpite).mockResolvedValue(palpite({ my: { option: 'a', points: 50, payout: 0 } }))
    await press('Palpitar')
    expect(stakePalpite).toHaveBeenCalledWith('p1', 'a', 50)
    expect(screen.getByText('Você pôs 50 em Ganha')).toBeOnTheScreen()
  })

  it('sem pontos: vê tudo, mas não palpita', async () => {
    await open(listOf([palpite()]), { points: 0, balance_cents: 0 })
    expect(screen.getByText('Você ainda não tem pontos para palpitar.')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: '5' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Palpitar' })).toBeDisabled()
  })

  it('conta que não pode palpitar vê o motivo', async () => {
    await open(listOf([]), { can_play: false, blocked: 'email' })
    expect(screen.getByText('Confirme seu e-mail para palpitar.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Abrir palpite' })).toBeNull()
  })

  it('1 contra 1 desbalanceado: o lado pesado escolhe retirar o excedente', async () => {
    const mine = palpite({ total_a: 500, total_b: 100, count_a: 1, count_b: 1, my: { option: 'a', points: 500, payout: 0 }, stakes: [{ option: 'a', points: 500, excess: 'keep' }, { option: 'b', points: 100, excess: 'keep' }] })
    await open(listOf([mine]))
    expect(screen.getByText('O palpite está desbalanceado')).toBeOnTheScreen()
    jest.mocked(setPalpiteExcess).mockResolvedValue(mine)
    await act(async () => void fireEvent.press(screen.getByRole('radio', { name: /^Retirar o excedente/ })))
    expect(setPalpiteExcess).toHaveBeenCalledWith('p1', 'withdraw')
  })

  it('quem abriu trava, marca o resultado e cancela', async () => {
    const mine = palpite({ opener_id: 'eu' })
    for (const fn of [lockPalpite, resolvePalpite, cancelPalpite]) jest.mocked(fn).mockResolvedValue(mine)
    await open(listOf([mine]))
    await press('Travar')
    expect(lockPalpite).toHaveBeenCalledWith('p1')
    await press('Marcar resultado')
    expect(screen.getByText('Qual opção ganhou?')).toBeOnTheScreen()
    await press('Perde')
    expect(resolvePalpite).toHaveBeenCalledWith('p1', 'b')
    await press('Voltar')
    await press('Cancelar')
    expect(cancelPalpite).toHaveBeenCalledWith('p1')
  })

  it('pediram para cancelar: o chip avisa e quem foi perguntado responde', async () => {
    const asked = palpite({ status: 'locked', my: { option: 'a', points: 50, payout: 0 }, cancel_request: { by: 'ana', accepted: 0, needed: 1, mine: 'pending' } })
    await open(listOf([asked]))
    expect(screen.getByRole('button', { name: 'Palpite. Pediram para cancelar o palpite' })).toBeOnTheScreen()
    expect(screen.getByText('Ana pediu para cancelar o palpite.')).toBeOnTheScreen()
    jest.mocked(acceptCancel).mockResolvedValue(palpite({ status: 'cancelled' }))
    await press('Aceitar')
    expect(acceptCancel).toHaveBeenCalledWith('p1')
    expect(screen.getByText('Palpite cancelado. Seus pontos voltaram.')).toBeOnTheScreen()
  })

  it('automático do Dota 2: de qual conta vem e as regras; resolvido marca o vencedor', async () => {
    await open(listOf([palpite({ mode: 'dota', auto: { riot_id: 'Mugis Dota', state: 'waiting' } })], { dota_sharers: ['mugis'] }))
    expect(screen.getByText('Resultado automático pela conta Mugis Dota (Dota 2)')).toBeOnTheScreen()
    expect(screen.getByText('Aguardando o fim da partida…')).toBeOnTheScreen()
    await act(async () => usePalpitesStore.getState().handleWsEvent({ type: 'palpite:update', payload: { palpite: palpite({ status: 'resolved', winner: 'a' }) } }))
    expect(screen.getByText('Deu Ganha.')).toBeOnTheScreen()
    expect(screen.queryByText('Gerenciar')).toBeNull()
  })
})
