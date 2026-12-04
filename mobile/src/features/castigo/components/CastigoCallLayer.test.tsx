import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useParticipantsStore } from '../../call/store/participantsStore'
import { castCastigoVote, currentCastigoVote, listCastigos } from '../api/castigos'
import type { CastigoVote } from '../lib/castigo'
import { useCastigoStore } from '../store/castigoStore'
import { CastigoCallLayer } from './CastigoCallLayer'

jest.mock('../../../shared/api/ws', () => ({ onWsEvent: jest.fn(() => () => {}) }))
jest.mock('../api/castigos', () => ({ listCastigos: jest.fn(), currentCastigoVote: jest.fn(), castCastigoVote: jest.fn() }))

const vote: CastigoVote = {
  id: 'v1', call_id: 'c1', server_id: 's1', target_id: 'ana', initiator_id: 'bia',
  effects: { speak: true, connect: false, listen: false }, duration: 300,
  voters: ['eu', 'bia', 'caio'], yes: ['bia'], no: [], needed: 2,
  expires_at: new Date(Date.now() + 60_000).toISOString(), status: 'open'
}

beforeEach(() => {
  jest.clearAllMocks()
  useCastigoStore.setState({ byServer: {}, votes: {} })
  useAuthStore.setState({ user: { id: 'eu' } as never })
  useParticipantsStore.setState({ people: [{ id: 'ana', username: 'ana', display_name: 'Ana' }, { id: 'bia', username: 'bia', display_name: 'Bia' }] as never })
  jest.mocked(listCastigos).mockResolvedValue([])
})

describe('CastigoCallLayer', () => {
  it('votação aberta: Sim vota', async () => {
    jest.mocked(currentCastigoVote).mockResolvedValue(vote)
    jest.mocked(castCastigoVote).mockResolvedValue({ ...vote, yes: ['bia', 'eu'], status: 'passed' })
    await render(<CastigoCallLayer serverId="s1" callId="c1" />)
    expect(await screen.findByText('Castigo para Ana?')).toBeOnTheScreen()
    expect(screen.getByText('Votação aberta por Bia')).toBeOnTheScreen()
    expect(screen.getByText('1 de 2 votos')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Sim' }))
    await waitFor(() => expect(castCastigoVote).toHaveBeenCalledWith('c1', 'v1', true))
    expect(await screen.findByText('Ana ficou de castigo.')).toBeOnTheScreen()
  })

  it('o meu castigo aparece com a hora de acabar', async () => {
    jest.mocked(currentCastigoVote).mockResolvedValue(undefined)
    jest.mocked(listCastigos).mockResolvedValue([{ server_id: 's1', user_id: 'eu', speak_until: new Date(Date.now() + 600_000).toISOString(), connect_until: null, listen_until: null }])
    await render(<CastigoCallLayer serverId="s1" callId="c1" />)
    expect(await screen.findByText('Você está de castigo')).toBeOnTheScreen()
    expect(screen.getByText(/sem falar · Termina às/)).toBeOnTheScreen()
  })
})
